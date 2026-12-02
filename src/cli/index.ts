import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildStandaloneHtml, inferTitleFromCode } from "../core/html.js";
import {
  getOpenUIPrompt,
  listComponents,
  stripCodeFences,
  validateOpenUI,
} from "../core/openui.js";
import {
  getDefaultPagesDir,
  hasCommand,
  openInBrowser,
  slugifyFilename,
  toFileUrl,
  writeFileAtomic,
} from "./sys.js";

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const VERSION = "0.1.0";

const HELP_TEXT = `amiui v${VERSION} — Answer Me With Intelligent UI CLI

Usage:
  amiui render [file] [options]      Validate & render OpenUI Lang to standalone offline HTML
  amiui validate [file] [--json]     Validate OpenUI Lang syntax, references, and components
  amiui components [--json]          List all available Intelligent UI components
  amiui prompt                       Print the OpenUI Lang system prompt & component signatures
  amiui doctor                       Check environment, Node version, and offline renderer assets
  amiui --help | --version

Render options:
  --out, -o <path>     Output HTML file path (default: ~/.amiui/pages/<timestamp>-<slug>.html)
  --title, -t <text>   Page title (default: inferred from first Title(...))
  --theme <mode>       Color theme: auto | light | dark (default: auto)
  --no-open            Do not open the rendered page in the default browser
  --json               Output structured JSON result (path, url, warnings, opened)

Examples:
  amiui render examples/calculators/llm-kv-cache.openui --no-open
  cat answer.openui | amiui render --title "KV Cache Calculator" --out ./kv.html --no-open
  amiui validate answer.openui --json
  amiui components
`;

function readInputSource(fileArg?: string, stdinText?: string): string {
  if (fileArg && fileArg !== "-") {
    const abs = resolve(fileArg);
    if (!existsSync(abs)) {
      throw new Error(`Input file not found: ${abs}`);
    }
    return readFileSync(abs, "utf8");
  }
  if (stdinText !== undefined) {
    return stdinText;
  }
  if (!process.stdin.isTTY) {
    return readFileSync(0, "utf8");
  }
  throw new Error("No input provided. Pass a file path or pipe OpenUI Lang via stdin.");
}

