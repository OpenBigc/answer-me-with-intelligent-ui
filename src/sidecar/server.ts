import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { loadConfig } from "../core/config.js";
import { buildStandaloneHtml, inferTitleFromCode } from "../core/html.js";
import { stripCodeFences, validateOpenUI } from "../core/openui.js";
import {
  clearSidecarRuntime,
  sanitizeSessionId,
  SidecarStore,
  writeSidecarRuntime,
  type SidecarEntry,
} from "./store.js";

export interface SidecarServerOptions {
  host?: string;
  port?: number;
  homeDir?: string;
  writeRuntimeFile?: boolean;
}

export interface RunningSidecar {
  server: Server;
  store: SidecarStore;
  host: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

const WELCOME_OPENUI = `root = Col([
  Title("AMIUI Browser Sidecar", "xl"),
  Text("This local sidecar stays open and live-updates whenever your AI Agent renders an Intelligent UI response."),
  Card([
    Title("Quick Test", "md"),
    Markdown("Run in another terminal:\\n\\n\`\`\`bash\\namiui render examples/calculators/llm-kv-cache.openui\\n\`\`\`\\n\\nOr target a specific session:\\n\\n\`\`\`bash\\namiui render examples/algorithms/rope-rotation.openui --session work\\n\`\`\`")
  ], "soft", 2, 4)
])`;

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readRequestBody(req: IncomingMessage, maxBytes = 2 * 1024 * 1024): Promise<string> {
  return new Promise((resolvePromise, rejectPromise) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        rejectPromise(new Error("Request body exceeds 2MB limit."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolvePromise(Buffer.concat(chunks).toString("utf8")));
    req.on("error", rejectPromise);
  });
}

function summarizeEntry(entry: SidecarEntry) {
  return {
    id: entry.id,
    session: entry.session,
    title: entry.title,
    theme: entry.theme,
    mode: entry.mode,
    createdAt: entry.createdAt,
  };
}

export async function startSidecarServer(
  options?: SidecarServerOptions,
): Promise<RunningSidecar> {
  const host = options?.host ?? "127.0.0.1";
  const requestedPort = options?.port ?? 3847;
  const store = new SidecarStore({ homeDir: options?.homeDir });

  // SSE clients keyed by response
  const sseClients = new Map<ServerResponse, { session: string | null }>();

  const broadcast = (eventName: string, payload: unknown, targetSession?: string) => {
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const [res, meta] of sseClients.entries()) {
      if (targetSession && meta.session && meta.session !== targetSession) {
        continue;
      }
      try {
        res.write(frame);
      } catch {
        sseClients.delete(res);
      }
    }
  };

