#!/usr/bin/env node
// 3-way A/B/C benchmark adapted from QingYunA/answer-me-with-html/bench/run.mjs:
// Same model, same 3 topics (tcp, cache, git), clean isolated temp dirs.
// Compares:
//   1. plain  — model writes a single self-contained HTML page by hand
//   2. amh    — model uses the answer-me-with-html skill
//   3. amiui  — model uses the answer-me-with-intelligent-ui (AMIUI) skill
//
// Usage:
//   node bench/run.mjs [outputDir] [reps]
// Env:
//   BENCH_MODEL     model id for `pi --model` (default: $PI_MODEL or local/gemini-4-neon)
//   BENCH_THINKING  thinking level for `pi --thinking` (default: medium)
//   BENCH_TOPICS    comma-separated subset of tcp,cache,git (default: all)
//   BENCH_MODES     comma-separated subset of plain,amh,amiui (default: all)
//   BENCH_PARALLEL  "1" to run the 3 modes of each topic in parallel (default: 1)

import { spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT = resolve(process.argv[2] || join(ROOT, "bench/results"));
const REPS = Number(process.argv[3] || 1);
const MODEL = process.env.BENCH_MODEL || process.env.PI_MODEL || "local/gemini-4-neon";
const THINKING = process.env.BENCH_THINKING || "medium";
const ONLY_TOPICS = process.env.BENCH_TOPICS?.split(",").filter(Boolean);
const ONLY_MODES = process.env.BENCH_MODES?.split(",").filter(Boolean);
const PARALLEL = process.env.BENCH_PARALLEL !== "0";

const PI_ENTRY =
  process.env.BENCH_PI_ENTRY ||
  (process.platform === "win32" && process.env.APPDATA
    ? join(
        process.env.APPDATA,
        "npm",
        "node_modules",
        "@earendil-works",
        "pi-coding-agent",
        "dist",
        "bundle",
        "cli.js",
      )
    : "");
const AMH_SKILL_DIR = resolve(ROOT, ".upstream/answer-me-with-html/skills/answer-me-with-html");
const AMIUI_SKILL_DIR = resolve(ROOT, "skills/answer-me-with-intelligent-ui");

const ALL_TOPICS = [
  { id: "tcp", text: "the TCP three-way handshake and four-way teardown" },
  { id: "cache", text: "Redis vs Memcached for caching, and which one to choose" },
  { id: "git", text: "git merge vs git rebase, and how each one changes history" },
];

const ALL_MODES = {
  plain: {
    tools: "write",
    prompt: (t) =>
      `Explain ${t} as a single self-contained HTML page: inline CSS, SVG diagrams where useful, no external resources. Save it to ./out.html with the write tool. Do not use any skills. Then reply with one short sentence.`,
  },
  amh: {
    tools: "read,bash,write",
    prompt: (t) =>
      `Explain ${t}. First read ${AMH_SKILL_DIR}/SKILL.md, then use the answer-me-with-html skill to render the page to ./out.html with \`-o ./out.html --no-open\`. Do NOT read other project files. Then reply with one short sentence.`,
  },
  amiui: {
    tools: "read,bash,write",
    prompt: (t) =>
      `Explain ${t}. First read ${AMIUI_SKILL_DIR}/SKILL.md (and references/components.md if needed), then use the answer-me-with-intelligent-ui skill (\`node ${AMIUI_SKILL_DIR}/scripts/amiui.mjs render --no-open --no-sidecar -o ./out.html\`) to render an interactive OpenUI page to ./out.html. Do NOT read other project files. Then reply with one short sentence.`,
  },
};

const TOPICS = ONLY_TOPICS
  ? ALL_TOPICS.filter((t) => ONLY_TOPICS.includes(t.id))
  : ALL_TOPICS;
const MODES = ONLY_MODES
  ? Object.fromEntries(Object.entries(ALL_MODES).filter(([k]) => ONLY_MODES.includes(k)))
  : ALL_MODES;

mkdirSync(OUT, { recursive: true });

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2
    ? s[(s.length - 1) / 2]
    : Math.round(((s[s.length / 2 - 1] + s[s.length / 2]) / 2) * 10) / 10;
};

function parsePiJsonLines(stdout) {
  let outputTokens = 0;
  let inputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let turns = 0;
  let errorText = "";

  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (obj.type === "message_end" && obj.message?.role === "assistant") {
      turns += 1;
      const u = obj.message.usage || {};
      outputTokens += u.output || 0;
      inputTokens += u.input || 0;
      cacheReadTokens += u.cacheRead || 0;
      cacheWriteTokens += u.cacheWrite || 0;
      if (obj.message.stopReason === "error") {
        errorText = obj.message.errorMessage || "assistant error";
      }
    }
  }
  return { outputTokens, inputTokens, cacheReadTokens, cacheWriteTokens, turns, errorText };
}

