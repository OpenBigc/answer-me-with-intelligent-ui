import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
// In bundled CLI builds, esbuild resolves this virtual module with inlined offline assets.
// In dev/test runs via Vitest, we fall back to reading dist/renderer/ from disk.
import * as embeddedAssets from "virtual:amiui-renderer-assets";

export interface RenderHtmlOptions {
  code: string;
  title?: string;
  theme?: "auto" | "light" | "dark";
  mode?: "openui" | "fallback";
  validationErrors?: string[];
  fallbackMarkdown?: string;
  colophon?: boolean;
  version?: string;
  sidecar?: {
    session: string;
    entryId?: string;
  };
  rendererJs?: string;
  rendererCss?: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Safely serialize JSON for embedding inside a <script> block without risking
 * premature </script> closing or HTML comment injection.
 */
function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function findRendererAssets(): { js: string; css: string } {
  if (
    typeof __AMIUI_EMBEDDED_RENDERER__ !== "undefined" &&
    __AMIUI_EMBEDDED_RENDERER__ &&
    embeddedAssets?.RENDERER_JS &&
    embeddedAssets?.RENDERER_CSS
  ) {
    return {
      js: embeddedAssets.RENDERER_JS,
      css: embeddedAssets.RENDERER_CSS,
    };
  }

  const __dirname = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(__dirname, "../renderer"),
    resolve(__dirname, "../../dist/renderer"),
    resolve(process.cwd(), "dist/renderer"),
  ];

  for (const dir of candidates) {
    const jsPath = resolve(dir, "amiui-renderer.js");
    const cssPath = resolve(dir, "amiui-renderer.css");
    if (existsSync(jsPath) && existsSync(cssPath)) {
      return {
        js: readFileSync(jsPath, "utf8"),
        css: readFileSync(cssPath, "utf8"),
      };
    }
  }

  throw new Error(
    "Offline renderer assets not found. Run `pnpm run build:renderer` first to generate dist/renderer/amiui-renderer.{js,css}.",
  );
}

/**
 * Derive a sensible page title from the OpenUI Lang code if none was provided.
 */
export function inferTitleFromCode(code: string): string {
  // Prefer an xl/lg page heading if present (root-level Title is often at the bottom of the file).
  const xlMatch = code.match(/\bTitle\s*\(\s*"([^"\r\n]{1,120})"\s*,\s*"(?:xl|lg)"/);
  if (xlMatch?.[1]) {
    return xlMatch[1].trim();
  }
  const titleMatch = code.match(/\bTitle\s*\(\s*"([^"\r\n]{1,120})"/);
  if (titleMatch?.[1]) {
    return titleMatch[1].trim();
  }
  return "Intelligent UI Answer";
}

export function buildStandaloneHtml(options: RenderHtmlOptions): string {
  const assets =
    options.rendererJs !== undefined && options.rendererCss !== undefined
      ? { js: options.rendererJs, css: options.rendererCss }
      : findRendererAssets();

  const title = options.title?.trim() || inferTitleFromCode(options.code);
  const theme = options.theme ?? "auto";
  const nonce = randomBytes(16).toString("base64");

  const payload = {
    code: options.code,
    title,
    theme,
    mode: options.mode ?? "openui",
    validationErrors: options.validationErrors ?? [],
    fallbackMarkdown: options.fallbackMarkdown,
    colophon: options.colophon ?? true,
    version: options.version ?? "0.1.0",
    sidecar: options.sidecar,
    generatedAt: new Date().toISOString(),
  };

  // Strict CSP: zero external scripts/styles/fonts; in sidecar mode allow same-origin
  // fetch/EventSource to localhost only, otherwise connect-src 'none'.
  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "style-src 'unsafe-inline'",
    "font-src data:",
    "img-src data: blob: https:",
    "media-src data: blob:",
    "frame-src blob: data:",
    options.sidecar ? "connect-src 'self'" : "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");

  const initialDataTheme = theme === "dark" ? "dark" : "light";

  // Escape closing tags inside JS/CSS just in case
  const safeJs = assets.js.replace(/<\/script/gi, "<\\/script");
  const safeCss = assets.css.replace(/<\/style/gi, "<\\/style");

  return `<!doctype html>
<html lang="en" data-theme="${initialDataTheme}" data-openui-theme="${initialDataTheme}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <title>${escapeHtml(title)} — AMIUI</title>
  <style>${safeCss}</style>
</head>
<body>
  <div id="amiui-root"></div>
  <noscript>
    <div style="max-width:760px;margin:32px auto;padding:16px;font-family:sans-serif;border:1px solid #ccc;border-radius:8px;">
      <h2>JavaScript is required to render this Intelligent UI page</h2>
      <pre style="white-space:pre-wrap;font-size:12px;">${escapeHtml(options.fallbackMarkdown || options.code)}</pre>
    </div>
  </noscript>
  <script nonce="${nonce}">window.__nonce__ = ${safeJsonForScript(nonce)};</script>
  <script nonce="${nonce}">${safeJs}</script>
  <script nonce="${nonce}">
    (function () {
      var rootEl = document.getElementById("amiui-root");
      var payload = ${safeJsonForScript(payload)};
      if (rootEl && typeof window.__AMIUI_MOUNT__ === "function") {
        window.__AMIUI_MOUNT__(rootEl, payload);
      } else if (rootEl) {
        rootEl.textContent = "Failed to initialize AMIUI offline renderer.";
      }
    })();
  </script>
</body>
</html>
`;
}
