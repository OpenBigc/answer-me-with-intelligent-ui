import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Renderer, BuiltinActionType } from "@openuidev/react-lang";
import { ThemeProvider, library } from "@openuidev/intelligent-ui-library";
import "./shell.css";

interface ActionPayload {
  type: string;
  humanFriendlyMessage?: string;
  params?: Record<string, unknown>;
  formState?: Record<string, unknown>;
  formName?: string;
}

interface MountPayload {
  code: string;
  title?: string;
  theme?: "auto" | "light" | "dark";
  fallbackMarkdown?: string;
  generatedAt?: string;
}

function resolveInitialTheme(preference: "auto" | "light" | "dark" = "auto"): "light" | "dark" {
  if (preference === "light" || preference === "dark") return preference;
  try {
    const saved = window.localStorage?.getItem("amiui-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage errors on file://
  }
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function formatFollowUpPrompt(event: ActionPayload): string {
  const lines: string[] = [];
  const label = event.humanFriendlyMessage?.trim() || "Follow up on Intelligent UI selection";
  lines.push(label);

  if (event.params && Object.keys(event.params).length > 0) {
    lines.push("");
    lines.push("Action parameters:");
    lines.push("```json");
    lines.push(JSON.stringify(event.params, null, 2));
    lines.push("```");
  }

  if (event.formState && Object.keys(event.formState).length > 0) {
    lines.push("");
    lines.push("Selected UI state:");
    lines.push("```json");
    lines.push(JSON.stringify(event.formState, null, 2));
    lines.push("```");
  }

  return lines.join("\n");
}

class RendererErrorBoundary extends React.Component<
  { fallback?: string; children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { fallback?: string; children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="amiui-error-card" role="alert">
          <div className="amiui-error-title">Intelligent UI Rendering Error</div>
          <p className="amiui-error-message">{this.state.error.message}</p>
          {this.props.fallback ? (
            <pre className="amiui-fallback-pre">{this.props.fallback}</pre>
          ) : null}
        </div>
      );
    }
    return this.props.children;
  }
}

function AmiuiApp({ payload }: { payload: MountPayload }) {
  const [mode, setMode] = useState<"light" | "dark">(() => resolveInitialTheme(payload.theme));
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [showSource, setShowSource] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", mode);
    document.documentElement.setAttribute("data-openui-theme", mode);
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage?.setItem("amiui-theme", next);
      } catch {
        // ignore storage errors on file://
      }
      return next;
    });
  }, []);

  const handleAction = useCallback((event: ActionPayload) => {
    if (event.type === BuiltinActionType.OpenUrl) {
      const url = typeof event.params?.url === "string" ? event.params.url : "";
      if (/^https?:\/\//i.test(url)) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      return;
    }
    if (event.type === "copy_to_clipboard" || event.type === "@CopyToClipboard") {
      const text = typeof event.params?.text === "string" ? event.params.text : "";
      if (text && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      return;
    }
    const prompt = formatFollowUpPrompt(event);
    setFollowUp(prompt);
    setCopied(false);
  }, []);

  const copyFollowUp = useCallback(async () => {
    if (!followUp) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(followUp);
      } else {
        const area = document.createElement("textarea");
        area.value = followUp;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [followUp]);

  return (
    <div className="amiui-shell">
      <header className="amiui-topbar">
        <div className="amiui-topbar-left">
          <span className="amiui-brand">AMIUI</span>
          {payload.title ? <span className="amiui-doc-title">{payload.title}</span> : null}
        </div>
        <div className="amiui-topbar-actions">
          <button
            type="button"
            className="amiui-icon-btn"
            onClick={() => setShowSource((v) => !v)}
            aria-pressed={showSource}
            title="Toggle OpenUI Lang source"
          >
            {showSource ? "Hide DSL" : "DSL"}
          </button>
          <button
            type="button"
            className="amiui-icon-btn"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title="Toggle light/dark theme"
          >
            {mode === "dark" ? "Light" : "Dark"}
          </button>
        </div>
      </header>

      <main className="amiui-main">
        {parseErrors.length > 0 ? (
          <div className="amiui-error-card" role="alert">
            <div className="amiui-error-title">DSL Parse Warnings</div>
            <ul className="amiui-error-list">
              {parseErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <RendererErrorBoundary fallback={payload.fallbackMarkdown || payload.code}>
          <ThemeProvider mode={mode}>
            <div className="amiui-canvas">
              <Renderer
                response={payload.code}
                library={library}
                isStreaming={false}
                onAction={handleAction as never}
                onParseResult={(result) => {
                  const errors = result?.meta?.errors ?? [];
                  setParseErrors(
                    errors.map((e) =>
                      e.statementId ? `[${e.statementId}] ${e.message}` : e.message,
                    ),
                  );
                }}
              />
            </div>
          </ThemeProvider>
        </RendererErrorBoundary>

        {showSource ? (
          <section className="amiui-source-panel" aria-label="OpenUI Lang Source">
            <div className="amiui-source-header">OpenUI Lang Source</div>
            <pre className="amiui-source-code">{payload.code}</pre>
          </section>
        ) : null}
      </main>

      {followUp ? (
        <aside className="amiui-followup-bar" role="region" aria-label="Follow-up prompt for agent">
          <div className="amiui-followup-header">
            <span>Follow-up prompt for your coding agent</span>
            <div className="amiui-followup-actions">
              <button type="button" className="amiui-primary-btn" onClick={copyFollowUp}>
                {copied ? "Copied!" : "Copy Prompt"}
              </button>
              <button
                type="button"
                className="amiui-icon-btn"
                onClick={() => setFollowUp(null)}
                aria-label="Dismiss follow-up prompt"
              >
                Close
              </button>
            </div>
          </div>
          <pre className="amiui-followup-text">{followUp}</pre>
        </aside>
      ) : null}
    </div>
  );
}

declare global {
  interface Window {
    __AMIUI_MOUNT__?: (rootEl: HTMLElement, payload: MountPayload) => void;
  }
}

window.__AMIUI_MOUNT__ = (rootEl: HTMLElement, payload: MountPayload) => {
  const root = createRoot(rootEl);
  root.render(<AmiuiApp payload={payload} />);
};
