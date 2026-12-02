import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  CONFIG_SCHEMA,
  getConfigFilePath,
  loadConfig,
  setConfigValue,
} from "../core/config.js";
import { buildStandaloneHtml, inferTitleFromCode } from "../core/html.js";
import {
  getOpenUIPrompt,
  listComponents,
  stripCodeFences,
  validateOpenUI,
} from "../core/openui.js";
import {
  ensureBackgroundSidecar,
  tryPushToSidecar,
} from "../sidecar/client.js";
import { startSidecarServer } from "../sidecar/server.js";
import { SidecarStore } from "../sidecar/store.js";
import { installSkill, type SkillTarget } from "./install.js";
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
  amiui render [file] [options]      Validate & render OpenUI Lang to standalone offline HTML (or live-push to Sidecar)
  amiui serve [options]              Start the local Browser Sidecar server (SSE live reload + history + sessions)
  amiui history [options]            List or clear local Sidecar history entries
  amiui validate [file] [--json]     Validate OpenUI Lang syntax, references, and components
  amiui components [--json]          List all available Intelligent UI components
  amiui prompt                       Print the OpenUI Lang system prompt & component signatures
  amiui install [options]            Install the Agent Skill into ~/.agents, ~/.claude, ~/.codex, or ~/.pi
  amiui config [get|set] [key] [val] View or update user settings (e.g. \`amiui config set colophon off\`)
  amiui doctor                       Check environment, Node version, and offline renderer assets
  amiui --help | --version

Render options:
  --out, -o <path>     Output HTML file path (default: ~/.amiui/pages/<timestamp>-<slug>.html)
  --title, -t <text>   Page title (default: inferred from first Title(...))
  --theme <mode>       Color theme: auto | light | dark (default: auto)
  --session <name>     Sidecar session name (default: default)
  --sidecar <url>      Push directly to a specific Sidecar URL (auto-detected if running)
  --ensure-sidecar     Auto-start a local background Sidecar if none is running, then push to it
  --no-sidecar         Always write standalone HTML instead of pushing to a running Sidecar
  --no-colophon        Hide the "Powered by Answer Me With Intelligent UI · ★ GitHub" credit for this render
  --fallback           On invalid DSL, render a safe Markdown fallback page instead of failing
  --no-open            Do not open the rendered page in the default browser
  --json               Output structured JSON result (path, url, warnings, opened)

Serve options:
  --port <num>         Local port to bind (default: 3847, localhost 127.0.0.1 only)
  --session <name>     Default session to open in browser (default: default)
  --no-open            Do not auto-open the Sidecar page in the default browser

History options:
  --session <name>     Filter by session name
  --limit <num>        Max entries to display (default: 20)
  --clear              Clear stored history (scoped to --session if provided)
  --json               Output structured JSON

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
    if (
      arg === "--no-open" ||
      arg === "--no-sidecar" ||
      arg === "--no-colophon" ||
      arg === "--ensure-sidecar" ||
      arg === "--clear" ||
      arg === "--json" ||
      arg === "--fallback" ||
      arg === "--help" ||
      arg === "-h" ||
      arg === "--version" ||
      arg === "-v"
    ) {
      flags[arg] = true;
    } else if (
      arg === "--out" ||
      arg === "-o" ||
      arg === "--title" ||
      arg === "-t" ||
      arg === "--theme" ||
      arg === "--session" ||
      arg === "--sidecar" ||
      arg === "--port" ||
      arg === "--limit" ||
      arg === "--target" ||
      arg === "--dest"
    ) {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Flag ${arg} requires a value.`);
      }
      flags[arg] = next;
      i += 1;
    } else if (arg.startsWith("--") && arg.includes("=")) {
      const eq = arg.indexOf("=");
      const key = arg.slice(0, eq);
      const val = arg.slice(eq + 1);
      if (
        key === "--out" ||
        key === "--title" ||
        key === "--theme" ||
        key === "--session" ||
        key === "--sidecar" ||
        key === "--port" ||
        key === "--limit" ||
        key === "--target" ||
        key === "--dest"
      ) {
        flags[key] = val;
      } else {
        throw new Error(`Unknown option: ${key}`);
      }
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }

  const command = positionals.shift() ?? "";
  return { command, positionals, flags };
}

