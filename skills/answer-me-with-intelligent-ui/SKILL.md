---
name: answer-me-with-intelligent-ui
description: Render rich, interactive Intelligent UI answers in the browser using OpenUI Lang when charts, comparison tables, interactive calculators, architecture diagrams, math visualizations, or forms explain better than plain terminal text. Use when users ask for multi-dimensional comparisons, parameter calculators, interactive algorithm explanations, or visual architectures; do NOT trigger for trivial facts, greetings, or routine code editing tasks.
license: MIT
compatibility: Requires Node.js >= 20. Works offline with zero external CDN dependencies across macOS, Linux, and Windows.
metadata:
  author: OpenBigc
  version: "0.1.0"
---

# Answer Me With Intelligent UI (AMIUI)

Turn complex coding-agent answers into clean, interactive, ChatGPT-style **Intelligent UI** pages rendered offline in the user's browser via **OpenUI Lang** — while keeping a concise, self-contained summary in the terminal.

## 1. Decide First: L0 vs L1 vs L2

Never force a UI when plain Markdown is faster and clearer.

| Mode | When to choose | What to do |
| --- | --- | --- |
| **L0 — Plain Markdown** | Simple facts ("Is BERT decoder-only?"), quick definitions, short code snippets, git/test/refactor tasks, greetings. | Answer directly in the terminal. Do **not** run `amiui`. |
| **L1 — Structured Intelligent UI (Default)** | Multi-object comparisons (PPO vs GRPO vs DAPO), interactive calculators (LLM KV Cache / VRAM), charts (Bias-Variance tradeoff), architecture diagrams, reactive SVG math explanations (RoPE 2D rotation), interactive forms/choices. | Author OpenUI Lang using standard `@openuidev/intelligent-ui-library` components and render via `amiui`. |
| **L2 — Sandboxed Custom App** | Only when L1 components + reactive `Svg` genuinely cannot express the interaction (e.g. physics optics simulation, canvas/WebGL). | Embed a self-contained `HtmlView(html, height, title)` inside OpenUI Lang. Keep HTML/CSS/JS offline and minimal. |

For detailed routing heuristics and trigger modes (`Smart`, `Always-on`, `Manual`), read `references/ui-policy.md`.

## 2. Core Workflow

1. **Plan the answer**: Mix natural prose (`Markdown`, `Text`, `Math`) with purposeful interactive or visual components (`Table`, `Chart`, `Slider`, `Svg`, `SegmentedControl`). Every control must change something meaningful on the page or sit inside a `Form` with a submit `Button`.
2. **Consult component signatures only as needed** (Progressive Disclosure):
   - Quick reference: `references/components.md`
   - Full official OpenUI Lang prompt: run `node scripts/amiui.mjs prompt`
   - Component list: run `node scripts/amiui.mjs components`
   - Design & anti-pattern rules: `references/design-guidelines.md`
   - Working examples: `references/examples.md`
3. **Write valid OpenUI Lang**:
   - Every program defines `root = Col([...])`.
   - Arguments are **positional** (never `key: value`).
   - Mutable state uses `$var = defaultValue`; computed values use expressions and `@functions` (`@Round`, `@Pow`, `@Sqrt`, `@Sum`, `@Each`, etc.).
   - Never leave unreferenced variables (they are silently dropped).
4. **Validate and Render** using the bundled zero-install CLI (relative to this skill directory):
   - **1st Intelligent UI answer in this conversation**: Render as a standalone offline HTML file (no background server started on first use; if a Sidecar is already running, `amiui render` will auto-reuse it):
     ```bash
     node scripts/amiui.mjs render --title "Short Descriptive Title" <<'EOF'
     root = Col([
       Title("Short Descriptive Title", "xl"),
       ...
     ])
     EOF
     ```
   - **2nd and subsequent Intelligent UI answers in the same conversation**: Pass `--ensure-sidecar` (and optionally `--session <short-topic-or-id>`) so a local background Browser Sidecar is launched automatically on the 2nd render and all subsequent renders update the **same** browser tab live over SSE instead of opening a new tab every time:
     ```bash
     node scripts/amiui.mjs render --ensure-sidecar --session default --title "Short Descriptive Title" <<'EOF'
     root = Col([
       Title("Short Descriptive Title", "xl"),
       ...
     ])
     EOF
     ```
   - Or write to a temp `.openui` file and run `node scripts/amiui.mjs render path/to/answer.openui --title "..."` (add `--ensure-sidecar` from the 2nd render onward in the same conversation; use `--no-sidecar` only if the user explicitly asks for a separate standalone file).
   - If validation fails, read the structured error messages, fix the DSL, and re-run (up to 2 retries). Pass `--fallback` only when you intentionally want a safe Markdown error fallback page instead of a non-zero exit. **Never** present a broken or empty page — if rendering still fails, fall back to a complete Markdown answer in the terminal.
5. **Reply in the terminal with full core value**:
   - Summarize the key conclusion, numbers, or comparison directly in the terminal so the user still gets the answer even without opening the browser.
   - Include the rendered local file path / `file://` URL (or Sidecar `http://127.0.0.1:...` URL) returned by `amiui render`.
   - **Tell the user when the background Sidecar starts**: If `amiui render --ensure-sidecar` starts a new background Sidecar (output includes `Started background Browser Sidecar`), explicitly mention in your reply that you started a local background Browser Sidecar so future Intelligent UI answers in this conversation will update in the same browser tab (with history) instead of opening new tabs.

## 3. Hard Quality & Security Rules

- **Information completeness**: Terminal reply must stand on its own; the browser page enhances comprehension and interactivity.
- **No fake numbers**: Never fabricate benchmark or experimental metrics. Label illustrative curves or hypothetical scenarios explicitly.
- **No dead controls**: Every `Slider`, `Input`, `Select`, or `SegmentedControl` must visibly update the UI via `$state`. Do not emit `@ToAssistant(...)` submit buttons — keep interactions self-contained on the page.
- **Quote non-ASCII object keys**: OpenUI Lang's lexer only supports ASCII unquoted keys. In `Chart` / `Table` data objects, always quote non-ASCII keys (`{"方案": "API", "费用": 100}`) or use ASCII keys — never unquoted `{方案: "API"}`.
- **No `eval` or external CDN assumptions**: Rely on OpenUI Lang's native `$state` + `@functions` for client-side math and reactivity. Generated HTML must work 100% offline.
- **No delegation leak**: Only invoke this skill when responding directly to the user, not inside internal sub-agent planning steps.
- **User settings**: If the user asks to hide/show the `Generated by Answer Me With Intelligent UI · ★ Star on GitHub` line above the title, run `node scripts/amiui.mjs config set colophon off` (or `on`). It is enabled by default.

## 4. Reference Files (Read On Demand)

- `references/ui-policy.md` — Detailed L0/L1/L2 decision matrix and trigger modes (`Smart` / `Always-on` / `Manual`).
- `references/components.md` — OpenUI Lang syntax rules, component signatures, and `@functions`.
- `references/design-guidelines.md` — Intelligent UI visual design principles and anti-patterns.
- `references/interaction.md` — Client-side reactive state (`$var`), reactive `Svg`, and L2 sandboxed `HtmlView`.
- `references/examples.md` — Verified OpenUI Lang patterns (calculators, comparisons, charts, reactive diagrams).
