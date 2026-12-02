# Upstream Analysis & Technical Architecture Decisions

> Phase 0 research deliverable for **Answer Me With Intelligent UI (AMIUI)**.
> Research date: 2026-12-02

## 1. Inspected Upstream Repositories

All repositories were cloned locally (`.upstream/`, gitignored) and audited at the following commits:

| Repository | Commit Hash | License | Key Takeaway for AMIUI |
| --- | --- | --- | --- |
| [`QingYunA/answer-me-with-html`](https://github.com/QingYunA/answer-me-with-html) | `20a2bf75f6f8017431e72e7b307614116a09dea4` | MIT | Reference for browser-presenting Agent Skills: trigger/routing rules, Progressive Disclosure (`references/`), single-file `esbuild` CLI bundling (`scripts/am.mjs`), Windows-safe atomic file replacement (`renameOver` with `EPERM`/`EBUSY` retry), cross-platform browser launch, and local HTTP `serve` + SSE hot-reload (for Phase 3). |
| [`thesysdev/openui`](https://github.com/thesysdev/openui) | `2b0887f4e0295b7c57c8698778b1bc057711698d` | MIT | Core OpenUI Lang protocol and runtime: `@openuidev/lang-core@1.2.0` (`createParser`, `parse`, `validate`, `enrichErrors`, `generatePrompt`, `generateSystemPrompt`, `createStore`, `evaluateRoot`), `@openuidev/react-lang@1.2.0` (`Renderer`), `@openuidev/browser-bundle@0.2.4`. |
| [`thesysdev/open-intelligent-ui`](https://github.com/thesysdev/open-intelligent-ui) | `068982d3135664386641faab7f2c31feebb1969f` | MIT | Reference app built on `@openuidev/intelligent-ui-library@0.0.3`. Demonstrates `intelligentUiLibrary.extend(...)`, CSS token themes (`theme.css`, `components.css`), `prompt-options.ts`, and generated `system-prompt.txt` / `spec.json`. |
| [`thesysdev/skills`](https://github.com/thesysdev/skills) | `2d88de545454569849164ee87784e1eaddad7e77b` | MIT | Official OpenUI skill (`skills/openui/SKILL.md` + 16 reference docs covering `openui-lang.md`, `component-library.md`, `theming.md`). Useful syntax & prompt reference. |
| [`thesysdev/openwebui-plugin`](https://github.com/thesysdev/openwebui-plugin) | `670511f87eb0a79824f91f3e2eca5e23b16581e1` | MIT | Standalone HTML wrapper pattern (`_build_openui_html`): CSP nonce, light/dark theme detection (`data-theme` / `data-openui-theme`), error fallback panel, `window.__OpenUI` mount, and `onAction` callback formatting (`open_url` + prompt with `formState`). Note: defaults to jsDelivr CDN, which we replace with a local offline bundle. |
| [`CopilotKit/OpenIntelligentUI`](https://github.com/CopilotKit/OpenIntelligentUI) | `8391a94c1c3939c679e40ddd7bfc08a9ef690e70` | MIT | 3-tier routing model: plain text (L0) / declarative components (L1) / isolated iframe sandbox (`generateSandboxedUi`, L2) with validated host bridge for follow-up actions. |
| [`agentskills/agentskills`](https://github.com/agentskills/agentskills) | `83021e2be457a9b6679148719c1f6074f0ad975e` | Apache-2.0 | Official Agent Skills specification: `SKILL.md` frontmatter (`name` max 64 chars lowercase+hyphens matching dir name, `description` max 1024 chars, optional `license`, `compatibility`, `metadata`), `scripts/`, `references/`, `assets/` layout. |

## 2. Verified npm Packages & Versions

All selected runtime packages are MIT-licensed and verified against npm:

| Package | Version | License | Purpose in AMIUI |
| --- | --- | --- | --- |
| `@openuidev/intelligent-ui-library` | `0.0.3` | MIT | Primary L1/L2 component library (`library` export) with layout, Markdown/Text, KaTeX `Math`, `Code`, `Table`, `Chart`, inputs (`Slider`, `Select`, `SegmentedControl`, `RadioGroup`, `Checkbox`, `Input`, `Form`), reactive `Svg` primitives, sandboxed `HtmlView`, and 50+ built-in `@functions`. |
| `@openuidev/lang-core` | `1.2.0` | MIT | Node CLI parser, AST walker, validator, error enrichment, prompt generator, and reactive state evaluator. |
| `@openuidev/react-lang` | `1.2.0` | MIT | React `<Renderer>` for rendering OpenUI Lang programs with live client-side `$var` state and `onAction` callbacks. |
| `react` / `react-dom` | `^19.1.0` | MIT | Browser runtime for `<Renderer>`. |
| `zod` | `^4.0.0` (or `^3.25.0`) | MIT | Peer dependency required by `@openuidev/intelligent-ui-library` & `@openuidev/react-lang`. |

## 3. Critical Architectural Findings

### 3.1 Why We Build Our Own Offline Renderer Bundle (Instead of `@openuidev/browser-bundle`)
- `@openuidev/browser-bundle@0.2.4` bundles `@openuidev/react-ui` (`openuiChatLibrary`), **not** `@openuidev/intelligent-ui-library`.
- `openwebui-plugin` loads `@openuidev/browser-bundle` from `cdn.jsdelivr.net`, violating AMIUI's strict offline / zero-CDN requirement.
- **Decision**: Build a dedicated offline browser runtime bundle (`dist/renderer/amiui-renderer.js` + `dist/renderer/amiui-renderer.css`) using Vite / esbuild that packages `react`, `react-dom`, `@openuidev/react-lang`, `@openuidev/intelligent-ui-library`, and KaTeX CSS/fonts (or clean self-contained styling). `amiui render` inlines this bundle directly into the output HTML so every rendered page is 100% self-contained and works offline via `file://` or `http://127.0.0.1`.

### 3.2 Pure Client-Side Reactive State Without `eval`
- OpenUI Lang 1.0 natively supports mutable `$variables`, positional component arguments, arithmetic/comparison/logical/ternary expressions, and 50+ pure `@functions` (`@Round`, `@Pow`, `@Sqrt`, `@Clamp`, `@Sum`, `@Avg`, `@Min`, `@Max`, `@Each`, `@Filter`, `@Sort`, `@Format`, etc.) evaluated safely by `@openuidev/lang-core`'s AST evaluator — zero `eval()` or `new Function()`.
- This covers PRD's interactive calculators (e.g., LLM 9B 300K KV Cache calculator), Bias-Variance interactive charts, and reactive `Svg` diagrams (e.g., RoPE 2D vector rotation with sliders) with instant client-side updates and zero extra LLM calls.

### 3.3 L2 Sandboxed Freeform UI
- `@openuidev/intelligent-ui-library` already provides `HtmlView(html, height?, title?)` which renders HTML/CSS/JS inside a sandboxed `<iframe>`.
- In our CLI validator (`amiui validate`), we will also inspect `HtmlView` usage and enforce strict sandboxing policies in the host HTML shell (CSP headers, no access to local filesystem or shell).

### 3.4 Agent-Side Interaction (Phase 1)
- When a user clicks an action button (`@ToAssistant(...)`) or submits a `Form` inside the rendered page, `onAction` intercepts the structured action + `formState` and renders a clean floating **Follow-up Prompt Bar** with one-click **Copy Prompt** so the user can paste the structured follow-up directly back into their coding agent session.

## 4. PRD Component Capability Mapping

Mapping PRD Section 8 target capabilities to `@openuidev/intelligent-ui-library@0.0.3` (no duplicate component re-implementation):

| PRD Category | PRD Target Capability | `@openuidev/intelligent-ui-library` Component |
| --- | --- | --- |
| **Basic Content** | Markdown, Heading, Paragraph, Code Block, Math, Table, Image, Link | `Markdown`, `Title`, `Text`, `Quote`, `Code`, `Math` (KaTeX), `Table`, `Image`, `Text` inline links |
| **Layout** | Row, Column, Grid, Card, Divider, Tabs, Accordion | `Row`, `Col`, `Box`, `Grid`, `Card`, `Divider`, `Spacer`, `Carousel`, `Popover`, plus reactive `$tab` + `SegmentedControl` / conditional rendering for Tabs & Accordion |
| **Data Visualization** | Bar, Line, Area, Pie, Scatter, Metric, Progress, Comparison Table | `Chart` (`bar`, `line`, `area`, `pie`, `donut`, `scatter`), `Title` + `Text` (metric tiles), `Box` / `Svg` (progress), `Table` |
| **Interactive Inputs** | Slider, Number/Text Input, Select, Checkbox, Radio Group, Button, Form | `Slider`, `Input`, `TextArea`, `Select`, `SegmentedControl`, `Checkbox`, `RadioGroup`, `DatePicker`, `Timer`, `Button`, `IconButton`, `Pressable`, `Form` |
| **Complex Diagrams** | SVG Diagram, Flowchart, Timeline, Architecture Diagram, Interactive Calculator | `Svg`, `G`, `Circle`, `Ellipse`, `Rect`, `Line`, `Path`, `Polyline`, `Polygon`, `SvgText` (reactive with `$var` expressions!) |
| **L2 Freeform Sandbox** | Canvas, WebGL, Thin Lens Optics, Interactive Simulations | `HtmlView` (sandboxed iframe) |

## 5. Planned Repository Layout

```text
answer-me-with-intelligent-ui/
├── bin/amiui.ts                  # CLI entrypoint
├── src/
│   ├── cli/                      # render, validate, components, prompt, doctor, browser open
│   ├── core/                     # OpenUI Lang parser/validator, library metadata, HTML generator
│   └── renderer/                 # Browser React entry + theme CSS + follow-up prompt bar
├── scripts/                      # Build scripts (renderer bundle + standalone skill CLI bundle)
├── skills/
│   └── answer-me-with-intelligent-ui/
│       ├── SKILL.md              # Standard Agent Skill (Progressive Disclosure)
│       ├── references/           # routing-guide, openui-lang-spec, components, patterns, l2-sandbox
│       └── scripts/              # Self-contained bundled amiui.mjs for zero-install Skill usage
├── examples/                     # PRD Section 14 verified OpenUI Lang examples
├── tests/
│   ├── unit/                     # Vitest unit tests (parser, validator, math, HTML gen, CLI)
│   └── e2e/                      # Playwright browser tests (render, interactivity, themes, narrow viewport)
├── docs/
│   └── upstream-analysis.md      # This document
├── README.md
└── README.zh-CN.md
```
