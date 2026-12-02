import esbuild from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const outDir = resolve(rootDir, "dist/renderer");
mkdirSync(outDir, { recursive: true });

// Keep KaTeX CSS inlined and suppress dynamic katex.min.css import inside Math.mjs
// because we inline katex.min.css directly into the standalone HTML (with woff2 fonts embedded or stripped).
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

await esbuild.build({
  entryPoints: [resolve(rootDir, "src/renderer/entry.tsx")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  sourcemap: false,
  outfile: resolve(outDir, "amiui-renderer.js"),
  plugins: [katexCssStubPlugin],
  define: {
    "process.env.NODE_ENV": '"production"',
  },
  loader: {
    ".css": "css",
    ".woff2": "dataurl",
    ".woff": "dataurl",
    ".ttf": "dataurl",
  },
});

// Build a clean offline KaTeX CSS with only woff2 font faces embedded as data URLs
// (avoiding bloated .ttf/.woff duplicates so the offline bundle stays lean).
const katexCssPath = resolve(rootDir, "node_modules/katex/dist/katex.min.css");
const katexFontsDir = resolve(rootDir, "node_modules/katex/dist/fonts");
let katexCss = readFileSync(katexCssPath, "utf8");
katexCss = katexCss.replace(
  /url\(fonts\/([^)]+\.woff2)\)\s*format\("woff2"\)(?:,url\(fonts\/[^)]+\)\s*format\("[^"]+"\))*/g,
  (_match, file) => {
    const data = readFileSync(resolve(katexFontsDir, file)).toString("base64");
    return `url("data:font/woff2;base64,${data}") format("woff2")`;
  },
);

const bundledCssPath = resolve(outDir, "amiui-renderer.css");
const shellCss = readFileSync(bundledCssPath, "utf8");
writeFileSync(bundledCssPath, `${katexCss}\n${shellCss}`, "utf8");

const jsSizeKB = (readFileSync(resolve(outDir, "amiui-renderer.js")).byteLength / 1024).toFixed(1);
const cssSizeKB = (readFileSync(bundledCssPath).byteLength / 1024).toFixed(1);
console.log(`Built offline renderer bundle: amiui-renderer.js (${jsSizeKB} KB), amiui-renderer.css (${cssSizeKB} KB)`);