function runOnce(topic, mode, cfg, rep) {
  return new Promise((resolveRun) => {
    const work = mkdtempSync(join(tmpdir(), `amiui-bench-${topic.id}-${mode}-`));
    const amHome = join(work, ".am");
    mkdirSync(amHome, { recursive: true });
    writeFileSync(join(amHome, "config.json"), JSON.stringify({ open: false }));

    const started = Date.now();
    const args = [
      "-p",
      "--mode",
      "json",
      "--no-session",
      "--no-skills",
      "--no-extensions",
      "--no-prompt-templates",
      "--model",
      MODEL,
      "--thinking",
      THINKING,
      "--tools",
      cfg.tools,
      cfg.prompt(topic.text),
    ];

    const useNodeEntry = PI_ENTRY && existsSync(PI_ENTRY);
    const child = spawn(
      useNodeEntry ? process.execPath : "pi",
      useNodeEntry ? [PI_ENTRY, ...args] : args,
      {
        cwd: work,
        shell: false,
        env: { ...process.env, AM_HOME: amHome, AM_NO_OPEN: "1" },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    child.on("close", (code) => {
      const wallMs = Date.now() - started;
      const stats = parsePiJsonLines(stdout);
      const outHtml = join(work, "out.html");
      const ok = code === 0 && existsSync(outHtml) && !stats.errorText;
      if (ok) {
        copyFileSync(outHtml, join(OUT, `${topic.id}-${mode}-${rep}.html`));
      }
      resolveRun({
        topic: topic.id,
        mode,
        rep,
        ok,
        exitCode: code,
        outputTokens: stats.outputTokens,
        inputTokens: stats.inputTokens,
        cacheReadTokens: stats.cacheReadTokens,
        cacheWriteTokens: stats.cacheWriteTokens,
        turns: stats.turns,
        seconds: Math.round(wallMs / 100) / 10,
        htmlBytes: ok ? statSync(outHtml).size : 0,
        ...(ok ? {} : { error: stats.errorText || stderr.slice(0, 300) }),
      });
    });
  });
}

function summarize(rows) {
  const ok = rows.filter((r) => r.ok);
  const by = {};
  for (const r of ok) (by[`${r.topic}/${r.mode}`] ??= []).push(r);
  const perTopic = Object.fromEntries(
    Object.entries(by).map(([k, rs]) => [
      k,
      {
        runs: rs.length,
        outputTokens: median(rs.map((r) => r.outputTokens)),
        seconds: median(rs.map((r) => r.seconds)),
        turns: median(rs.map((r) => r.turns)),
        htmlBytes: median(rs.map((r) => r.htmlBytes)),
      },
    ]),
  );
  const overall = {};
  for (const mode of Object.keys(MODES)) {
    const vals = Object.entries(perTopic)
      .filter(([k]) => k.endsWith(`/${mode}`))
      .map(([, v]) => v);
    overall[mode] = Object.fromEntries(
      ["outputTokens", "seconds", "turns", "htmlBytes"].map((m) => [
        m,
        Math.round((vals.reduce((n, v) => n + v[m], 0) / (vals.length || 1)) * 10) / 10,
      ]),
    );
  }
  return { perTopic, overall };
}

const rows = [];
for (let rep = 1; rep <= REPS; rep++) {
  for (const topic of TOPICS) {
    const modeEntries = Object.entries(MODES);
    const batch = PARALLEL
      ? await Promise.all(modeEntries.map(([mode, cfg]) => runOnce(topic, mode, cfg, rep)))
      : [];
    if (!PARALLEL) {
      for (const [mode, cfg] of modeEntries) {
        batch.push(await runOnce(topic, mode, cfg, rep));
      }
    }
    for (const row of batch) {
      rows.push(row);
      process.stdout.write(`${JSON.stringify(row)}\n`);
    }
    writeFileSync(
      join(OUT, "results.json"),
      `${JSON.stringify(
        {
          model: MODEL,
          thinking: THINKING,
          date: new Date().toISOString(),
          reps: REPS,
          rows,
          summary: summarize(rows),
        },
        null,
        2,
      )}\n`,
    );
  }
}

console.log("\n=== SUMMARY ===");
console.log(JSON.stringify(summarize(rows), null, 2));
