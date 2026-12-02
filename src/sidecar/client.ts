import { spawn } from "node:child_process";
import { readSidecarRuntime } from "./store.js";

export interface PushToSidecarOptions {
  code: string;
  title?: string;
  theme?: "auto" | "light" | "dark";
  session?: string;
  fallback?: boolean;
  serverUrl?: string;
  homeDir?: string;
  timeoutMs?: number;
}

export interface PushToSidecarResult {
  ok: true;
  url: string;
  entry: {
    id: string;
    session: string;
    title: string;
    theme: string;
    mode: string;
    createdAt: string;
  };
  warnings: Array<{ code: string; message: string }>;
}

export interface EnsureBackgroundSidecarOptions {
  cliScriptPath: string;
  port?: number;
  homeDir?: string;
  timeoutMs?: number;
}

export interface EnsureBackgroundSidecarResult {
  started: boolean;
  url: string;
  port: number;
  pid?: number;
}

async function isSidecarHealthy(baseUrl: string, timeoutMs = 800): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}/api/health`, { signal: controller.signal });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data?.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function ensureBackgroundSidecar(
  options: EnsureBackgroundSidecarOptions,
): Promise<EnsureBackgroundSidecarResult> {
  const existing = readSidecarRuntime(options.homeDir);
  if (existing?.url && (await isSidecarHealthy(existing.url))) {
    return {
      started: false,
      url: existing.url.replace(/\/+$/, ""),
      port: existing.port,
      pid: existing.pid,
    };
  }

  const desiredPort = options.port ?? 3847;
  const child = spawn(
    process.execPath,
    [options.cliScriptPath, "serve", "--port", String(desiredPort), "--no-open"],
    {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      env: options.homeDir
        ? { ...process.env, AMIUI_HOME: options.homeDir }
        : process.env,
    },
  );
  child.unref();

  const deadline = Date.now() + (options.timeoutMs ?? 6000);
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 120));
    const runtime = readSidecarRuntime(options.homeDir);
    if (runtime?.url && (await isSidecarHealthy(runtime.url, 500))) {
      return {
        started: true,
        url: runtime.url.replace(/\/+$/, ""),
        port: runtime.port,
        pid: runtime.pid,
      };
    }
  }

  throw new Error(
    `Timed out waiting for background AMIUI Browser Sidecar on port ${desiredPort}.`,
  );
}

export function resolveSidecarBaseUrl(explicitUrl?: string, homeDir?: string): string | null {
  if (explicitUrl?.trim()) {
    return explicitUrl.trim().replace(/\/+$/, "");
  }
  const runtime = readSidecarRuntime(homeDir);
  return runtime?.url ? runtime.url.replace(/\/+$/, "") : null;
}

export async function tryPushToSidecar(
  options: PushToSidecarOptions,
): Promise<PushToSidecarResult | null> {
  const baseUrl = resolveSidecarBaseUrl(options.serverUrl, options.homeDir);
  if (!baseUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 2500);
  try {
    const res = await fetch(`${baseUrl}/api/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: options.code,
        title: options.title,
        theme: options.theme,
        session: options.session,
        fallback: options.fallback,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Sidecar rejected render (${res.status}): ${text}`);
    }

    const data = (await res.json()) as PushToSidecarResult;
    if (!data?.ok) return null;
    return data;
  } catch (err) {
    // If explicit serverUrl was provided, propagate error; if auto-discovered, fall back silently.
    if (options.serverUrl) {
      throw err;
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}
