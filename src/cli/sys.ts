import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const WINDOWS_BUSY_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);

function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Atomically write a UTF-8 file, retrying rename briefly on Windows if an
 * antivirus scanner or browser holds a transient lock.
 */
export function writeFileAtomic(targetPath: string, content: string): void {
  const abs = resolve(targetPath);
  mkdirSync(dirname(abs), { recursive: true });
  const tempPath = `${abs}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tempPath, content, "utf8");

  for (let attempt = 1; ; attempt += 1) {
    try {
      renameSync(tempPath, abs);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (process.platform !== "win32" || attempt > 5 || !code || !WINDOWS_BUSY_CODES.has(code)) {
        throw err;
      }
      sleepSync(25 * attempt);
    }
  }
}

export function getDefaultPagesDir(): string {
  const custom = process.env.AMIUI_HOME?.trim();
  const base = custom ? resolve(custom) : join(homedir(), ".amiui");
  return join(base, "pages");
}

export function slugifyFilename(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `${stamp}-${ascii || "answer"}.html`;
}

export function hasCommand(cmd: string): boolean {
  const checker = process.platform === "win32" ? "where" : "which";
  return spawnSync(checker, [cmd], { stdio: "ignore" }).status === 0;
}

export function toFileUrl(filePath: string): string {
  return pathToFileURL(resolve(filePath)).href;
}

export interface OpenBrowserResult {
  opened: boolean;
  url: string;
  reason?: string;
}

/**
 * Open a local HTML file or localhost URL in the user's default browser across Windows, macOS, and Linux.
 */
export function openInBrowser(target: string): OpenBrowserResult {
  const isHttpUrl = /^https?:\/\//i.test(target);
  const absPath = isHttpUrl ? target : resolve(target);
  const url = isHttpUrl ? target : toFileUrl(absPath);

  if (process.env.CI || process.env.AMIUI_NO_OPEN === "1") {
    return { opened: false, url, reason: "Disabled by environment (CI or AMIUI_NO_OPEN=1)." };
  }

  try {
    if (process.platform === "darwin") {
      const child = spawn("open", [absPath], { detached: true, stdio: "ignore" });
      child.unref();
      return { opened: true, url };
    }

    if (process.platform === "win32") {
      // Use cmd /c start "" "<url>" for reliable Windows default browser launch
      const child = spawn("cmd.exe", ["/c", "start", "", url], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
      child.unref();
      return { opened: true, url };
    }

    // Linux / WSL
    if (process.env.WSL_DISTRO_NAME && hasCommand("wslview")) {
      const child = spawn("wslview", [absPath], { detached: true, stdio: "ignore" });
      child.unref();
      return { opened: true, url };
    }

    if (hasCommand("xdg-open")) {
      const child = spawn("xdg-open", [absPath], { detached: true, stdio: "ignore" });
      child.unref();
      return { opened: true, url };
    }

    return { opened: false, url, reason: "No browser opener found (xdg-open unavailable)." };
  } catch (err) {
    return {
      opened: false,
      url,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}
