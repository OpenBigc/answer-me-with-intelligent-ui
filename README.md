# Answer Me With Intelligent UI (AMIUI)

**Make every agent answer with Intelligent UI.**

[中文文档](./README.zh-CN.md)

**Answer Me With Intelligent UI** is a cross-agent **Agent Skill + local CLI (`amiui`)** that lets any coding agent (Claude Code, Codex, OpenCode, Cursor, Gemini CLI, Pi, etc.) answer complex questions with **interactive Intelligent UI**—calculators, interactive charts, math + Markdown explanations, comparison matrices, and reactive SVG diagrams—without hand-writing boilerplate HTML/CSS/JS or making a second LLM call.

---

## Screenshots

| Interactive Calculator (Light) | Interactive Calculator (Dark) |
| --- | --- |
| ![LLM KV Cache Calculator Light](./docs/assets/kv-cache-light.png) | ![LLM KV Cache Calculator Dark](./docs/assets/kv-cache-dark.png) |

| Reactive SVG Visualization (RoPE) | Multi-Dimension Comparison Matrix |
| --- | --- |
| ![RoPE 2D Rotation](./docs/assets/rope-rotation.png) | ![RLHF Comparison](./docs/assets/rlhf-comparison.png) |

| L2 Sandboxed Simulation (Thin Lens Ray Optics) |
| --- |
| ![Thin Lens Ray Optics](./docs/assets/thin-lens-optics.png) |

---

## Why AMIUI?

Benchmarked across **3 fresh, isolated sub-agents** (identical model, zero prior history) on two different tasks:

### Case 1: Interactive Calculator — *LLM API vs Self-Hosted GPU Monthly Cost*

> *"Build a compact, single-screen **LLM API vs Self-Hosted GPU Monthly Cost Calculator** with live controls for daily requests (1K–100K), avg input/output tokens, API pricing tier (GPT-4o / Claude Sonnet / DeepSeek), and self-hosted GPU option (1xL40S / 1xA100 / 2xH100), showing monthly API cost, GPU cost, break-even daily requests, and a bar chart comparison."*

| Approach | Output Tokens | Elapsed Time | Interactive? |
| --- | --- | --- | --- |
| **1. Model writes raw HTML/JS** | 13,288 | 108.1s | Yes |
| **2. `answer-me-with-html`** | 6,812 | 109.8s | **No** (static tables & charts) |
| **3. `answer-me-with-intelligent-ui` (AMIUI)** | **5,212** (**2.5× fewer** than raw HTML) | **69.5s** (**1.6× faster**) | **Yes** |

| 1. Raw HTML (`13,288` tokens · `108.1s`) | 2. `answer-me-with-html` (`6,812` tokens · `109.8s`) | 3. **AMIUI** (`5,212` tokens · `69.5s`) |
| --- | --- | --- |
| ![Raw HTML Cost Calculator](./docs/assets/compare/cost-raw.png) | ![answer-me-with-html Cost Calculator](./docs/assets/compare/cost-amh.png) | ![AMIUI Cost Calculator](./docs/assets/compare/cost-amiui.png) |

### Case 2: Interactive Step-by-Step Diagram — *HTTP Request Lifecycle*

> *"Build a compact, single-screen **HTTP Request Lifecycle (DNS → TCP → TLS 1.3 → HTTP → Render)** step-by-step interactive diagram with 5 clickable stages, Prev/Next buttons, a dynamic SVG packet-flow diagram highlighting each stage, and key headers/latency notes."*

| Approach | Output Tokens | Elapsed Time | Interactive? |
| --- | --- | --- | --- |
| **1. Model writes raw HTML/JS** | 16,316 | 163.9s | Yes |
| **2. `answer-me-with-html`** | 3,478 | 62.7s | Partial (static Mermaid walkthrough; horizontal diagram clips) |
| **3. `answer-me-with-intelligent-ui` (AMIUI)** | **14,128** | **156.4s** | **Yes** (per-step dynamic SVG + interactive step bar) |

| 1. Raw HTML (`16,316` tokens · `163.9s`) | 2. `answer-me-with-html` (`3,478` tokens · `62.7s`) | 3. **AMIUI** (`14,128` tokens · `156.4s`) |
| --- | --- | --- |
| ![Raw HTML HTTP Lifecycle](./docs/assets/compare/http-raw.png) | ![answer-me-with-html HTTP Lifecycle](./docs/assets/compare/http-amh.png) | ![AMIUI HTTP Lifecycle](./docs/assets/compare/http-amiui.png) |