export async function runCli(
  argv: string[],
  options?: { stdinText?: string },
): Promise<CliResult> {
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

    if (command === "config") {
      const sub = positionals[0];
      if (!sub || sub === "list") {
        const cfg = loadConfig();
        if (flags["--json"]) {
          return {
            exitCode: 0,
            stdout: `${JSON.stringify({ path: getConfigFilePath(), config: cfg, schema: CONFIG_SCHEMA }, null, 2)}\n`,
            stderr: "",
          };
        }
        const lines = [
          `Config file: ${getConfigFilePath()}`,
          "",
          ...Object.values(CONFIG_SCHEMA).map((meta) => {
            const val = cfg[meta.key] ? "on" : "off";
            return `  ${meta.key} = ${val}  (default: ${meta.defaultValue ? "on" : "off"}) — ${meta.description}`;
          }),
        ];
        return { exitCode: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
      }

      if (sub === "get") {
        const key = positionals[1];
        if (!key || !(key in CONFIG_SCHEMA)) {
          throw new Error(
            `Unknown config key "${key ?? ""}". Supported keys: ${Object.keys(CONFIG_SCHEMA).join(", ")}`,
          );
        }
        const cfg = loadConfig();
        const val = cfg[key as keyof typeof cfg];
        return {
          exitCode: 0,
          stdout: flags["--json"]
            ? `${JSON.stringify({ key, value: val })}\n`
            : `${val ? "on" : "off"}\n`,
          stderr: "",
        };
      }

      if (sub === "set") {
        const key = positionals[1];
        const rawVal = positionals[2];
        if (!key || rawVal === undefined) {
          throw new Error("Usage: amiui config set <key> <on|off>");
        }
        const updated = setConfigValue(key, rawVal);
        const val = updated[key as keyof typeof updated];
        if (flags["--json"]) {
          return {
            exitCode: 0,
            stdout: `${JSON.stringify({ ok: true, key, value: val, config: updated }, null, 2)}\n`,
            stderr: "",
          };
        }
        return {
          exitCode: 0,
          stdout: `Set ${key} = ${val ? "on" : "off"} (${getConfigFilePath()})\n`,
          stderr: "",
        };
      }

      throw new Error(
        `Unknown config subcommand "${sub}". Expected: list | get <key> | set <key> <value>.`,
      );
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

    if (command === "install") {
      const targetArg = String(flags["--target"] ?? "agents");
      const destArg = typeof flags["--dest"] === "string" ? flags["--dest"] : undefined;
      if (
        !destArg &&
        targetArg !== "agents" &&
        targetArg !== "claude" &&
        targetArg !== "codex" &&
        targetArg !== "pi"
      ) {
        throw new Error(
          `Invalid --target "${targetArg}". Expected: agents | claude | codex | pi (or pass --dest <dir>).`,
        );
      }

      const result = installSkill({
        target: targetArg as SkillTarget,
        dest: destArg,
      });

      if (flags["--json"]) {
        return {
          exitCode: 0,
          stdout: `${JSON.stringify({ ok: true, ...result }, null, 2)}\n`,
          stderr: "",
        };
      }

      const lines = [
        `Installed skill (${result.target}): ${result.destDir}`,
        `Source: ${result.sourceDir}`,
        result.overwritten ? "Note: Replaced existing installation." : "Status: Fresh install.",
      ];
      return { exitCode: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
    }

    if (command === "serve") {
      const portRaw = typeof flags["--port"] === "string" ? Number(flags["--port"]) : 3847;
      if (!Number.isInteger(portRaw) || portRaw < 0 || portRaw > 65535) {
        throw new Error(`Invalid --port "${flags["--port"]}". Expected integer 0-65535.`);
      }
      const session =
        typeof flags["--session"] === "string" && flags["--session"].trim()
          ? flags["--session"].trim()
          : "default";

      const running = await startSidecarServer({ host: "127.0.0.1", port: portRaw });
      const targetUrl = `${running.url}/?session=${encodeURIComponent(session)}`;
      const noOpen = Boolean(flags["--no-open"]);

      process.stdout.write(`AMIUI Browser Sidecar running at ${targetUrl}\n`);
      process.stdout.write(`Session: ${session} (Ctrl+C to stop)\n`);

      if (!noOpen) {
        openInBrowser(targetUrl);
      }

      await new Promise<void>((resolvePromise) => {
        const shutdown = async () => {
          await running.close();
          resolvePromise();
        };
        process.once("SIGINT", shutdown);
        process.once("SIGTERM", shutdown);
      });

      return { exitCode: 0, stdout: "", stderr: "" };
    }

    if (command === "history") {
      const store = new SidecarStore();
      const sessionFilter =
        typeof flags["--session"] === "string" && flags["--session"].trim()
          ? flags["--session"].trim()
          : undefined;

      if (flags["--clear"]) {
        const removed = store.clear(sessionFilter);
        if (flags["--json"]) {
          return {
            exitCode: 0,
            stdout: `${JSON.stringify({ ok: true, removed, session: sessionFilter ?? null }, null, 2)}\n`,
            stderr: "",
          };
        }
        return {
          exitCode: 0,
          stdout: `Cleared ${removed} history entr${removed === 1 ? "y" : "ies"}${sessionFilter ? ` in session "${sessionFilter}"` : ""}.\n`,
          stderr: "",
        };
      }

      const limitRaw = typeof flags["--limit"] === "string" ? Number(flags["--limit"]) : 20;
      const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 20;
      const entries = store.list({ session: sessionFilter, limit }).map((e) => ({
        id: e.id,
        session: e.session,
        title: e.title,
        theme: e.theme,
        mode: e.mode,
        createdAt: e.createdAt,
      }));
      const sessions = store.listSessions();

      if (flags["--json"]) {
        return {
          exitCode: 0,
          stdout: `${JSON.stringify({ ok: true, sessions, entries }, null, 2)}\n`,
          stderr: "",
        };
      }

      if (entries.length === 0) {
        return {
          exitCode: 0,
          stdout: `No Sidecar history entries found${sessionFilter ? ` for session "${sessionFilter}"` : ""}.\n`,
          stderr: "",
        };
      }

      const lines = [
        `Sidecar history (${entries.length} shown):`,
        ...entries.map(
          (e) =>
            `  ${e.createdAt}  [${e.session}]  ${e.title}${e.mode === "fallback" ? " (fallback)" : ""}  (${e.id.slice(0, 8)})`,
        ),
      ];
      return { exitCode: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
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
      const allowFallback = Boolean(flags["--fallback"]);

      if (!validation.valid && !allowFallback) {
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

      const sessionArg =
        typeof flags["--session"] === "string" && flags["--session"].trim()
          ? flags["--session"].trim()
          : undefined;
      const explicitSidecarUrl =
        typeof flags["--sidecar"] === "string" && flags["--sidecar"].trim()
          ? flags["--sidecar"].trim()
          : undefined;
      const disableSidecar = Boolean(flags["--no-sidecar"]);
      const ensureSidecar = Boolean(flags["--ensure-sidecar"]);
      const noOpen = Boolean(flags["--no-open"]);

      // If a Sidecar is running (or explicitly targeted / --ensure-sidecar requested) and user did not request a specific --out file,
      // push the update live over HTTP/SSE without opening a new browser tab (except when launching a brand-new background Sidecar).
      if (!disableSidecar && (explicitSidecarUrl || ensureSidecar || !outFlag)) {
        let pushed = await tryPushToSidecar({
          code,
          title,
          theme: themeArg,
          session: sessionArg,
          fallback: allowFallback,
          serverUrl: explicitSidecarUrl,
        });

        let sidecarStarted = false;
        let sidecarPid: number | undefined;

        if (!pushed && ensureSidecar && !explicitSidecarUrl && process.argv[1]) {
          const started = await ensureBackgroundSidecar({
            cliScriptPath: process.argv[1],
          });
          sidecarStarted = started.started;
          sidecarPid = started.pid;
          pushed = await tryPushToSidecar({
            code,
            title,
            theme: themeArg,
            session: sessionArg,
            fallback: allowFallback,
            serverUrl: started.url,
          });
        }

        if (pushed) {
          const openResult =
            sidecarStarted && !noOpen
              ? openInBrowser(pushed.url)
              : { opened: false, url: pushed.url };
          const payload = {
            ok: true,
            mode: pushed.entry.mode,
            delivery: "sidecar",
            sidecarStarted,
            sidecarPid,
            entryId: pushed.entry.id,
            session: pushed.entry.session,
            url: pushed.url,
            title: pushed.entry.title,
            theme: themeArg,
            opened: openResult.opened,
            warnings: pushed.warnings,
          };
          if (flags["--json"]) {
            return {
              exitCode: 0,
              stdout: `${JSON.stringify(payload, null, 2)}\n`,
              stderr: "",
            };
          }
          const lines: string[] = [];
          if (sidecarStarted) {
            lines.push(
              `Started background Browser Sidecar${sidecarPid ? ` (PID ${sidecarPid})` : ""} so future Intelligent UI answers in this session reuse the same browser tab.`,
            );
          }
          lines.push(`Updated Sidecar [${pushed.entry.session}]: ${pushed.entry.title}`);
          lines.push(`URL: ${pushed.url}`);
          for (const w of pushed.warnings) {
            lines.push(`WARN [${w.code}]: ${w.message}`);
          }
          return { exitCode: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
        }
      }

      const outPath = outFlag
        ? resolve(outFlag)
        : join(getDefaultPagesDir(), slugifyFilename(title));

      const isFallback = !validation.valid && allowFallback;
      const validationErrors = validation.errors.map(
        (e) => `[${e.code}]${e.statementId ? ` (${e.statementId})` : ""}: ${e.message}`,
      );

      const userConfig = loadConfig();
      const showColophon = flags["--no-colophon"] ? false : userConfig.colophon;

      const html = buildStandaloneHtml({
        code,
        title,
        theme: themeArg,
        mode: isFallback ? "fallback" : "openui",
        validationErrors,
        colophon: showColophon,
        version: VERSION,
        fallbackMarkdown: isFallback
          ? `### Fallback Content\n\nThe OpenUI Lang source failed validation, so AMIUI rendered this safe fallback view instead of a blank page.\n\n\`\`\`text\n${code}\n\`\`\``
          : undefined,
      });

      writeFileAtomic(outPath, html);

      const openResult = noOpen
        ? { opened: false, url: toFileUrl(outPath), reason: "Skipped via --no-open" }
        : openInBrowser(outPath);

      const outputPayload = {
        ok: true,
        mode: isFallback ? "fallback" : "openui",
        path: outPath,
        url: openResult.url,
        title,
        theme: themeArg,
        opened: openResult.opened,
        openReason: openResult.reason,
        warnings: validation.warnings,
        validationErrors: isFallback ? validationErrors : [],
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
