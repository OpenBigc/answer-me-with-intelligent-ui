import React, { useEffect, useMemo, useRef, useState } from "react";
import { defineComponent } from "@openuidev/react-lang";
import { library as baseLibrary } from "@openuidev/intelligent-ui-library";
import { z } from "zod";

const MIN_HEIGHT = 80;
const MAX_HEIGHT = 2400;
const DEFAULT_HEIGHT = 420;

/**
 * Offline-first strict CSP for L2 HtmlView iframes:
 * - Zero external network requests (no CDNs, no Google Fonts, no fetch/XHR)
 * - Inline scripts/styles allowed only inside the opaque-origin sandboxed iframe
 * - No nested frames, no form submissions, no base-uri hijacking
 */
export const AMIUI_HTMLVIEW_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "font-src data:",
  "img-src data: blob:",
  "media-src data: blob:",
  "connect-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

const HEIGHT_REPORTER = `<script>(function(){var last=0;function send(){var b=document.body;var h=b?Math.ceil(Math.max(b.scrollHeight,b.getBoundingClientRect().height)):Math.ceil(document.documentElement.scrollHeight);if(h>0&&Math.abs(h-last)>1){last=h;parent.postMessage({type:"amiui-htmlview-height",height:h},"*")}}addEventListener("message",function(e){if(e.source===parent&&e.data==="amiui-htmlview-measure"){last=0;send()}});addEventListener("load",send);document.addEventListener("DOMContentLoaded",function(){send();if(typeof ResizeObserver!=="undefined"&&document.body){new ResizeObserver(send).observe(document.body)}});setTimeout(send,50)})()<\/script>`;

export function buildSandboxedSrcDoc(
  html: string,
  scheme: "light" | "dark",
  parentNonce?: string,
): string {
  // Chromium inherits the parent document's CSP (script-src 'nonce-...') into
  // srcdoc / blob: iframes. Stamping the parent's page nonce onto <script> tags
  // inside the sandboxed iframe allows inline scripts to run inside the opaque
  // sandbox='allow-scripts' origin while keeping the parent CSP strictly nonce-gated.
  const nonceAttr = parentNonce ? ` nonce="${parentNonce}"` : "";
  const reporter = HEIGHT_REPORTER.replace("<script>", `<script${nonceAttr}>`);
  const htmlWithNonce = parentNonce
    ? html.replace(/<script(?=\s|>)/gi, `<script${nonceAttr}`)
    : html;

  return [
    "<!doctype html>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${AMIUI_HTMLVIEW_CSP}">`,
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<style>:root{color-scheme:${scheme}}*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent}body{font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:${scheme === "dark" ? "#e5e7eb" : "#111827"}}</style>`,
    reporter,
    htmlWithNonce,
  ].join("");
}

function getParentNonce(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const n = (window as unknown as { __nonce__?: unknown }).__nonce__;
  return typeof n === "string" && /^[A-Za-z0-9+/=_-]+$/.test(n) ? n : undefined;
}

function getCurrentScheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const attr = document.documentElement.getAttribute("data-theme");
  return attr === "dark" ? "dark" : "light";
}

function SandboxedHtmlView({
  html,
  height,
  title,
}: {
  html: string;
  height?: number;
  title?: string;
}) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [scheme, setScheme] = useState<"light" | "dark">(getCurrentScheme);
  const fixed =
    typeof height === "number" && Number.isFinite(height) && height > 0
      ? Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(height)))
      : null;
  const [measured, setMeasured] = useState<number | null>(null);

  // Sync light/dark theme with parent <html data-theme="...">
  useEffect(() => {
    if (typeof MutationObserver === "undefined" || typeof document === "undefined") return;
    const observer = new MutationObserver(() => {
      setScheme(getCurrentScheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const parentNonce = getParentNonce();
  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(html, scheme, parentNonce),
    [html, scheme, parentNonce],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const data = event.data as { type?: string; height?: number } | null;
      if (
        data?.type === "amiui-htmlview-height" &&
        typeof data.height === "number" &&
        Number.isFinite(data.height)
      ) {
        setMeasured(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(data.height))));
      }
    };
    window.addEventListener("message", onMessage);
    frameRef.current?.contentWindow?.postMessage("amiui-htmlview-measure", "*");
    return () => window.removeEventListener("message", onMessage);
  }, [srcDoc]);

  // Auto-grow to fit content so sandboxed views never clip or trap users in a nested scrollbar.
  const boxHeight = measured !== null ? Math.max(fixed ?? MIN_HEIGHT, measured) : (fixed ?? DEFAULT_HEIGHT);

  return (
    <div className="amiui-htmlview-wrap" data-amiui-sandbox="l2">
      {title ? (
        <div className="amiui-htmlview-header">
          <span className="amiui-htmlview-title">{title}</span>
        </div>
      ) : null}
      <iframe
        ref={frameRef}
        className="amiui-htmlview-frame"
        style={{ height: boxHeight }}
        title={title || "Interactive view"}
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        referrerPolicy="no-referrer"
      />
    </div>
  );
}

const AmiuiHtmlViewSchema = z.object({
  html: z.string(),
  height: z.number().optional(),
  title: z.string().optional(),
});

export const AmiuiHtmlView = defineComponent({
  name: "HtmlView",
  props: AmiuiHtmlViewSchema,
  description:
    "L2 sandboxed offline HTML/Canvas/JS view for custom simulations or animations that L1 components + reactive Svg cannot express. Zero network access; runs inside an isolated iframe with sandbox='allow-scripts'.",
  component: function AmiuiHtmlViewBinding({ props }) {
    return (
      <SandboxedHtmlView
        html={typeof props.html === "string" ? props.html : ""}
        height={typeof props.height === "number" ? props.height : undefined}
        title={typeof props.title === "string" ? props.title : undefined}
      />
    );
  },
});

/**
 * AMIUI hardened library: inherits all 52 components and @functions from
 * `@openuidev/intelligent-ui-library`, replacing `HtmlView` with AMIUI's
 * offline-only, strictly sandboxed L2 implementation.
 */
export const amiuiLibrary = baseLibrary.extend({
  components: {
    override: [AmiuiHtmlView],
  },
});