interface ParsedArgs {
  command: string;
  positionals: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const flags: Record<string, string | boolean> = {};
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--no-open" || arg === "--json" || arg === "--help" || arg === "-h" || arg === "--version" || arg === "-v") {
      flags[arg] = true;
    } else if (arg === "--out" || arg === "-o" || arg === "--title" || arg === "-t" || arg === "--theme") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Flag ${arg} requires a value.`);
      }
      flags[arg] = next;
      i += 1;
    } else if (arg.startsWith("--out=")) {
      flags["--out"] = arg.slice("--out=".length);
    } else if (arg.startsWith("--title=")) {
      flags["--title"] = arg.slice("--title=".length);
    } else if (arg.startsWith("--theme=")) {
      flags["--theme"] = arg.slice("--theme=".length);
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }

  const command = positionals.shift() ?? "";
  return { command, positionals, flags };
}

export function runCli(argv: string[], options?: { stdinText?: string }): CliResult {
  try {
    const { command, positionals, flags } = parseArgs(argv);

    if (flags["--version"] || flags["-v"]) {
      return { exitCode: 0, stdout: `${VERSION}\n`, stderr: "" };
    }

    if (!command || command === "help" || flags["--help"] || flags["-h"]) {
      return { exitCode: 0, stdout: HELP_TEXT, stderr: "" };
    }

    if (command === "components") {
      const comps = listComponents();
      if (flags["--json"]) {
        return { exitCode: 0, stdout: `${JSON.stringify(comps, null, 2)}\n`, stderr: "" };
      }
      const byGroup = new Map<string, typeof comps>();
      for (const c of comps) {
        const list = byGroup.get(c.group) ?? [];
        list.push(c);
        byGroup.set(c.group, list);
      }
      const lines: string[] = [`Intelligent UI Components (${comps.length} total):`];
      for (const [group, items] of byGroup) {
        lines.push(`\n## ${group}`);
        for (const item of items) {
          lines.push(`  - ${item.name}${item.description ? `: ${item.description}` : ""}`);
        }
      }
      return { exitCode: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
    }

    if (command === "prompt") {
      return { exitCode: 0, stdout: `${getOpenUIPrompt()}\n`, stderr: "" };
    }

    if (command === "doctor") {
      const checks: Array<{ name: string; ok: boolean; detail: string }> = [];
      const nodeMajor = Number(process.versions.node.split(".")[0]);
      checks.push({
        name: "Node.js",
        ok: nodeMajor >= 20,
        detail: `v${process.versions.node} (requires >=20)`,
      });

      const comps = listComponents();
      checks.push({
        name: "Intelligent UI Library",
        ok: comps.length > 0,
        detail: `${comps.length} components loaded`,
      });

      let rendererOk = false;
      let rendererDetail = "";
      try {
        const html = buildStandaloneHtml({
          code: 'root = Col([Title("Doctor Check")])',
          title: "Doctor Check",
        });
        const hasExternalAssetTag =
          /<script[^>]+src=/i.test(html) || /<link[^>]+href=/i.test(html);
        rendererOk = html.includes("__AMIUI_MOUNT__") && !hasExternalAssetTag;
        rendererDetail = `Offline bundle ready (${(Buffer.byteLength(html, "utf8") / 1024).toFixed(0)} KB standalone HTML, zero external script/link tags)`;
      } catch (err) {
        rendererDetail = err instanceof Error ? err.message : String(err);
      }
      checks.push({
        name: "Offline Renderer",
        ok: rendererOk,
        detail: rendererDetail,
      });

      const openerOk =
        process.platform === "win32" ||
        process.platform === "darwin" ||
        hasCommand("xdg-open") ||
        hasCommand("wslview");
      checks.push({
        name: "Browser Opener",
        ok: openerOk,
        detail: `${process.platform} (${openerOk ? "available" : "xdg-open not found; use --no-open"})`,
      });

      const allOk = checks.every((c) => c.ok);
      if (flags["--json"]) {
        return {
          exitCode: allOk ? 0 : 1,
          stdout: `${JSON.stringify({ ok: allOk, version: VERSION, checks }, null, 2)}\n`,
          stderr: "",
        };
      }

      const lines = [`amiui doctor (v${VERSION})`];
      for (const c of checks) {
        lines.push(`  [${c.ok ? "OK" : "FAIL"}] ${c.name}: ${c.detail}`);
      }
      return { exitCode: allOk ? 0 : 1, stdout: `${lines.join("\n")}\n`, stderr: "" };
    }

    if (command === "validate") {
      const raw = readInputSource(positionals[0], options?.stdinText);
      const result = validateOpenUI(raw);
      if (flags["--json"]) {
        return {
          exitCode: result.valid ? 0 : 1,
          stdout: `${JSON.stringify(result, null, 2)}\n`,
          stderr: "",
        };
      }
      if (result.valid) {
        const warnLines = result.warnings.map((w) => `WARN [${w.code}]: ${w.message}`);
        const summary = `VALID (${result.statementCount} statements)`;
        return {
          exitCode: 0,
          stdout: `${[summary, ...warnLines].join("\n")}\n`,
          stderr: "",
        };
      }
      const errLines = result.errors.map(
        (e) => `ERROR [${e.code}]${e.line ? ` (line ${e.line})` : ""}: ${e.message}`,
      );
      return {
        exitCode: 1,
        stdout: "",
        stderr: `INVALID OpenUI Lang (${result.errors.length} error(s)):\n${errLines.join("\n")}\n`,
      };
    }

    if (command === "render") {
      const raw = readInputSource(positionals[0], options?.stdinText);
      const code = stripCodeFences(raw);
      const validation = validateOpenUI(code);

      if (!validation.valid) {
        if (flags["--json"]) {
          return {
            exitCode: 1,
            stdout: `${JSON.stringify({ ok: false, validation }, null, 2)}\n`,
            stderr: "",
          };
        }
        const errLines = validation.errors.map(
          (e) => `  - [${e.code}]${e.line ? ` (line ${e.line})` : ""}: ${e.message}`,
        );
        return {
          exitCode: 1,
          stdout: "",
          stderr: `Refusing to render invalid OpenUI Lang (${validation.errors.length} error(s)):\n${errLines.join("\n")}\n`,
        };
      }

      const themeArg = String(flags["--theme"] ?? "auto");
      if (themeArg !== "auto" && themeArg !== "light" && themeArg !== "dark") {
        throw new Error(`Invalid --theme "${themeArg}". Expected: auto | light | dark.`);
      }

      const title =
        (typeof flags["--title"] === "string" && flags["--title"]) ||
        (typeof flags["-t"] === "string" && flags["-t"]) ||
        inferTitleFromCode(code);

      const outFlag =
        (typeof flags["--out"] === "string" && flags["--out"]) ||
        (typeof flags["-o"] === "string" && flags["-o"]) ||
        "";

      const outPath = outFlag
        ? resolve(outFlag)
        : join(getDefaultPagesDir(), slugifyFilename(title));

      const html = buildStandaloneHtml({
        code,
        title,
        theme: themeArg,
      });

      writeFileAtomic(outPath, html);

      const noOpen = Boolean(flags["--no-open"]);
      const openResult = noOpen
        ? { opened: false, url: toFileUrl(outPath), reason: "Skipped via --no-open" }
        : openInBrowser(outPath);

      const outputPayload = {
        ok: true,
        path: outPath,
        url: openResult.url,
        title,
        theme: themeArg,
        opened: openResult.opened,
        openReason: openResult.reason,
        warnings: validation.warnings,
      };

      if (flags["--json"]) {
        return {
          exitCode: 0,
          stdout: `${JSON.stringify(outputPayload, null, 2)}\n`,
          stderr: "",
        };
      }

      const lines = [
        `Rendered: ${outPath}`,
        `URL: ${openResult.url}`,
      ];
      if (!openResult.opened && openResult.reason && !noOpen) {
        lines.push(`Note: Browser did not auto-open (${openResult.reason}).`);
      }
      for (const w of validation.warnings) {
        lines.push(`WARN [${w.code}]: ${w.message}`);
      }
      return { exitCode: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
    }

    return {
      exitCode: 1,
      stdout: "",
      stderr: `Unknown command "${command}". Run \`amiui --help\` for usage.\n`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Error: ${message}\n`,
    };
  }
}
