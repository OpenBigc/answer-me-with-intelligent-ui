import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Renderer, BuiltinActionType } from "@openuidev/react-lang";
import { ThemeProvider } from "@openuidev/intelligent-ui-library";
import { amiuiLibrary } from "./amiui-library.js";
import "./shell.css";

interface ActionPayload {
  type: string;
  humanFriendlyMessage?: string;
  params?: Record<string, unknown>;
  formState?: Record<string, unknown>;
  formName?: string;
}

interface SidecarEntrySummary {
  id: string;
  session: string;
  title: string;
  theme: "auto" | "light" | "dark";
  mode: "openui" | "fallback";
  createdAt: string;
}

interface SidecarSessionSummary {
  session: string;
  count: number;
  updatedAt: string;
}

interface MountPayload {
  code: string;
  title?: string;
  theme?: "auto" | "light" | "dark";
  mode?: "openui" | "fallback";
  validationErrors?: string[];
  fallbackMarkdown?: string;
  sidecar?: {
    session: string;
    entryId?: string;
  };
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

function AmiuiApp({ payload: initialPayload }: { payload: MountPayload }) {
  const [active, setActive] = useState<MountPayload>(initialPayload);
  const [mode, setMode] = useState<"light" | "dark">(() =>
    resolveInitialTheme(initialPayload.theme),
  );
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [showSource, setShowSource] = useState(false);

  // Sidecar live-reload + history state
  const isSidecar = Boolean(initialPayload.sidecar);
  const [session, setSession] = useState<string>(initialPayload.sidecar?.session ?? "default");
  const [activeEntryId, setActiveEntryId] = useState<string | undefined>(
    initialPayload.sidecar?.entryId,
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<SidecarEntrySummary[]>([]);
  const [sessions, setSessions] = useState<SidecarSessionSummary[]>([]);
  const [liveStatus, setLiveStatus] = useState<"connecting" | "live" | "disconnected">(
    isSidecar ? "connecting" : "disconnected",
  );

  const refreshSidecarMeta = useCallback(async (targetSession: string) => {
    try {
      const [histRes, sessRes] = await Promise.all([
        fetch(`/api/history?session=${encodeURIComponent(targetSession)}&limit=50`),
        fetch("/api/sessions"),
      ]);
      if (histRes.ok) {
        const data = (await histRes.json()) as { entries?: SidecarEntrySummary[] };
        if (Array.isArray(data.entries)) setHistoryItems(data.entries);
      }
      if (sessRes.ok) {
        const data = (await sessRes.json()) as { sessions?: SidecarSessionSummary[] };
        if (Array.isArray(data.sessions)) setSessions(data.sessions);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const loadHistoryEntry = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/entries/${encodeURIComponent(id)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        entry?: {
          id: string;
          session: string;
          title: string;
          code: string;
          theme: "auto" | "light" | "dark";
          mode: "openui" | "fallback";
          validationErrors?: string[];
          fallbackMarkdown?: string;
          createdAt: string;
        };
      };
      if (!data.entry) return;
      setActive({
        code: data.entry.code,
        title: data.entry.title,
        theme: data.entry.theme,
        mode: data.entry.mode,
        validationErrors: data.entry.validationErrors ?? [],
        fallbackMarkdown: data.entry.fallbackMarkdown,
        sidecar: { session: data.entry.session, entryId: data.entry.id },
        generatedAt: data.entry.createdAt,
      });
      setActiveEntryId(data.entry.id);
      setParseErrors([]);
      document.title = `${data.entry.title} — AMIUI`;
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!isSidecar) return;
    refreshSidecarMeta(session);

    const source = new EventSource(`/api/events?session=${encodeURIComponent(session)}`);
    source.addEventListener("connected", () => {
      setLiveStatus("live");
    });
    source.addEventListener("render", (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent<string>).data) as {
          entry?: {
            id: string;
            session: string;
            title: string;
            code: string;
            theme: "auto" | "light" | "dark";
            mode: "openui" | "fallback";
            validationErrors?: string[];
            fallbackMarkdown?: string;
            createdAt: string;
          };
        };
        if (parsed.entry) {
          const e = parsed.entry;
          setActive({
            code: e.code,
            title: e.title,
            theme: e.theme,
            mode: e.mode,
            validationErrors: e.validationErrors ?? [],
            fallbackMarkdown: e.fallbackMarkdown,
            sidecar: { session: e.session, entryId: e.id },
            generatedAt: e.createdAt,
          });
          setActiveEntryId(e.id);
          setParseErrors([]);
          setFollowUp(null);
          document.title = `${e.title} — AMIUI`;
          refreshSidecarMeta(session);
        }
      } catch {
        // ignore malformed event
      }
    });
    source.onerror = () => {
      setLiveStatus("disconnected");
    };

    return () => {
      source.close();
    };
  }, [isSidecar, session, refreshSidecarMeta]);