  const server = createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || "/", `http://${host}`);
      const pathname = reqUrl.pathname;
      const method = (req.method || "GET").toUpperCase();

      if (method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, {
          ok: true,
          pid: process.pid,
          sessions: store.listSessions(),
          totalEntries: store.list().length,
        });
        return;
      }

      if (method === "GET" && pathname === "/api/sessions") {
        sendJson(res, 200, { ok: true, sessions: store.listSessions() });
        return;
      }

      if (method === "GET" && pathname === "/api/history") {
        const sessionParam = reqUrl.searchParams.get("session") || undefined;
        const limitParam = Number(reqUrl.searchParams.get("limit") || "50");
        const items = store
          .list({
            session: sessionParam,
            limit: Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 50,
          })
          .map(summarizeEntry);
        sendJson(res, 200, { ok: true, entries: items });
        return;
      }

      if (method === "GET" && pathname.startsWith("/api/entries/")) {
        const id = decodeURIComponent(pathname.slice("/api/entries/".length));
        const entry = store.getById(id);
        if (!entry) {
          sendJson(res, 404, { ok: false, error: `Entry not found: ${id}` });
          return;
        }
        sendJson(res, 200, { ok: true, entry });
        return;
      }

      if (method === "GET" && pathname.startsWith("/api/export/")) {
        const id = decodeURIComponent(pathname.slice("/api/export/".length));
        const entry = store.getById(id);
        if (!entry) {
          sendJson(res, 404, { ok: false, error: `Entry not found: ${id}` });
          return;
        }
        const standaloneHtml = buildStandaloneHtml({
          code: entry.code,
          title: entry.title,
          theme: entry.theme,
          mode: entry.mode,
          validationErrors: entry.validationErrors,
          fallbackMarkdown: entry.fallbackMarkdown,
          colophon: loadConfig(options?.homeDir).colophon,
        });
        const filename = `${entry.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "amiui-page"}.html`;
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        });
        res.end(standaloneHtml);
        return;
      }

      if (method === "GET" && pathname === "/api/events") {
        const sessionParam = reqUrl.searchParams.get("session");
        const session = sessionParam ? sanitizeSessionId(sessionParam) : null;

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ session: session ?? "all" })}\n\n`);
        sseClients.set(res, { session });

        const keepAlive = setInterval(() => {
          try {
            res.write(": ping\n\n");
          } catch {
            clearInterval(keepAlive);
            sseClients.delete(res);
          }
        }, 25000);

        req.on("close", () => {
          clearInterval(keepAlive);
          sseClients.delete(res);
        });
        return;
      }

      if (method === "POST" && pathname === "/api/render") {
        const rawBody = await readRequestBody(req);
        const body = JSON.parse(rawBody || "{}") as {
          code?: string;
          title?: string;
          theme?: "auto" | "light" | "dark";
          session?: string;
          fallback?: boolean;
        };

        if (typeof body.code !== "string" || !body.code.trim()) {
          sendJson(res, 400, { ok: false, error: "Missing required `code` string." });
          return;
        }

        const code = stripCodeFences(body.code);
        const validation = validateOpenUI(code);
        const allowFallback = Boolean(body.fallback);

        if (!validation.valid && !allowFallback) {
          sendJson(res, 422, { ok: false, validation });
          return;
        }

        const session = sanitizeSessionId(body.session);
        const theme =
          body.theme === "light" || body.theme === "dark" || body.theme === "auto"
            ? body.theme
            : "auto";
        const title = body.title?.trim() || inferTitleFromCode(code);
        const isFallback = !validation.valid && allowFallback;
        const validationErrors = validation.errors.map(
          (e) => `[${e.code}]${e.statementId ? ` (${e.statementId})` : ""}: ${e.message}`,
        );

        const entry = store.add({
          session,
          title,
          code,
          theme,
          mode: isFallback ? "fallback" : "openui",
          validationErrors,
          fallbackMarkdown: isFallback
            ? `### Fallback Content\n\nThe OpenUI Lang source failed validation, so AMIUI rendered this safe fallback view.\n\n\`\`\`text\n${code}\n\`\`\``
            : undefined,
        });

        broadcast("render", { entry }, session);
        sendJson(res, 200, {
          ok: true,
          entry: summarizeEntry(entry),
          warnings: validation.warnings,
          url: `http://${host}:${(server.address() as AddressInfo).port}/?session=${encodeURIComponent(session)}`,
        });
        return;
      }

      if (method === "GET" && (pathname === "/" || pathname === "/index.html")) {
        const sessionParam = reqUrl.searchParams.get("session");
        const session = sanitizeSessionId(sessionParam || "default");
        const entryIdParam = reqUrl.searchParams.get("id");
        const activeEntry =
          (entryIdParam ? store.getById(entryIdParam) : undefined) ??
          store.getLatest(session);

        const html = buildStandaloneHtml({
          code: activeEntry?.code ?? WELCOME_OPENUI,
          title: activeEntry?.title ?? `AMIUI Sidecar (${session})`,
          theme: activeEntry?.theme ?? "auto",
          mode: activeEntry?.mode ?? "openui",
          validationErrors: activeEntry?.validationErrors ?? [],
          fallbackMarkdown: activeEntry?.fallbackMarkdown,
          colophon: loadConfig(options?.homeDir).colophon,
          sidecar: {
            session,
            entryId: activeEntry?.id,
          },
        });

        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(html);
        return;
      }

      sendJson(res, 404, { ok: false, error: "Not found" });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      sendJson(res, 500, { ok: false, error: message });
    }
  });

  await new Promise<void>((resolvePromise, rejectPromise) => {
    server.once("error", rejectPromise);
    server.listen(requestedPort, host, () => {
      server.removeListener("error", rejectPromise);
      resolvePromise();
    });
  });

  const addr = server.address() as AddressInfo;
  const actualPort = addr.port;
  const url = `http://${host}:${actualPort}`;

  if (options?.writeRuntimeFile !== false) {
    writeSidecarRuntime(
      {
        pid: process.pid,
        host,
        port: actualPort,
        url,
        startedAt: new Date().toISOString(),
      },
      options?.homeDir,
    );
  }

  const close = () =>
    new Promise<void>((resolvePromise) => {
      for (const client of sseClients.keys()) {
        try {
          client.end();
        } catch {
          // ignore
        }
      }
      sseClients.clear();
      if (options?.writeRuntimeFile !== false) {
        clearSidecarRuntime(options?.homeDir);
      }
      server.close(() => resolvePromise());
    });

  return { server, store, host, port: actualPort, url, close };
}
