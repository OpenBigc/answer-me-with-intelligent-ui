# Answer Me With Intelligent UI (AMIUI)

**让每一个 Agent 都能用 Intelligent UI 回答问题。**

[English README](./README.md)

**Answer Me With Intelligent UI** 是一套跨 Agent 的 **Agent Skill + 本地 CLI 工具（`amiui`）**。它让任意命令行 / IDE Agent（Claude Code、Codex、OpenCode、Cursor、Gemini CLI、Pi 等）在回答复杂问题时，不再受限于纯文本终端，也不必手写冗长易错的 HTML/CSS/JS 或额外调用一次 LLM，而是直接输出简洁的 **OpenUI Lang**，并在本地一键渲染为**可交互的 Intelligent UI 页面**。

---

## 效果截图

| 交互式显存计算器（浅色模式） | 交互式显存计算器（深色模式） |
| --- | --- |
| ![LLM KV Cache Calculator Light](./docs/assets/kv-cache-light.png) | ![LLM KV Cache Calculator Dark](./docs/assets/kv-cache-dark.png) |

| 响应式 SVG 可视化（RoPE 旋转） | 多维度算法对比矩阵 |
| --- | --- |
| ![RoPE 2D Rotation](./docs/assets/rope-rotation.png) | ![RLHF Comparison](./docs/assets/rlhf-comparison.png) |

| L2 沙箱物理仿真（薄透镜光路追踪） |
| --- |
| ![Thin Lens Ray Optics](./docs/assets/thin-lens-optics.png) |

---

## 为什么选择 AMIUI？

使用 **3 个全新、上下文完全隔离的子 Agent**（相同模型、零历史上下文），在两个不同场景下实测对比：

### 场景 1：交互式计算器 —— *LLM API vs 自建 GPU 推理月度成本*

> *“请只做一个紧凑、单屏可看全的「LLM API vs 自建 GPU 推理月度成本计算器」页面，支持实时调节每日请求数（1K–100K）、平均输入/输出 Token、API 价格档位（GPT-4o / Claude Sonnet / DeepSeek）和自建 GPU 方案（1xL40S / 1xA100 / 2xH100），实时展示 API 月度总成本、自建 GPU 月度总成本、盈亏平衡点以及柱状图对比。”*

| 方案 | 输出 Token | 耗时 | 可交互？ |
| --- | --- | --- | --- |
| **1. 直接让模型手写 HTML/JS** | 13,288 | 108.1s | 是 |
| **2. `answer-me-with-html`** | 6,812 | 109.8s | **否**（仅静态表格与图表） |
| **3. `answer-me-with-intelligent-ui`（AMIUI）** | **5,212**（比手写 HTML 省 **2.5×**） | **69.5s**（比手写 HTML 快 **1.6×**） | **是** |

| 1. 直接手写 HTML（`13,288` tokens · `108.1s`） | 2. `answer-me-with-html`（`6,812` tokens · `109.8s`） | 3. **AMIUI**（`5,212` tokens · `69.5s`） |
| --- | --- | --- |
| ![Raw HTML Cost Calculator](./docs/assets/compare/cost-raw.png) | ![answer-me-with-html Cost Calculator](./docs/assets/compare/cost-amh.png) | ![AMIUI Cost Calculator](./docs/assets/compare/cost-amiui.png) |

### 场景 2：分步交互图解 —— *HTTP 请求完整生命周期*

> *“请做一个紧凑、单屏可看全的「HTTP 请求完整生命周期（DNS → TCP → TLS 1.3 → HTTP → 响应渲染）分步交互图解」页面：包含 5 个可点击切换的步骤、上一步/下一步按钮与底部步骤条，中间有随步骤动态高亮的 SVG 数据包流向图，并展示核心报文与耗时要点。”*

| 方案 | 输出 Token | 耗时 | 可交互？ |
| --- | --- | --- | --- |
| **1. 直接让模型手写 HTML/JS** | 16,316 | 163.9s | 是 |
| **2. `answer-me-with-html`** | 3,478 | 62.7s | 部分（仅静态 Mermaid 节点高亮，横向图易裁切） |
| **3. `answer-me-with-intelligent-ui`（AMIUI）** | **14,128** | **156.4s** | **是**（每步独立动态 SVG + 底部步骤条联动） |

| 1. 直接手写 HTML（`16,316` tokens · `163.9s`） | 2. `answer-me-with-html`（`3,478` tokens · `62.7s`） | 3. **AMIUI**（`14,128` tokens · `156.4s`） |
| --- | --- | --- |
| ![Raw HTML HTTP Lifecycle](./docs/assets/compare/http-raw.png) | ![answer-me-with-html HTTP Lifecycle](./docs/assets/compare/http-amh.png) | ![AMIUI HTTP Lifecycle](./docs/assets/compare/http-amiui.png) |

