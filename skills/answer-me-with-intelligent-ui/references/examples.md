# Verified OpenUI Lang Patterns

All patterns below follow OpenUI Lang 1.0 positional-argument syntax and work offline with `amiui render`.

## Pattern 1: Interactive Calculator (`Slider` + `SegmentedControl` + Live Metrics)

```openui-lang
$batch = 1
$seqK = 32
$dtype = "bf16"

bytes = $dtype == "bf16" ? 2 : ($dtype == "fp8" ? 1 : 0.5)
kvGB = @Round(2 * 36 * 8 * 128 * ($seqK * 1000) * $batch * bytes / 1073741824, 2)

controls = Card([
  Slider($seqK, 4, 300, 4, "Context Length", "K"),
  Slider($batch, 1, 16, 1, "Batch Size"),
  SegmentedControl($dtype, ["bf16", "fp8", "int4"])
], "outline", 4, 4)

result = Card([
  Caption("Estimated KV Cache"),
  Title("" + kvGB + " GB", "2xl", "chart1")
], "soft", 2, 4)

root = Col([
  Title("KV Cache Estimator", "xl"),
  controls,
  result
])
```

## Pattern 2: Comparison Table + Interactive Spotlight

```openui-lang
$pick = "GRPO"

tbl = Table(
  ["Algorithm", "Critic Model", "Advantage Estimation", "Key Strength"],
  [
    ["PPO", "Required", "GAE with learned value net", "General, well-studied"],
    ["GRPO", "None", "Group-normalized rewards", "Lower VRAM, strong for reasoning"],
    ["DAPO", "None", "Decoupled clip + dynamic sampling", "Mitigates entropy collapse"]
  ]
)

spotlight = Card([
  RadioGroup($pick, ["PPO", "GRPO", "DAPO"], "Inspect an algorithm", "pills"),
  Text(
    $pick == "PPO"
      ? "Uses a learned critic with GAE; stable on dense rewards."
      : ($pick == "GRPO"
          ? "Critic-free group normalization; cuts VRAM on verifiable tasks."
          : "Decoupled clip thresholds and dynamic sampling preserve exploration."),
    "sm",
    "muted"
  )
], "soft")

root = Col([
  Title("RL Policy Optimization Comparison", "xl"),
  tbl,
  spotlight
])
```

## Pattern 3: Reactive SVG Geometry (Sliders driving `G` rotate transform)

```openui-lang
$pos = 4
$degStep = 15

deg = $pos * $degStep

diagram = Svg([
  Circle(120, 120, 80, "none", "muted", 1),
  Line(20, 120, 220, 120, "muted", 1),
  Line(120, 20, 120, 220, "muted", 1),
  G([
    Line(120, 120, 200, 120, "chart1", 3),
    Circle(200, 120, 5, "chart1")
  ], "rotate(" + (0 - deg) + " 120 120)"),
  SvgText("θ = " + deg + "°", 128, 36, 13, "ink", "start", "semibold")
], "0 0 240 240", "2D Vector Rotation Diagram", 240, 240)

root = Col([
  Title("2D Vector Rotation", "xl"),
  Slider($pos, 0, 24, 1, "Token Position (m)"),
  diagram
])
```
