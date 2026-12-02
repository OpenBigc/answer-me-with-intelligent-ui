import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startSidecarServer } from "../../src/sidecar/server.js";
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
});