### 三层渲染策略

- **L0 — 纯文本 Markdown**：简单事实问答、命令片段、简短代码修改，直接留在终端回答，不打断工作流。
- **L1 — Intelligent UI（复杂回答默认层）**：Agent 使用 `@openuidev/intelligent-ui-library` 的 52 个组件（布局、KaTeX 公式、Markdown、图表、表格、滑块、分段选择器、响应式 SVG、表单等）编写 OpenUI Lang，由 `amiui render` 校验并渲染为单个自包含离线 HTML 文件。
- **L2 — 沙箱自定义视图（`HtmlView`）**：仅在 L1 组件与响应式 SVG 无法表达（如自定义 Canvas/物理光路仿真）时使用。

---

## 快速开始（作为 Agent Skill 安装）

`skills/answer-me-with-intelligent-ui/` 遵循 [Agent Skills](https://agentskills.io) 规范（包含 `SKILL.md`、`references/` 以及零依赖单文件 `scripts/amiui.mjs`），仅需 **Node.js >= 20**。

### 方式一：让 AI Agent 自动安装（推荐）

直接把下面这句话发给 Claude Code、Codex、Cursor、OpenCode、Gemini CLI 或 Pi：

> 请阅读 `https://raw.githubusercontent.com/OpenBigc/answer-me-with-intelligent-ui/main/INSTALL.md` 并帮我自动安装 Answer Me With Intelligent UI。

或者直接用 `skills` CLI 一键安装（无需 clone 与构建）：

```bash
npx -y skills add OpenBigc/answer-me-with-intelligent-ui -g -y
```

### 方式二：通过内置 CLI 手动安装

```bash
git clone --depth 1 https://github.com/OpenBigc/answer-me-with-intelligent-ui.git
cd answer-me-with-intelligent-ui

# 默认安装到 ~/.agents/skills/answer-me-with-intelligent-ui
node skills/answer-me-with-intelligent-ui/scripts/amiui.mjs install

# 或指定目标 Agent（agents | claude | codex | pi）或 --dest <目录>
node skills/answer-me-with-intelligent-ui/scripts/amiui.mjs install --target claude
```

安装后，Agent 会自动判断问题是否适合使用 Intelligent UI（或在你明确要求时触发），先校验 DSL，同一会话第 1 次输出独立离线 HTML，第 2 次起自动拉起后台 Browser Sidecar 复用同一标签页，并在终端返回简洁摘要。

---

## 本地开发与运行示例

如需从源码构建或在本地直接运行示例（需要 **Node.js >= 20** 与 **pnpm**）：

```bash
pnpm install
pnpm run build

# 环境自检（检查 Node.js、组件库与离线渲染包）
node dist/cli/amiui.mjs doctor

# 渲染 LLM 9B / 300K KV Cache 交互式显存计算器并在浏览器打开
node dist/cli/amiui.mjs render examples/calculators/llm-kv-cache.openui

# 仅生成离线 HTML，不自动打开浏览器
node dist/cli/amiui.mjs render examples/algorithms/rope-rotation.openui --no-open --out ./rope.html

# 通过 stdin 校验 OpenUI Lang
cat examples/comparisons/rlhf-algorithms.openui | node dist/cli/amiui.mjs validate
```

---

## Browser Sidecar（常驻页面 + SSE 实时更新 + 历史记录）

默认策略下，Agent Skill 在同一会话里**第 1 次**使用 Intelligent UI 时输出独立离线 HTML；从同一会话的**第 2 次**起，会自动传入 `--ensure-sidecar` 拉起仅监听本地 `127.0.0.1` 的后台 Browser Sidecar 并向用户说明，后续回答都会通过 SSE 热更新同一个浏览器标签页，不再每次新开页面。

也可以手动启动或管理 Sidecar：

```bash
# 终端 1：启动常驻 Sidecar（自动打开 http://127.0.0.1:3847/?session=default）
node dist/cli/amiui.mjs serve

# 终端 2：后续所有 `amiui render` 会自动发现运行中的 Sidecar，
# 通过 SSE 直接热更新现有浏览器标签页
node dist/cli/amiui.mjs render examples/calculators/llm-kv-cache.openui
node dist/cli/amiui.mjs render examples/algorithms/rope-rotation.openui

# 多 Agent / 多终端使用 --session 隔离
node dist/cli/amiui.mjs render examples/comparisons/rlhf-algorithms.openui --session work

# 查看或清理本地历史记录
node dist/cli/amiui.mjs history
node dist/cli/amiui.mjs history --session work --clear
```

Sidecar 页面内置 **History** 历史侧边栏、**Session** 切换器、实时连接指示（`● LIVE`）以及 **Export HTML** 一键导出独立离线 HTML。

---

## CLI 命令说明（`amiui`）

```text
amiui render [file] [options]      校验并渲染 OpenUI Lang 为独立离线 HTML（或实时推送至 Sidecar）
amiui serve [options]              启动本地 Browser Sidecar（SSE 实时热更新 + 历史记录 + 多会话隔离）
amiui history [options]            查看或清空本地 Sidecar 历史记录
amiui validate [file] [--json]     校验 OpenUI Lang 语法、引用与组件名
amiui components [--json]          列出全部 52 个可用 Intelligent UI 组件
amiui prompt                       输出 OpenUI Lang 语法与组件签名 Prompt
amiui install [options]            一键安装 Agent Skill 到 ~/.agents、~/.claude、~/.codex 或 ~/.pi
amiui config [list|get|set]        查看或修改用户配置（如 `amiui config set colophon off` 关闭顶部署名与 Star 外链，默认开启）
amiui doctor                       检查 Node.js、组件库、离线渲染包与浏览器打开器
```

常用渲染选项：
- `--out, -o <path>`：输出 HTML 路径（默认：`~/.amiui/pages/<timestamp>-<slug>.html`）
- `--title, -t <text>`：页面标题（默认从主标题 `Title(...)` 自动提取）
- `--theme <mode>`：主题模式 `auto`（默认）| `light` | `dark`
- `--session <name>`：指定 Sidecar 会话名（默认：`default`）
- `--sidecar <url>`：显式推送到指定 Sidecar 地址
- `--ensure-sidecar`：若本地未运行 Sidecar 则自动拉起后台 Sidecar 并推送更新
- `--no-sidecar`：即使 Sidecar 在运行也强制写出独立离线 HTML
- `--fallback`：当 DSL 校验失败时，不生成空白页，而是渲染带错误详情的安全 Markdown 降级页
- `--no-open`：不自动打开系统浏览器
- `--json`：输出结构化 JSON

---

## 内置示例

- [`examples/calculators/llm-kv-cache.openui`](./examples/calculators/llm-kv-cache.openui) — LLM 9B / 300K KV Cache 显存计算器（支持 BF16 / FP8 / INT4、GQA 头数、GPU 卡数估算与实时柱状图）
- [`examples/comparisons/rlhf-algorithms.openui`](./examples/comparisons/rlhf-algorithms.openui) — PPO / GRPO / DAPO / GSPO 强化学习后训练算法对比（支持多维度切换与交互式详解卡片）
- [`examples/charts/bias-variance-tradeoff.openui`](./examples/charts/bias-variance-tradeoff.openui) — 偏差-方差权衡交互式曲线（滑块调节模型复杂度与噪声）
- [`examples/algorithms/transformer-architecture.openui`](./examples/algorithms/transformer-architecture.openui) — Decoder-only Transformer 架构 SVG 示意图与分阶段交互说明
- [`examples/algorithms/rope-rotation.openui`](./examples/algorithms/rope-rotation.openui) — RoPE 旋转位置编码二维向量旋转交互演示
- [`examples/algorithms/attention-zh.openui`](./examples/algorithms/attention-zh.openui) — 中文 + KaTeX 公式 + Python 代码 + 交互式复杂度计算示例
- [`examples/simulations/thin-lens-optics.openui`](./examples/simulations/thin-lens-optics.openui) — **L2 `HtmlView`** 薄透镜光路交互仿真（HTML5 Canvas + 鼠标拖拽）

---

## 开发与测试

```bash
pnpm run typecheck   # TypeScript 类型检查
pnpm run build       # 构建渲染器、独立 CLI 与 Skill 脚本
pnpm run test        # Vitest 单元测试
pnpm run test:e2e    # Playwright 端到端测试
```

---

## 致谢与协议

本项目构建于以下开源生态之上：
- [OpenUI](https://github.com/thesysdev/openui)（`@openuidev/lang-core`、`@openuidev/react-lang`、`@openuidev/intelligent-ui-library`）— MIT
- 架构与交互灵感参考 [answer-me-with-html](https://github.com/QingYunA/answer-me-with-html) — MIT
- 遵循 [Agent Skills](https://github.com/agentskills/agentskills) 规范 — Apache-2.0

详见 [`docs/upstream-analysis.md`](./docs/upstream-analysis.md)。

本项目采用 [MIT License](./LICENSE) 开源。
