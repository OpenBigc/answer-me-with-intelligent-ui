import { test, expect } from "@playwright/test";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const CLI_BIN = join(process.cwd(), "dist/cli/amiui.mjs");

function startSidecarProcess(homeDir: string): Promise<{ proc: ChildProcess; url: string }> {
  return new Promise((resolvePromise, rejectPromise) => {
    const proc = spawn(process.execPath, [CLI_BIN, "serve", "--port", "0", "--no-open"], {
      env: { ...process.env, AMIUI_HOME: homeDir },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdoutBuf = "";
    let stderrBuf = "";
    const timer = setTimeout(() => {
      proc.kill();
      rejectPromise(new Error(`Sidecar startup timed out. stderr: ${stderrBuf}`));
    }, 10000);

    proc.stdout?.on("data", (chunk: Buffer) => {
      stdoutBuf += chunk.toString("utf8");
      const match = stdoutBuf.match(/running at (http:\/\/127\.0\.0\.1:\d+)/);
      if (match?.[1]) {
        clearTimeout(timer);
        resolvePromise({ proc, url: match[1] });
      }
    });

    proc.stderr?.on("data", (chunk: Buffer) => {
      stderrBuf += chunk.toString("utf8");
    });

    proc.once("exit", (code) => {
      clearTimeout(timer);
      rejectPromise(new Error(`Sidecar exited early (${code}). stderr: ${stderrBuf}`));
    });
  });
}

test.describe("Phase 1 Polish + Phase 3 Browser Sidecar (E2E)", () => {
  let tmpDir: string;
  let sidecarProc: ChildProcess;
  let sidecarUrl: string;

  test.beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), "amiui-e2e-sidecar-"));
    const started = await startSidecarProcess(tmpDir);
    sidecarProc = started.proc;
    sidecarUrl = started.url;
  });

  test.afterAll(() => {
    sidecarProc?.kill();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  test("ZH + KaTeX + Python code example renders cleanly offline", async ({ page }) => {
    await page.route(/^https?:\/\//, (route) => route.abort());
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const outPath = join(tmpDir, "attention-zh.html");
    execFileSync(
      process.execPath,
      [
        CLI_BIN,
        "render",
        join(process.cwd(), "examples/algorithms/attention-zh.openui"),
        "--no-open",
        "--no-sidecar",
        "--out",
        outPath,
      ],
      { encoding: "utf8" },
    );

    await page.goto(pathToFileURL(outPath).toString());
    await expect(
      page.getByRole("heading", { name: "缩放点积注意力（中文 + 公式 + 代码）" }),
    ).toBeVisible();
    await expect(page.locator(".katex").first()).toBeVisible();
    // Both block Math(...) and inline $...$ formulas inside Text/Markdown should render as KaTeX
    const katexCount = await page.locator(".katex").count();
    expect(katexCount).toBeGreaterThanOrEqual(6);
    const bodyText = await page.locator("main").innerText();
    expect(bodyText).not.toContain("\\sqrt{d_k}");
    expect(bodyText).not.toContain("\\mathcal{N}");
    await expect(page.getByText("scaled_dot_product_attention")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Fallback mode renders clear error banner and fallback Markdown instead of blank page", async ({
    page,
  }) => {
    await page.route(/^https?:\/\//, (route) => route.abort());
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const outPath = join(tmpDir, "fallback.html");
    execFileSync(
      process.execPath,
      [CLI_BIN, "render", "--fallback", "--no-open", "--no-sidecar", "--out", outPath],
      { input: "root = NonExistentWidget(42)", encoding: "utf8" },
    );

    await page.goto(pathToFileURL(outPath).toString());
    await expect(page.getByText("Intelligent UI Fallback Mode")).toBeVisible();
    await expect(page.getByText("NonExistentWidget").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Case 8: Browser Sidecar live-updates via SSE without opening a new tab and supports history + session isolation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    // Open persistent Sidecar page for session "demo"
    await page.goto(`${sidecarUrl}/?session=demo`);
    await expect(page.getByText("● LIVE")).toBeVisible();
    await expect(page.getByText("AMIUI Browser Sidecar")).toBeVisible();

    // Turn 1: push KV Cache calculator via CLI --sidecar
    execFileSync(
      process.execPath,
      [
        CLI_BIN,
        "render",
        join(process.cwd(), "examples/calculators/llm-kv-cache.openui"),
        "--session",
        "demo",
        "--sidecar",
        sidecarUrl,
      ],
      { encoding: "utf8" },
    );
    await expect(
      page.getByRole("heading", { name: "LLM Inference VRAM & KV Cache Calculator" }),
    ).toBeVisible();

    // Push to a DIFFERENT session ("other") — must NOT overwrite "demo" tab
    execFileSync(
      process.execPath,
      [
        CLI_BIN,
        "render",
        join(process.cwd(), "examples/comparisons/rlhf-algorithms.openui"),
        "--session",
        "other",
        "--sidecar",
        sidecarUrl,
      ],
      { encoding: "utf8" },
    );
    await page.waitForTimeout(300);
    await expect(
      page.getByRole("heading", { name: "LLM Inference VRAM & KV Cache Calculator" }),
    ).toBeVisible();

    // Turn 2 in "demo" session: push RoPE rotation — same browser tab updates live
    execFileSync(
      process.execPath,
      [
        CLI_BIN,
        "render",
        join(process.cwd(), "examples/algorithms/rope-rotation.openui"),
        "--session",
        "demo",
        "--sidecar",
        sidecarUrl,
      ],
      { encoding: "utf8" },
    );
    await expect(
      page.getByRole("heading", { name: "RoPE — Rotary Position Embedding" }),
    ).toBeVisible();

    // Open History sidebar and switch back to Turn 1
    await page.getByRole("button", { name: /History \(2\)/ }).click();
    await page.getByRole("button", { name: /LLM Inference VRAM & KV Cache Calculator/ }).click();
    await expect(
      page.getByRole("heading", { name: "LLM Inference VRAM & KV Cache Calculator" }),
    ).toBeVisible();

    expect(errors).toEqual([]);
  });
});
