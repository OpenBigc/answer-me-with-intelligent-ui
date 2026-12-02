import esbuild from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

const distCliDir = resolve(rootDir, "dist/cli");
const skillScriptsDir = resolve(rootDir, "skills/answer-me-with-intelligent-ui/scripts");
mkdirSync(distCliDir, { recursive: true });
mkdirSync(skillScriptsDir, { recursive: true });

// Ensure offline renderer assets exist before embedding them
const rendererJsPath = resolve(rootDir, "dist/renderer/amiui-renderer.js");
const rendererCssPath = resolve(rootDir, "dist/renderer/amiui-renderer.css");
const rendererJs = readFileSync(rendererJsPath, "utf8");
const rendererCss = readFileSync(rendererCssPath, "utf8");

// Plugin that injects pre-built offline renderer JS/CSS as virtual module so the
// bundled CLI (and Skill script) is 100% self-contained with zero external files needed.
const embeddedAssetsPlugin = {
  name: "embedded-renderer-assets",
  setup(build) {
    build.onResolve({ filter: /^virtual:amiui-renderer-assets$/ }, () => ({
      path: "virtual:amiui-renderer-assets",
      namespace: "amiui-assets",
    }));
    build.onLoad({ filter: /.*/, namespace: "amiui-assets" }, () => ({
      contents: `export const RENDERER_JS = ${JSON.stringify(rendererJs)};\nexport const RENDERER_CSS = ${JSON.stringify(rendererCss)};`,
      loader: "js",
    }));
  },
};

// Also stub dynamic katex css import inside @openuidev/intelligent-ui-library when bundled for Node
const katexCssStubPlugin = {
  name: "katex-css-stub",
  setup(build) {
    build.onResolve({ filter: /^katex\/dist\/katex\.min\.css$/ }, () => ({
      path: "katex-css-stub",
      namespace: "katex-stub",
    }));
    build.onLoad({ filter: /.*/, namespace: "katex-stub" }, () => ({
      contents: "export default {};",
      loader: "js",
    }));
  },
};

const outCliPath = resolve(distCliDir, "amiui.mjs");

await esbuild.build({
  entryPoints: [resolve(rootDir, "bin/amiui.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  target: ["node20"],
  minify: true,
  outfile: outCliPath,
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
  plugins: [embeddedAssetsPlugin, katexCssStubPlugin],
  define: {
    "process.env.NODE_ENV": '"production"',
    __AMIUI_EMBEDDED_RENDERER__: "true",
  },
});

const skillCliPath = resolve(skillScriptsDir, "amiui.mjs");
copyFileSync(outCliPath, skillCliPath);

const sizeKB = (statSync(outCliPath).size / 1024).toFixed(1);
console.log(`Built self-contained CLI: dist/cli/amiui.mjs & skills/answer-me-with-intelligent-ui/scripts/amiui.mjs (${sizeKB} KB)`);
