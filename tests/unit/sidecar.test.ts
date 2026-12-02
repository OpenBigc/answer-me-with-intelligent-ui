import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startSidecarServer } from "../../src/sidecar/server.js";
import { readSidecarRuntime } from "../../src/sidecar/store.js";
import { tryPushToSidecar } from "../../src/sidecar/client.js";

describe("Browser Sidecar server & session isolation", () => {
  it("stores history per session, serves health/history/export, and isolates sessions", async () => {
    const homeDir = mkdtempSync(join(tmpdir(), "amiui-sidecar-"));
    const sidecar = await startSidecarServer({
      host: "127.0.0.1",
      port: 0,
      homeDir,
      writeRuntimeFile: true,
    });

    try {
      const pushedA = await tryPushToSidecar({
        code: 'root = Col([Title("Session A Turn 1", "xl"), Text("Alpha")])',
        session: "agent-a",
        homeDir,
      });
      expect(pushedA?.ok).toBe(true);
      expect(pushedA?.entry.session).toBe("agent-a");

      const pushedB = await tryPushToSidecar({
        code: 'root = Col([Title("Session B Turn 1", "xl"), Text("Beta")])',
        session: "agent-b",
        homeDir,
      });
      expect(pushedB?.ok).toBe(true);
      expect(pushedB?.entry.session).toBe("agent-b");

      const health = (await (await fetch(`${sidecar.url}/api/health`)).json()) as {
        ok: boolean;
        totalEntries: number;
      };
      expect(health.ok).toBe(true);
      expect(health.totalEntries).toBe(2);

      const histA = (await (
        await fetch(`${sidecar.url}/api/history?session=agent-a`)
      ).json()) as { entries: Array<{ title: string }> };
      expect(histA.entries.map((e) => e.title)).toEqual(["Session A Turn 1"]);

      const exportRes = await fetch(`${sidecar.url}/api/export/${pushedA!.entry.id}`);
      expect(exportRes.status).toBe(200);
      const exportedHtml = await exportRes.text();
      expect(exportedHtml).toContain("connect-src 'none'");
      expect(exportedHtml).toContain("Session A Turn 1");
    } finally {
      await sidecar.close();
      rmSync(homeDir, { recursive: true, force: true });
    }
  });

  it("auto-starts a background sidecar with --ensure-sidecar and reuses it on subsequent renders", () => {
    const cliPath = resolve("dist/cli/amiui.mjs");
    if (!existsSync(cliPath)) return;

    const homeDir = mkdtempSync(join(tmpdir(), "amiui-ensure-sidecar-"));
    const env = { ...process.env, AMIUI_HOME: homeDir };
    let pidToKill: number | undefined;

    try {
      // 1st render without --ensure-sidecar -> standalone HTML, no sidecar started
      const firstRaw = execFileSync(
        process.execPath,
        [cliPath, "render", "--no-open", "--json"],
        {
          input: 'root = Col([Title("Turn 1 Standalone", "xl"), Text("Offline file")])',
          encoding: "utf8",
          env,
        },
      );
      const first = JSON.parse(firstRaw) as {
        ok: boolean;
        delivery?: string;
        path?: string;
      };
      expect(first.ok).toBe(true);
      expect(first.delivery).toBeUndefined();
      expect(first.path).toBeTruthy();
      expect(readSidecarRuntime(homeDir)).toBeNull();

      // 2nd render with --ensure-sidecar -> spawns background sidecar & pushes
      const secondRaw = execFileSync(
        process.execPath,
        [cliPath, "render", "--ensure-sidecar", "--session", "chat-1", "--no-open", "--json"],
        {
          input: 'root = Col([Title("Turn 2 Sidecar", "xl"), Text("Auto started")])',
          encoding: "utf8",
          env,
        },
      );
      const second = JSON.parse(secondRaw) as {
        ok: boolean;
        delivery: string;
        sidecarStarted: boolean;
        sidecarPid?: number;
        session: string;
      };
      expect(second.ok).toBe(true);
      expect(second.delivery).toBe("sidecar");
      expect(second.sidecarStarted).toBe(true);
      expect(second.session).toBe("chat-1");
      pidToKill = second.sidecarPid ?? readSidecarRuntime(homeDir)?.pid;

      // 3rd render with --ensure-sidecar -> reuses existing sidecar (sidecarStarted: false)
      const thirdRaw = execFileSync(
        process.execPath,
        [cliPath, "render", "--ensure-sidecar", "--session", "chat-1", "--no-open", "--json"],
        {
          input: 'root = Col([Title("Turn 3 Sidecar", "xl"), Text("Reused")])',
          encoding: "utf8",
          env,
        },
      );
      const third = JSON.parse(thirdRaw) as {
        ok: boolean;
        delivery: string;
        sidecarStarted: boolean;
        session: string;
      };
      expect(third.ok).toBe(true);
      expect(third.delivery).toBe("sidecar");
      expect(third.sidecarStarted).toBe(false);
      expect(third.session).toBe("chat-1");
    } finally {
      if (pidToKill) {
        try {
          process.kill(pidToKill);
        } catch {
          // ignore if already exited
        }
      }
      rmSync(homeDir, { recursive: true, force: true });
    }
  });
});
