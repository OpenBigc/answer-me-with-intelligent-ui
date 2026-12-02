# Answer Me With Intelligent UI (AMIUI)

**让每一个 Agent 都能用 Intelligent UI 回答问题。**

[English README](./README.md)

**Answer Me With Intelligent UI** 是一套跨 Agent 的 **Agent Skill + 本地 CLI 工具（`amiui`）**。它让任意命令行 / IDE Agent（Claude Code、Codex、OpenCode、Cursor、Gemini CLI、Pi 等）在回答复杂问题时，不再受限于纯文本终端，也不必手写冗长易错的 HTML/CSS/JS 或额外调用一次 LLM，而是直接输出简洁的 **OpenUI Lang**，并在本地一键渲染为**可交互、100% 离线、无外部 CDN 依赖**的 Intelligent UI 页面。

---

## 为什么选择 AMIUI？

| 方案 | Token 消耗 | 视觉一致性 | 交互能力 | 离线可用 | 额外 LLM 调用 |
| --- | --- | --- | --- | --- | --- |
| 终端纯 Markdown | 最低 | 纯文本 | 无 | 是 | 无 |
| 让 Agent 手写 HTML/JS | 高且易出错 | 风格不统一 | 需手写 JS | 常依赖外链 CDN | 无 |
| **AMIUI（OpenUI Lang + 离线渲染器）** | **紧凑 DSL** | **统一设计系统** | **滑块、图表、公式、SVG、表单联动** | **100% 离线无外链** | **无** |

### 三层渲染策略

- **L0 — 纯文本 Markdown**：简单事实问答、命令片段、简短代码修改，直接留在终端回答，不打断工作流。
- **L1 — Intelligent UI（复杂回答默认层）**：Agent 使用 `@openuidev/intelligent-ui-library` 的 52 个组件（布局、KaTeX 公式、Markdown、图表、表格、滑块、分段选择器、响应式 SVG、表单等）编写 OpenUI Lang，由 `amiui render` 校验并渲染为单个自包含离线 HTML 文件。
- **L2 — 沙箱自定义视图（`HtmlView`）**：仅在 L1 组件与响应式 SVG 无法表达（如自定义 Canvas/物理光路仿真）时使用。

---

## 快速开始

### 1. 从源码构建

需要 **Node.js >= 20** 和 **pnpm**。

```bash
git clone https://github.com/OpenBigc/answer-me-with-intelligent-ui.git
cd answer-me-with-intelligent-ui
pnpm install
pnpm run build
```

### 2. 环境自检

```bash
node dist/cli/amiui.mjs doctor
```

### 3. 渲染示例页面

```bash
# 渲染 LLM 9B / 300K KV Cache 交互式显存计算器并在浏览器打开
node dist/cli/amiui.mjs render examples/calculators/llm-kv-cache.openui

# 仅生成离线 HTML，不自动打开浏览器
node dist/cli/amiui.mjs render examples/algorithms/rope-rotation.openui --no-open --out ./rope.html

# 通过 stdin 校验 OpenUI Lang
cat examples/comparisons/rlhf-algorithms.openui | node dist/cli/amiui.mjs validate
```

---

## 作为 Agent Skill 安装

`skills/answer-me-with-intelligent-ui/` 遵循 [Agent Skills](https://agentskills.io) 规范，采用渐进式披露结构（`SKILL.md` + `references/` + 零依赖单文件 `scripts/amiui.mjs`）。

将 `skills/answer-me-with-intelligent-ui` 复制或软链接到你的 Agent Skills 目录（如 `~/.agents/skills/answer-me-with-intelligent-ui` 或 `.claude/skills/answer-me-with-intelligent-ui`）即可使用。

安装后，Agent 会自动判断问题是否适合使用 Intelligent UI（或在你明确要求时触发），先校验 DSL 再渲染离线页面，并在终端返回简洁摘要与文件路径。

---

## CLI 命令说明（`amiui`）

```text
amiui render [file] [options]      校验并渲染 OpenUI Lang 为独立离线 HTML
amiui validate [file] [--json]     校验 OpenUI Lang 语法、引用与组件名
amiui components [--json]          列出全部 52 个可用 Intelligent UI 组件
amiui prompt                       输出 OpenUI Lang 语法与组件签名 Prompt
amiui doctor                       检查 Node.js、组件库、离线渲染包与浏览器打开器
```

常用渲染选项：
- `--out, -o <path>`：输出 HTML 路径（默认：`~/.amiui/pages/<timestamp>-<slug>.html`）
- `--title, -t <text>`：页面标题（默认从首个 `Title(...)` 自动提取）
- `--theme <mode>`：主题模式 `auto`（默认）| `light` | `dark`
- `--no-open`：不自动打开系统浏览器
- `--json`：输出结构化 JSON（`{ path, url, title, warnings, opened }`）

---

## 内置示例

- [`examples/calculators/llm-kv-cache.openui`](./examples/calculators/llm-kv-cache.openui) — LLM 9B / 300K KV Cache 显存计算器（支持 BF16 / FP8 / INT4、GQA 头数、GPU 卡数估算、实时柱状图与后续分析按钮）
- [`examples/comparisons/rlhf-algorithms.openui`](./examples/comparisons/rlhf-algorithms.openui) — PPO / GRPO / DAPO / GSPO 强化学习后训练算法对比（支持多维度切换与后续追问表单）
- [`examples/charts/bias-variance-tradeoff.openui`](./examples/charts/bias-variance-tradeoff.openui) — 偏差-方差权衡交互式曲线（滑块调节模型复杂度与噪声）
- [`examples/algorithms/transformer-architecture.openui`](./examples/algorithms/transformer-architecture.openui) — Decoder-only Transformer 架构 SVG 示意图与分阶段交互说明
- [`examples/algorithms/rope-rotation.openui`](./examples/algorithms/rope-rotation.openui) — RoPE 旋转位置编码二维向量旋转交互演示

---

## 安全与离线保障

- **100% 离线运行**：React 运行时、`@openuidev/intelligent-ui-library`、Recharts、Lucide 图标与 KaTeX 字体/样式全部内联打包，不含任何外部 `<script>` 或 `<link>` CDN 标签。
- **严格 CSP 策略**：每次渲染生成随机加密 nonce（`script-src 'nonce-...'`），并对内嵌 JSON 进行安全转义（`\u003c`）。
- **零遥测 / 无本地越权**：生成页面不读取本地文件、不执行系统命令、不上报任何数据。
- **交互回流**：点击页面中的 `@ToAssistant(...)` 按钮后，会弹出可一键复制的后续 Prompt 栏，方便直接粘贴回任意 Agent 继续对话。

---

## 开发与测试

```bash
pnpm run typecheck   # TypeScript 类型检查
pnpm run build       # 构建离线渲染器、独立 CLI 与 Skill 脚本
pnpm run test        # Vitest 单元测试（解析器、KV Cache 公式、CLI 与 CSP）
pnpm run test:e2e    # Playwright 离线端到端测试（强制拦截所有外网请求）
```

---

## 致谢与协议

本项目构建于以下开源生态之上：
- [OpenUI](https://github.com/thesysdev/openui)（`@openuidev/lang-core`、`@openuidev/react-lang`、`@openuidev/intelligent-ui-library`）— MIT
- 架构与交互灵感参考 [answer-me-with-html](https://github.com/QingYunA/answer-me-with-html) — MIT
- 遵循 [Agent Skills](https://github.com/agentskills/agentskills) 规范 — Apache-2.0

详见 [`docs/upstream-analysis.md`](./docs/upstream-analysis.md)。

本项目采用 [MIT License](./LICENSE) 开源。