### Three-Tier Rendering Strategy

- **L0 — Plain Markdown**: Simple factual questions, quick shell commands, or code diffs stay directly in your terminal.
- **L1 — Intelligent UI (Default for rich explanations)**: The agent writes compact **OpenUI Lang** targeting 52 built-in components (`@openuidev/intelligent-ui-library`)—layouts, KaTeX math, Markdown, charts, tables, sliders, segmented controls, reactive SVGs, and forms—and `amiui render` compiles it into a single self-contained offline HTML page.
- **L2 — Sandboxed Custom View (`HtmlView`)**: Only when L1 components + reactive `Svg` cannot express a bespoke canvas/physics simulation.

---

## Quick Start (Install as an Agent Skill)

`skills/answer-me-with-intelligent-ui/` follows the [Agent Skills](https://agentskills.io) specification (`SKILL.md`, `references/`, and a self-contained zero-install `scripts/amiui.mjs`). Requires **Node.js >= 20**.

### Option 1: Let Your AI Agent Install It (Recommended)

Send this prompt to Claude Code, Codex, Cursor, OpenCode, Gemini CLI, or Pi:

> Follow `https://raw.githubusercontent.com/OpenBigc/answer-me-with-intelligent-ui/main/INSTALL.md` to install Answer Me With Intelligent UI for me.

Or run the `skills` CLI directly (no clone or build needed):

```bash
npx -y skills add OpenBigc/answer-me-with-intelligent-ui -g -y
```

### Option 2: Install Manually via Bundled CLI

```bash
git clone --depth 1 https://github.com/OpenBigc/answer-me-with-intelligent-ui.git
cd answer-me-with-intelligent-ui

# Default (~/.agents/skills/answer-me-with-intelligent-ui)
node skills/answer-me-with-intelligent-ui/scripts/amiui.mjs install

# Or choose a specific target: agents | claude | codex | pi, or --dest <dir>
node skills/answer-me-with-intelligent-ui/scripts/amiui.mjs install --target claude
```

Once installed, the agent automatically decides when a question benefits from Intelligent UI (or renders on demand), validates its OpenUI Lang, opens an offline HTML page on the first render (and auto-starts the local Browser Sidecar on subsequent renders in the same session), and gives you a concise summary in the terminal.

---

## Local Development & Trying Examples

If you want to build from source or try the bundled examples directly (requires **Node.js >= 20** and **pnpm**):

```bash
pnpm install
pnpm run build

# Verify environment, component library, and offline renderer
node dist/cli/amiui.mjs doctor

# Render the LLM 9B / 300K KV Cache interactive calculator and open in your browser
node dist/cli/amiui.mjs render examples/calculators/llm-kv-cache.openui

# Render without opening a browser tab
node dist/cli/amiui.mjs render examples/algorithms/rope-rotation.openui --no-open --out ./rope.html

# Validate OpenUI Lang from stdin
cat examples/comparisons/rlhf-algorithms.openui | node dist/cli/amiui.mjs validate
```

---

## Browser Sidecar (Live Reload + History + Sessions)

By default, the Agent Skill uses a standalone offline HTML file for the **1st** Intelligent UI answer in a conversation. Starting from the **2nd** Intelligent UI answer in the same conversation, it passes `--ensure-sidecar` to automatically launch a localhost-only background Browser Sidecar (and notifies you), so subsequent answers update the **same** browser tab live over SSE instead of opening new tabs.

You can also start or manage the Sidecar manually:

```bash
# Terminal 1: start the persistent Sidecar (opens http://127.0.0.1:3847/?session=default)
node dist/cli/amiui.mjs serve

# Terminal 2: any subsequent `amiui render` auto-detects the running Sidecar
# and updates the existing browser tab live over SSE
node dist/cli/amiui.mjs render examples/calculators/llm-kv-cache.openui
node dist/cli/amiui.mjs render examples/algorithms/rope-rotation.openui

# Isolate multiple agents with --session
node dist/cli/amiui.mjs render examples/comparisons/rlhf-algorithms.openui --session work

# Inspect or clear local Sidecar history
node dist/cli/amiui.mjs history
node dist/cli/amiui.mjs history --session work --clear
```

The Sidecar UI includes a **History** sidebar (per-session timeline), **Session** switcher, live connection badge (`● LIVE`), and **Export HTML** to download any historical view as a 100% offline standalone HTML file.

---

## CLI Reference (`amiui`)

```text
amiui render [file] [options]      Validate & render OpenUI Lang to standalone offline HTML (or live-push to Sidecar)
amiui serve [options]              Start the local Browser Sidecar server (SSE live reload + history + sessions)
amiui history [options]            List or clear local Sidecar history entries
amiui validate [file] [--json]     Validate OpenUI Lang syntax, references, and components
amiui components [--json]          List all 52 available Intelligent UI components
amiui prompt                       Print the OpenUI Lang system prompt & component signatures
amiui install [options]            Install the Agent Skill into ~/.agents, ~/.claude, ~/.codex, or ~/.pi
amiui config [list|get|set]        View or update user settings (e.g. `amiui config set colophon off`, enabled by default)
amiui doctor                       Check Node.js, component library, offline bundle, and browser opener
```

Render options:
- `--out, -o <path>`: Output HTML file path (default: `~/.amiui/pages/<timestamp>-<slug>.html`)
- `--title, -t <text>`: Page title (auto-inferred from the main `Title(...)` if omitted)
- `--theme <mode>`: `auto` (default) | `light` | `dark`
- `--session <name>`: Target Sidecar session (default: `default`)
- `--sidecar <url>`: Push explicitly to a Sidecar URL
- `--ensure-sidecar`: Auto-start a local background Sidecar if none is running, then push to it
- `--no-sidecar`: Always write standalone HTML even if a Sidecar is running
- `--fallback`: On invalid DSL, render a safe Markdown fallback page with error details instead of failing
- `--no-open`: Skip launching the system browser
- `--json`: Emit structured JSON

---

## Bundled Examples

- [`examples/calculators/llm-kv-cache.openui`](./examples/calculators/llm-kv-cache.openui) — Interactive LLM 9B / 300K KV Cache & VRAM calculator (BF16 / FP8 / INT4, GQA heads, GPU count, live bar chart)
- [`examples/comparisons/rlhf-algorithms.openui`](./examples/comparisons/rlhf-algorithms.openui) — PPO vs GRPO vs DAPO vs GSPO comparison matrix with dimension switcher and interactive spotlight
- [`examples/charts/bias-variance-tradeoff.openui`](./examples/charts/bias-variance-tradeoff.openui) — Interactive Bias–Variance Tradeoff curves with complexity & noise sliders
- [`examples/algorithms/transformer-architecture.openui`](./examples/algorithms/transformer-architecture.openui) — Decoder-only Transformer SVG architecture diagram with interactive stage breakdown & KaTeX attention formula
- [`examples/algorithms/rope-rotation.openui`](./examples/algorithms/rope-rotation.openui) — Interactive RoPE 2D vector rotation diagram driven by Token Position & Frequency sliders
- [`examples/algorithms/attention-zh.openui`](./examples/algorithms/attention-zh.openui) — Chinese + KaTeX math + Python code + interactive complexity calculator
- [`examples/simulations/thin-lens-optics.openui`](./examples/simulations/thin-lens-optics.openui) — **L2 `HtmlView`** interactive Thin Lens ray-tracing physics simulation (HTML5 Canvas with pointer dragging)

---

## Development & Testing

```bash
pnpm run typecheck   # TypeScript check
pnpm run build       # Build renderer + standalone CLI + Skill script
pnpm run test        # Vitest unit tests
pnpm run test:e2e    # Playwright end-to-end tests
```

---

## Credits & License

Built on top of:
- [OpenUI](https://github.com/thesysdev/openui) (`@openuidev/lang-core`, `@openuidev/react-lang`, `@openuidev/intelligent-ui-library`) — MIT
- Inspired by [answer-me-with-html](https://github.com/QingYunA/answer-me-with-html) — MIT
- Follows the [Agent Skills](https://github.com/agentskills/agentskills) specification — Apache-2.0

See [`docs/upstream-analysis.md`](./docs/upstream-analysis.md) for the full upstream architecture and license audit.

Licensed under the [MIT License](./LICENSE).
