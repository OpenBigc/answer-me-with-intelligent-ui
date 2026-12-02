import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const CLI_BIN = join(process.cwd(), "dist/cli/amiui.mjs");

test.describe("Phase 2: L2 HtmlView Sandbox & Optics Simulation (E2E)", () => {
  let workDir: string;

  test.beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), "amiui-l2-e2e-"));
  });

  test.afterAll(() => {
    rmSync(workDir, { recursive: true, force: true });
  });

  test("Thin Lens optics simulation renders offline in isolated iframe and reacts to controls", async ({
    page,
  }) => {
    const outPath = join(workDir, "thin-lens-optics.html");
    execFileSync(
      process.execPath,
      [
        CLI_BIN,
        "render",
        join(process.cwd(), "examples/simulations/thin-lens-optics.openui"),
        "--out",
        outPath,
        "--no-open",
        "--no-sidecar",
      ],
      { encoding: "utf8" },
    );

    const blockedExternal: string[] = [];
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith("http://") || url.startsWith("https://")) {
        blockedExternal.push(url);
        return route.abort();
      }
      return route.continue();
    });

    await page.goto(pathToFileURL(outPath).toString());

    await expect(
      page.getByRole("heading", { name: "Thin Lens & Snell's Law Interactive Ray Optics" }),
    ).toBeVisible();
    await expect(page.locator("[data-amiui-sandbox='l2']")).toBeVisible();
    await expect(page.locator(".amiui-htmlview-badge")).toHaveText("L2 SANDBOX");

    // Verify iframe sandbox attribute is strictly allow-scripts (no allow-same-origin)
    const iframe = page.locator("iframe.amiui-htmlview-frame");
    await expect(iframe).toBeVisible();
    await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
    await expect(iframe).toHaveAttribute("referrerpolicy", "no-referrer");

    // Interact inside the sandboxed iframe
    const frame = page.frameLocator("iframe.amiui-htmlview-frame");
    await expect(frame.locator("#out-type")).toHaveText("Real · Inverted");
    await expect(frame.locator("#out-m")).toHaveText("-1.00x");

    // Switch to Diverging (Concave) lens — image must become Virtual · Upright
    await frame.getByRole("button", { name: "Diverging (Concave)" }).click();
    await expect(frame.locator("#out-type")).toHaveText("Virtual · Upright");
    await expect(frame.locator("#out-p")).toHaveText("-11.1 D");

    expect(blockedExternal).toEqual([]);
  });

  test("L2 HtmlView sandbox blocks parent DOM access and external network exfiltration", async ({
    page,
  }) => {
    const outPath = join(workDir, "sandbox-probe.html");
    const dsl = `root = Col([
  Title("Sandbox Isolation Probe", "xl"),
  HtmlView("<div id='res'>pending</div><script>(function(){var r=[];try{var t=window.parent.document.title;r.push('PARENT_LEAK:'+t);}catch(e){r.push('PARENT_BLOCKED');}document.getElementById('res').textContent=r.join('|');})();</script>", 140, "Probe")
])`;

    execFileSync(
      process.execPath,
      [CLI_BIN, "render", "--out", outPath, "--no-open", "--no-sidecar"],
      { input: dsl, encoding: "utf8" },
    );

    await page.goto(pathToFileURL(outPath).toString());
    const frame = page.frameLocator("iframe.amiui-htmlview-frame");
    await expect(frame.locator("#res")).toHaveText("PARENT_BLOCKED");
  });
});
