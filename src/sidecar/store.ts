import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { writeFileAtomic } from "../cli/sys.js";

export interface SidecarEntry {
  id: string;
  session: string;
  title: string;
  code: string;
  theme: "auto" | "light" | "dark";
  mode: "openui" | "fallback";
  validationErrors: string[];
  fallbackMarkdown?: string;
  createdAt: string;
}

export interface SidecarStateFile {
  version: 1;
  entries: SidecarEntry[];
}

export interface SidecarRuntimeInfo {
  pid: number;
  host: string;
  port: number;
  url: string;
  startedAt: string;
}

export function getAmiuiHomeDir(overrideDir?: string): string {
  const dir = overrideDir || process.env.AMIUI_HOME || join(homedir(), ".amiui");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function getHistoryFilePath(homeDir?: string): string {
  return join(getAmiuiHomeDir(homeDir), "history.json");
}

export function getSidecarRuntimePath(homeDir?: string): string {
  return join(getAmiuiHomeDir(homeDir), "sidecar.json");
}

export function sanitizeSessionId(raw?: string): string {
  const trimmed = (raw ?? "default").trim();
  const safe = trimmed.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return safe || "default";
}

export class SidecarStore {
  private readonly historyPath: string;
  private readonly maxEntries: number;
  private entries: SidecarEntry[] = [];

  constructor(options?: { homeDir?: string; maxEntries?: number }) {
    this.historyPath = getHistoryFilePath(options?.homeDir);
    this.maxEntries = options?.maxEntries ?? 200;
    this.load();
  }

  private load(): void {
    if (!existsSync(this.historyPath)) {
      this.entries = [];
      return;
    }
    try {
      const parsed = JSON.parse(readFileSync(this.historyPath, "utf8")) as Partial<SidecarStateFile>;
      if (Array.isArray(parsed.entries)) {
        this.entries = parsed.entries.filter(
          (e): e is SidecarEntry =>
            Boolean(e && typeof e.id === "string" && typeof e.code === "string"),
        );
      }
    } catch {
      this.entries = [];
    }
  }

  private persist(): void {
    const state: SidecarStateFile = {
      version: 1,
      entries: this.entries,
    };
    writeFileAtomic(this.historyPath, `${JSON.stringify(state, null, 2)}\n`);
  }

  add(input: Omit<SidecarEntry, "id" | "createdAt" | "session"> & { session?: string }): SidecarEntry {
    const entry: SidecarEntry = {
      id: randomUUID(),
      session: sanitizeSessionId(input.session),
      title: input.title,
      code: input.code,
      theme: input.theme,
      mode: input.mode,
      validationErrors: input.validationErrors ?? [],
      fallbackMarkdown: input.fallbackMarkdown,
      createdAt: new Date().toISOString(),
    };
    this.entries.unshift(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(0, this.maxEntries);
    }
    this.persist();
    return entry;
  }

  list(options?: { session?: string; limit?: number }): SidecarEntry[] {
    let items = this.entries;
    if (options?.session) {
      const target = sanitizeSessionId(options.session);
      items = items.filter((e) => e.session === target);
    }
    if (options?.limit && options.limit > 0) {
      items = items.slice(0, options.limit);
    }
    return items;
  }

  getById(id: string): SidecarEntry | undefined {
    return this.entries.find((e) => e.id === id);
  }

  getLatest(session?: string): SidecarEntry | undefined {
    if (session) {
      const target = sanitizeSessionId(session);
      return this.entries.find((e) => e.session === target);
    }
    return this.entries[0];
  }

  listSessions(): Array<{ session: string; count: number; updatedAt: string }> {
    const map = new Map<string, { count: number; updatedAt: string }>();
    for (const e of this.entries) {
      const prev = map.get(e.session);
      if (!prev) {
        map.set(e.session, { count: 1, updatedAt: e.createdAt });
      } else {
        prev.count += 1;
      }
    }
    return Array.from(map.entries()).map(([session, meta]) => ({
      session,
      count: meta.count,
      updatedAt: meta.updatedAt,
    }));
  }

  clear(session?: string): number {
    const before = this.entries.length;
    if (session) {
      const target = sanitizeSessionId(session);
      this.entries = this.entries.filter((e) => e.session !== target);
    } else {
      this.entries = [];
    }
    this.persist();
    return before - this.entries.length;
  }
}

export function writeSidecarRuntime(info: SidecarRuntimeInfo, homeDir?: string): void {
  writeFileAtomic(getSidecarRuntimePath(homeDir), `${JSON.stringify(info, null, 2)}\n`);
}

export function readSidecarRuntime(homeDir?: string): SidecarRuntimeInfo | null {
  const path = getSidecarRuntimePath(homeDir);
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as SidecarRuntimeInfo;
    if (parsed && typeof parsed.url === "string" && typeof parsed.port === "number") {
      return parsed;
    }
  } catch {
    // ignore corrupt runtime file
  }
  return null;
}

export function clearSidecarRuntime(homeDir?: string): void {
  const path = getSidecarRuntimePath(homeDir);
  try {
    if (existsSync(path)) {
      unlinkSync(path);
    }
  } catch {
    // ignore
  }
}