  const handleSessionChange = useCallback(
    async (nextSession: string) => {
      setSession(nextSession);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("session", nextSession);
        url.searchParams.delete("id");
        window.history.replaceState({}, "", url.toString());
      } catch {
        // ignore
      }
      try {
        const res = await fetch(`/api/history?session=${encodeURIComponent(nextSession)}&limit=1`);
        if (res.ok) {
          const data = (await res.json()) as { entries?: SidecarEntrySummary[] };
          if (data.entries && data.entries[0]) {
            await loadHistoryEntry(data.entries[0].id);
          }
        }
      } catch {
        // ignore
      }
    },
    [loadHistoryEntry],
  );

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

  const exportStandaloneHtml = useCallback(() => {
    try {
      const runtimeNonce =
        typeof window !== "undefined"
          ? (window as unknown as { __nonce__?: string }).__nonce__
          : undefined;
      // Avoid deep-cloning the rendered React DOM tree (only clone head + body shell).
      const docShell = document.documentElement.cloneNode(false) as HTMLElement;
      docShell.appendChild(document.head.cloneNode(true));
      const bodyClone = document.body.cloneNode(false) as HTMLElement;
      for (const child of Array.from(document.body.childNodes)) {
        if (child instanceof HTMLElement && child.id === "amiui-root") {
          const emptyRoot = child.cloneNode(false) as HTMLElement;
          bodyClone.appendChild(emptyRoot);
        } else {
          bodyClone.appendChild(child.cloneNode(true));
        }
      }
      // Browsers redact script nonce attributes in outerHTML after execution;
      // restore the runtime nonce so the exported file satisfies its own CSP.
      if (runtimeNonce) {
        bodyClone.querySelectorAll("script").forEach((s) => {
          s.setAttribute("nonce", runtimeNonce);
        });
      }
      docShell.appendChild(bodyClone);
      const html = `<!doctype html>\n${docShell.outerHTML}`;
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const slug =
        (active.title || "amiui-page")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 64) || "amiui-page";
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      // ignore export errors
    }
  }, [active.title]);

  return (
    <div className="amiui-shell">
      <header className="amiui-topbar">
        <div className="amiui-topbar-left">
          <span className="amiui-brand">AMIUI</span>
          {isSidecar ? (
            <span
              className={`amiui-live-pill amiui-live-${liveStatus}`}
              title={`Sidecar session: ${session}`}
            >
              {liveStatus === "live" ? "● LIVE" : liveStatus === "connecting" ? "○ SYNC" : "○ OFF"}
            </span>
          ) : null}
          {active.title ? <span className="amiui-doc-title">{active.title}</span> : null}
        </div>
        <div className="amiui-topbar-actions">
          {isSidecar ? (
            <>
              <button
                type="button"
                className="amiui-icon-btn"
                onClick={() => {
                  setHistoryOpen((v) => !v);
                  refreshSidecarMeta(session);
                }}
                aria-pressed={historyOpen}
                title="Toggle Sidecar history sidebar"
              >
                History ({historyItems.length})
              </button>
              {activeEntryId ? (
                <a
                  className="amiui-icon-btn amiui-link-btn"
                  href={`/api/export/${encodeURIComponent(activeEntryId)}`}
                  download
                  title="Export current view as standalone offline HTML"
                >
                  Export HTML
                </a>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="amiui-icon-btn"
              onClick={exportStandaloneHtml}
              title="Download a standalone offline HTML copy to share"
            >
              Export HTML
            </button>
          )}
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

      {isSidecar && historyOpen ? (
        <aside className="amiui-sidebar" aria-label="Sidecar history">
          <div className="amiui-sidebar-header">
            <span>Sessions &amp; History</span>
            <button
              type="button"
              className="amiui-icon-btn"
              onClick={() => setHistoryOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="amiui-session-row">
            <label htmlFor="amiui-session-select" className="amiui-session-label">
              Session
            </label>
            <select
              id="amiui-session-select"
              className="amiui-session-select"
              value={session}
              onChange={(e) => handleSessionChange(e.target.value)}
            >
              {!sessions.some((s) => s.session === session) ? (
                <option value={session}>{session}</option>
              ) : null}
              {sessions.map((s) => (
                <option key={s.session} value={s.session}>
                  {s.session} ({s.count})
                </option>
              ))}
            </select>
          </div>
          <ul className="amiui-history-list">
            {historyItems.length === 0 ? (
              <li className="amiui-history-empty">No pages in this session yet.</li>
            ) : (
              historyItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`amiui-history-item${item.id === activeEntryId ? " is-active" : ""}`}
                    onClick={() => loadHistoryEntry(item.id)}
                  >
                    <span className="amiui-history-title">{item.title}</span>
                    <span className="amiui-history-meta">
                      {new Date(item.createdAt).toLocaleTimeString()}
                      {item.mode === "fallback" ? " · fallback" : ""}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </aside>
      ) : null}

      <main className="amiui-main">
        {active.mode === "fallback" ? (
          <section className="amiui-fallback-panel" aria-label="Fallback view">
            <div className="amiui-error-card" role="alert">
              <div className="amiui-error-title">
                Intelligent UI Fallback Mode (DSL Validation Failed)
              </div>
              {active.validationErrors && active.validationErrors.length > 0 ? (
                <ul className="amiui-error-list">
                  {active.validationErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              ) : null}
            </div>
            <ThemeProvider mode={mode}>
              <div className="amiui-canvas">
                <Renderer
                  key={activeEntryId ?? active.generatedAt ?? "fallback"}
                  response={`root = Col([Markdown(${JSON.stringify(
                    active.fallbackMarkdown ||
                      "### Raw Input\n\n```text\n" + active.code + "\n```",
                  )})])`}
                  library={amiuiLibrary}
                  isStreaming={false}
                />
              </div>
            </ThemeProvider>
          </section>
        ) : (
          <>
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

            <RendererErrorBoundary
              key={activeEntryId ?? active.generatedAt ?? "openui"}
              fallback={active.fallbackMarkdown || active.code}
            >
              <ThemeProvider mode={mode}>
                <div className="amiui-canvas">
                  <Renderer
                    response={active.code}
                    library={amiuiLibrary}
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
          </>
        )}

        {showSource ? (
          <section className="amiui-source-panel" aria-label="OpenUI Lang Source">
            <div className="amiui-source-header">OpenUI Lang Source</div>
            <pre className="amiui-source-code">{active.code}</pre>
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
