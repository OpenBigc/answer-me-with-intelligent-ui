import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const rootDir = resolve(process.cwd());
const cliPath = resolve(rootDir, "dist/cli/amiui.mjs");
const tmpDir = resolve(rootDir, "dist/preview-shots");
const outDir = resolve(rootDir, "docs/assets");

mkdirSync(tmpDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

const targets = [
  {
    name: "kv-cache-light",
    source: "examples/calculators/llm-kv-cache.openui",
    theme: "light",
    viewport: { width: 1080, height: 860 },
  },
  {
    name: "kv-cache-dark",
    source: "examples/calculators/llm-kv-cache.openui",
    theme: "dark",
    viewport: { width: 1080, height: 860 },
  },
  {
    name: "rope-rotation",
    source: "examples/algorithms/rope-rotation.openui",
    theme: "light",
    viewport: { width: 1080, height: 820 },
  },
  {
    name: "rlhf-comparison",
    source: "examples/comparisons/rlhf-algorithms.openui",
    theme: "light",
    viewport: { width: 1080, height: 860 },
  },
  {
    name: "thin-lens-optics",
    source: "examples/simulations/thin-lens-optics.openui",
    theme: "light",
    viewport: { width: 1080, height: 960 },
  },
];

async function main() {
  const browser = await chromium.launch();
  try {
    for (const item of targets) {
      const htmlPath = resolve(tmpDir, `${item.name}.html`);
      execFileSync(
        process.execPath,
        [cliPath, "render", resolve(rootDir, item.source), "--out", htmlPath, "--theme", item.theme, "--no-open"],
        { stdio: "inherit" },
      );

      const page = await browser.newPage({ viewport: item.viewport, deviceScaleFactor: 2 });
      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (url.startsWith("http://") || url.startsWith("https://")) {
          return route.abort();
        }
        return route.continue();
      });

      await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
      await page.waitForSelector(".amiui-canvas", { timeout: 10000 });
      await page.waitForTimeout(300);

      const pngPath = resolve(outDir, `${item.name}.png`);
      await page.screenshot({ path: pngPath, fullPage: false });
      console.log(`Captured ${pngPath}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
