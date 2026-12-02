# UI Routing & Trigger Policy

## 1. Trigger Modes

Users or harnesses may operate in three trigger modes:

1. **Smart (Default)** — Automatically render Intelligent UI (L1/L2) only when visual or interactive components materially improve comprehension or let the user explore parameters. Keep simple questions in L0 Markdown.
2. **Always-on** — When the user explicitly asks to "always answer with Intelligent UI" in this session, lower the threshold for L1 (still skip trivial acknowledgements or direct file-editing tool turns).
3. **Manual** — Trigger only when the user explicitly requests visualization, an interactive UI, or invokes `answer-me-with-intelligent-ui`.

## 2. L0 vs L1 vs L2 Decision Matrix

| Question Type | Recommended Tier | Recommended Pattern |
| --- | --- | --- |
| Simple fact ("Is BERT decoder-only?") | **L0** | Concise Markdown in terminal |
| Short code edit / refactor / bugfix / git task | **L0** | Native coding-agent workflow |
| Multi-object, multi-dimension comparison (PPO vs GRPO vs DAPO vs GSPO) | **L1** | `Table` + `SegmentedControl` filter + `Markdown` prose |
| Multi-parameter engineering calculator (LLM KV Cache / VRAM, loan, cloud cost) | **L1** | `Slider` / `SegmentedControl` + live `$var` formulas + `Chart` breakdown |
| Conceptual curve / trade-off (Bias-Variance, Precision-Recall) | **L1** | Interactive `Slider` + `Chart("line", ...)` + `Math` formula + explanation |
| System / model architecture or data flow (Transformer, RAG pipeline) | **L1** | Structured `Svg` diagram + `Markdown` stage walkthrough |
| Mathematical / geometric intuition (RoPE 2D rotation, attention weights) | **L1** | `Slider` + reactive `Svg` (`Circle`, `Line`, `SvgText`) + KaTeX `Math` |
| Complex continuous physics / canvas / WebGL simulation (thin lens optics, fluid) | **L2** | `HtmlView(html, height, title)` inside OpenUI Lang |

## 3. Pre-Generation Quality Checklist

Before calling `amiui render`, verify:
1. Does a visual/interactive UI communicate this meaningfully better than Markdown?
2. Are all interactive controls wired to real reactive output or a `Form` submit action?
3. Are illustrative/theoretical values clearly labeled as illustrative (no fabricated benchmarks)?
4. Will the terminal response still contain the core answer if the user doesn't open the browser?
