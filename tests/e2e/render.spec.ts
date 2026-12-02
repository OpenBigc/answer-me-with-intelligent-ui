import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const CLI_BIN = join(process.cwd(), "dist/cli/amiui.mjs");

function renderExample(relPath: string, title: string, outDir: string, name: string): string {
  const outPath = join(outDir, `${name}.html`);
  execFileSync(
    process.execPath,
    [CLI_BIN, "render", join(process.cwd(), relPath), "--no-open", "--title", title, "--out", outPath],
    { encoding: "utf8" },
  );
  return pathToFileURL(outPath).toString();
}

test.describe("AMIUI Standalone Offline Rendering (E2E)", () => {
  let outDir: string;

  test.beforeAll(() => {
    outDir = mkdtempSync(join(tmpdir(), "amiui-e2e-"));
  });

  test.afterAll(() => {
    rmSync(outDir, { recursive: true, force: true });
  });

  test("Case 4: LLM KV Cache calculator renders offline, updates reactively, and generates follow-up prompt", async ({
    page,
  }) => {
    // Block all external network requests to guarantee 100% offline rendering
    await page.route(/^https?:\/\//, (route) => route.abort());

    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const url = renderExample(
      "examples/calculators/llm-kv-cache.openui",
      "LLM KV Cache Calculator",
      outDir,
      "kv-cache",
    );
    await page.goto(url);

    await expect(page.getByText("LLM Inference VRAM & KV Cache Calculator")).toBeVisible();
    await expect(page.getByRole("heading", { name: "41.2 GB" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "16.76 GB" })).toBeVisible();

    // Switch KV Cache precision to FP8 (1B) -> halves KV cache to 20.6 GB
    const fp8Options = page.getByText("FP8 (1B)", { exact: true });
    await fp8Options.nth(1).click();
    await expect(page.getByRole("heading", { name: "20.6 GB" })).toBeVisible();

    // Click follow-up action button -> floating follow-up prompt bar appears (Case 9)
    await page.getByRole("button", { name: "Add Tensor Parallelism & Throughput analysis" }).click();
    const followUpRegion = page.getByRole("region", { name: "Follow-up prompt for agent" });
    await expect(followUpRegion).toBeVisible();
    await expect(followUpRegion).toContainText("Tensor Parallelism");

    // Toggle theme
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Export standalone HTML copy and verify the exported file renders cleanly offline
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export HTML" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("llm-kv-cache-calculator.html");
    const exportedPath = join(outDir, "exported-copy.html");
    await download.saveAs(exportedPath);

    await page.goto(pathToFileURL(exportedPath).toString());
    await expect(page.getByText("LLM Inference VRAM & KV Cache Calculator")).toBeVisible();
    await expect(page.getByRole("heading", { name: "41.2 GB" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Case 2: RLHF algorithms comparison table switches dimensions offline", async ({ page }) => {
    await page.route(/^https?:\/\//, (route) => route.abort());
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const url = renderExample(
      "examples/comparisons/rlhf-algorithms.openui",
      "RLHF Algorithms",
      outDir,
      "rlhf",
    );
    await page.goto(url);

    await expect(page.getByText("RL Post-Training Algorithms: PPO vs GRPO vs DAPO vs GSPO")).toBeVisible();
    await expect(page.getByText("Clip-Higher (asymmetric clip) + token-level loss")).toBeVisible();

    await page.getByText("Memory & Compute", { exact: true }).click();
    await expect(page.getByText("Policy + Ref + Critic + RM (4)")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Case 3, 5, 6: Bias-Variance chart, Transformer diagram, and RoPE SVG render without errors", async ({
    page,
  }) => {
    await page.route(/^https?:\/\//, (route) => route.abort());
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const chartUrl = renderExample(
      "examples/charts/bias-variance-tradeoff.openui",
      "Bias-Variance Tradeoff",
      outDir,
      "bias-variance",
    );
    await page.goto(chartUrl);
    await expect(page.getByText("Bias–Variance Tradeoff")).toBeVisible();
    await expect(page.getByText("Balanced Sweet Spot")).toBeVisible();

    const archUrl = renderExample(
      "examples/algorithms/transformer-architecture.openui",
      "Transformer Architecture",
      outDir,
      "transformer",
    );
    await page.goto(archUrl);
    await expect(page.getByText("Transformer Architecture Overview")).toBeVisible();
    await expect(page.locator('svg[aria-label="Decoder-Only Transformer Architecture Diagram"]')).toBeVisible();

    const ropeUrl = renderExample(
      "examples/algorithms/rope-rotation.openui",
      "RoPE Rotation",
      outDir,
      "rope",
    );
    await page.goto(ropeUrl);
    await expect(page.getByText("RoPE — Rotary Position Embedding")).toBeVisible();
    await expect(page.locator('svg[aria-label="RoPE 2D Vector Rotation Diagram"]')).toBeVisible();

    // Narrow viewport check (500px wide): no excessive horizontal overflow
    await page.setViewportSize({ width: 500, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(8);

    expect(errors).toEqual([]);
  });
});
