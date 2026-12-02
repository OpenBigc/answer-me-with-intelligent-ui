# Interaction Mechanisms (Client-side & Agent-side)

## 1. Client-side Reactive State (`$var`)

Client-side interactions run directly in the browser with zero latency and zero extra LLM calls.

- Declare mutable state at top level: `$seqLen = 300`, `$precision = "bf16"`.
- Bind inputs directly: `Slider($seqLen, 4, 300, 4, "Context Length", "K")`, `SegmentedControl($precision, ["bf16", "fp8", "int4"])`.
- Derive computed values using expressions and `@functions`:
  ```openui-lang
  bytesPerElem = $precision == "bf16" ? 2 : ($precision == "fp8" ? 1 : 0.5)
  kvCacheGB = @Round(2 * $layers * $kvHeads * $headDim * ($seqLen * 1000) * bytesPerElem / 1073741824, 2)
  ```
- Reactive `Svg` shapes accept computed coordinates or `G(children, "rotate(" + deg + " 150 150)")` transforms directly, enabling smooth interactive geometry (e.g., rotating a 2D vector in RoPE):
  ```openui-lang
  G([Line(150, 150, 240, 150, "chart1", 3), Circle(240, 150, 5, "chart1")], "rotate(" + (0 - deg) + " 150 150)")
  ```
- **No `eval`**: All expressions are safely evaluated by `@openuidev/lang-core`.

## 2. Agent-side Follow-up Actions (`@ToAssistant`)

When a user selects options or fills a `Form` and clicks a submit `Button`, AMIUI captures the structured action + form state and displays a **Follow-up Prompt Bar** at the bottom of the page with a one-click **Copy Prompt** button.

Example:
```openui-lang
$selected = "GRPO"
$focus = "memory efficiency"

form = Form([
  RadioGroup($selected, ["PPO", "GRPO", "DAPO", "GSPO"], "Algorithm to deep-dive", "pills"),
  Input($focus, "Focus area", "text", "e.g. memory efficiency, reward stability"),
  Button("Analyze selected algorithm", @ToAssistant("Deep-dive into " + $selected + " focusing on " + $focus), "solid", "primary")
])
```

## 3. L2 Sandboxed Custom Apps (`HtmlView`)

Only use `HtmlView(html, height?, title?)` when L1 components + reactive `Svg` cannot express the visualization (for example, an interactive Canvas/WebGL simulation or custom ray-tracing optics).
- `HtmlView` runs inside a `<iframe sandbox="allow-scripts">` with strict CSP.
- Keep inline HTML/CSS/JS completely self-contained (do not depend on external CDN scripts so offline mode keeps working).
