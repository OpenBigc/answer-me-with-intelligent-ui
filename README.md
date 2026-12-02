# Answer Me With Intelligent UI (AMIUI)

**Make every agent answer with Intelligent UI.**

[中文文档](./README.zh-CN.md)

**Answer Me With Intelligent UI** is a cross-agent **Agent Skill + local CLI (`amiui`)** that lets any coding agent (Claude Code, Codex, OpenCode, Cursor, Gemini CLI, Pi, etc.) answer complex questions with **interactive, offline-ready Intelligent UI**—calculators, interactive charts, math + Markdown explanations, comparison matrices, and reactive SVG diagrams—without hand-writing boilerplate HTML/CSS/JS or making a second LLM call.

---

## Why AMIUI?

| Approach | Token Cost | Visual Quality | Interactivity | Works Offline | Extra LLM Call |
| --- | --- | --- | --- | --- | --- |
| Plain Markdown in TUI | Lowest | Text-only | None | Yes | No |
| Hand-written HTML/JS | High & fragile | Inconsistent | Custom | Often CDN-dependent | No |
| **AMIUI (OpenUI Lang + Offline Renderer)** | **Compact DSL** | **Unified design system** | **Reactive sliders, tabs, charts, SVG, forms** | **100% offline, zero CDN** | **No** |

### Three-Tier Rendering Strategy

- **L0 — Plain Markdown**: Simple factual questions, quick shell commands, or code diffs stay directly in your terminal.
- **L1 — Intelligent UI (Default for rich explanations)**: The agent writes compact **OpenUI Lang** targeting 52 built-in components (`@openuidev/intelligent-ui-library`)—layouts, KaTeX math, Markdown, charts, tables, sliders, segmented controls, reactive SVGs, and forms—and `amiui render` compiles it into a single self-contained offline HTML page.
- **L2 — Sandboxed Custom View (`HtmlView`)**: Only when L1 components + reactive `Svg` cannot express a bespoke canvas/physics simulation.

---

## Quick Start

### 1. Build from Source

Requires **Node.js >= 20** and **pnpm**.

```bash
git clone https://github.com/OpenBigc/answer-me-with-intelligent-ui.git
cd answer-me-with-intelligent-ui
pnpm install
pnpm run build
```

### 2. Run the Doctor Check

```bash
node dist/cli/amiui.mjs doctor
```

### 3. Render an Example

```bash
# Render the LLM 9B / 300K KV Cache interactive calculator and open in your browser
node dist/cli/amiui.mjs render examples/calculators/llm-kv-cache.openui

# Render without opening a browser tab
node dist/cli/amiui.mjs render examples/algorithms/rope-rotation.openui --no-open --out ./rope.html

# Validate OpenUI Lang from stdin
cat examples/comparisons/rlhf-algorithms.openui | node dist/cli/amiui.mjs validate
```

---

## Install as an Agent Skill

`skills/answer-me-with-intelligent-ui/` follows the [Agent Skills](https://agentskills.io) specification with Progressive Disclosure (`SKILL.md`, `references/`, and a self-contained zero-install `scripts/amiui.mjs`).

Copy or symlink `skills/answer-me-with-intelligent-ui` into your agent's skills directory (for example `~/.agents/skills/answer-me-with-intelligent-ui` or `.claude/skills/answer-me-with-intelligent-ui`).

Once installed, the agent will automatically decide when a question benefits from Intelligent UI (or render on demand whenever you ask for an interactive UI/calculator/diagram), validate its OpenUI Lang, render an offline HTML page, and give you a concise summary in the terminal.

---

## CLI Reference (`amiui`)

```text
amiui render [file] [options]      Validate & render OpenUI Lang to standalone offline HTML
amiui validate [file] [--json]     Validate OpenUI Lang syntax, references, and components
amiui components [--json]          List all 52 available Intelligent UI components
amiui prompt                       Print the OpenUI Lang system prompt & component signatures
amiui doctor                       Check Node.js, component library, offline bundle, and browser opener
```

Render options:
- `--out, -o <path>`: Output HTML file path (default: `~/.amiui/pages/<timestamp>-<slug>.html`)
- `--title, -t <text>`: Page title (auto-inferred from the first `Title(...)` if omitted)
- `--theme <mode>`: `auto` (default) | `light` | `dark`
- `--no-open`: Skip launching the system browser
- `--json`: Emit structured JSON (`{ path, url, title, warnings, opened }`)

---

## Bundled Examples

- [`examples/calculators/llm-kv-cache.openui`](./examples/calculators/llm-kv-cache.openui) — Interactive LLM 9B / 300K KV Cache & VRAM calculator (BF16 / FP8 / INT4, GQA heads, GPU count, live bar chart, follow-up prompt button)
- [`examples/comparisons/rlhf-algorithms.openui`](./examples/comparisons/rlhf-algorithms.openui) — PPO vs GRPO vs DAPO vs GSPO comparison matrix with dimension switcher and follow-up form
- [`examples/charts/bias-variance-tradeoff.openui`](./examples/charts/bias-variance-tradeoff.openui) — Interactive Bias–Variance Tradeoff curves with complexity & noise sliders
- [`examples/algorithms/transformer-architecture.openui`](./examples/algorithms/transformer-architecture.openui) — Decoder-only Transformer SVG architecture diagram with interactive stage breakdown & KaTeX attention formula
- [`examples/algorithms/rope-rotation.openui`](./examples/algorithms/rope-rotation.openui) — Interactive RoPE 2D vector rotation diagram driven by Token Position & Frequency sliders

---

## Security & Offline Guarantee

- **100% Offline**: All React runtime, `@openuidev/intelligent-ui-library`, Recharts, Lucide icons, and KaTeX fonts/CSS are bundled inline—zero external `<script>` or `<link>` CDN tags.
- **Strict CSP**: Every generated HTML page uses a per-render cryptographic nonce (`script-src 'nonce-...'`) and safe JSON escaping (`\u003c`).
- **No Telemetry / No Shell Execution**: Generated pages never read local files, execute shell commands, or send analytics.
- **Interactive Follow-Up**: Clicking `@ToAssistant(...)` actions in the rendered page surfaces a copyable follow-up prompt bar so you can continue the conversation in any agent harness.

---

## Development & Testing

```bash
pnpm run typecheck   # TypeScript check
pnpm run build       # Build offline renderer + standalone CLI + Skill script
pnpm run test        # Vitest unit tests (parser, KV cache math, CLI & CSP)
pnpm run test:e2e    # Playwright offline E2E tests (all external network blocked)
```

---

## Credits & License

Built on top of:
- [OpenUI](https://github.com/thesysdev/openui) (`@openuidev/lang-core`, `@openuidev/react-lang`, `@openuidev/intelligent-ui-library`) — MIT
- Inspired by [answer-me-with-html](https://github.com/QingYunA/answer-me-with-html) — MIT
- Follows the [Agent Skills](https://github.com/agentskills/agentskills) specification — Apache-2.0

See [`docs/upstream-analysis.md`](./docs/upstream-analysis.md) for the full upstream architecture and license audit.

Licensed under the [MIT License](./LICENSE).
