import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const CLI_BIN = join(process.cwd(), "dist/cli/amiui.mjs");

function runAmiui(args: string[], input?: string): { stdout: string; status: number } {
  try {
    const stdout = execFileSync(process.execPath, [CLI_BIN, ...args], {
      input,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { stdout, status: 0 };
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return {
      stdout: `${e.stdout ?? ""}${e.stderr ?? ""}`,
      status: e.status ?? 1,
    };
  }
}

describe("amiui standalone CLI", () => {
  it("runs doctor successfully", () => {
    const res = runAmiui(["doctor"]);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("[OK] Intelligent UI Library:");
    expect(res.stdout).toContain("[OK] Offline Renderer:");
  });

  it("lists components as JSON", () => {
    const res = runAmiui(["components", "--json"]);
    expect(res.status).toBe(0);
    const parsed = JSON.parse(res.stdout) as Array<{ name: string; group: string }>;
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThanOrEqual(40);
  });

  it("renders valid OpenUI Lang to self-contained offline HTML without external CDNs", () => {
    const dir = mkdtempSync(join(tmpdir(), "amiui-test-"));
    try {
      const outPath = join(dir, "page.html");
      const dsl = 'root = Col([Title("Offline </script> Test", "xl"), Text("Works offline.")])';
      const res = runAmiui(["render", "--no-open", "--title", "Security Test", "--out", outPath], dsl);
      expect(res.status).toBe(0);
      expect(res.stdout).toContain(outPath);

      const html = readFileSync(outPath, "utf8");
      // Strict CSP with nonce, no external CDN scripts or stylesheets
      expect(html).toContain("Content-Security-Policy");
      expect(html).toContain("script-src 'nonce-");
      expect(html).not.toMatch(/<script[^>]+src="https?:/i);
      expect(html).not.toMatch(/<link[^>]+href="https?:/i);
      // Safe JSON escaping for </script>
      expect(html).not.toContain('Offline </script> Test');
      expect(html).toContain('Offline \\u003c/script\\u003e Test');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects invalid OpenUI Lang on validate with non-zero exit code", () => {
    const res = runAmiui(["validate"], 'root = NonExistentComponent("x")');
    expect(res.status).toBe(1);
    expect(res.stdout).toContain("INVALID");
  });

  it("rejects invalid OpenUI Lang on render with actionable error details", () => {
    const dir = mkdtempSync(join(tmpdir(), "amiui-invalid-"));
    try {
      const outPath = join(dir, "bad.html");
      const res = runAmiui(["render", "--no-open", "--out", outPath], "root = BrokenWidget(123)");
      expect(res.status).toBe(1);
      expect(res.stdout).toContain("BrokenWidget");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("renders a safe Markdown fallback page when --fallback is passed on invalid DSL", () => {
    const dir = mkdtempSync(join(tmpdir(), "amiui-fallback-"));
    try {
      const outPath = join(dir, "fallback.html");
      const res = runAmiui(
        ["render", "--fallback", "--no-open", "--json", "--out", outPath],
        "root = BrokenWidget(123)",
      );
      expect(res.status).toBe(0);
      const parsed = JSON.parse(res.stdout) as { ok: boolean; mode: string; validationErrors: string[] };
      expect(parsed.ok).toBe(true);
      expect(parsed.mode).toBe("fallback");
      expect(parsed.validationErrors.length).toBeGreaterThan(0);

      const html = readFileSync(outPath, "utf8");
      expect(html).toContain('"mode":"fallback"');
      expect(html).toContain("BrokenWidget");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("installs the Agent Skill into a custom destination directory via `amiui install --dest`", () => {
    const dir = mkdtempSync(join(tmpdir(), "amiui-install-"));
    try {
      const dest = join(dir, "answer-me-with-intelligent-ui");
      const res = runAmiui(["install", "--dest", dest, "--json"]);
      expect(res.status).toBe(0);
      const parsed = JSON.parse(res.stdout) as { ok: boolean; destDir: string; target: string };
      expect(parsed.ok).toBe(true);
      expect(parsed.target).toBe("custom");
      expect(readFileSync(join(dest, "SKILL.md"), "utf8")).toContain("name: answer-me-with-intelligent-ui");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
