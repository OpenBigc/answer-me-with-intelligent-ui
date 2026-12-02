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
