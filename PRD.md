Answer Me With Intelligent UI — 项目开发任务

1. 项目背景

我希望开发一个开源 Agent Skill，项目名称为 Answer Me With Intelligent UI，仓库名称为 "answer-me-with-intelligent-ui"。

目前有两个项目或产品体验是我非常喜欢的：

- Answer Me With HTML：让 Claude Code、Codex 等 Agent 将复杂问题转换成排版精美的 HTML 页面。
- OpenAI ChatGPT Intelligent UI：根据用户问题，智能地生成图表、交互式计算器、流程图、动态模拟、表单等 UI，并将这些 UI 与自然语言回答结合。

我希望结合两者的优点，开发一个跨 Agent Harness 的 Generative UI Skill，让任何支持 Agent Skills 的 AI Agent 都能够获得类似 ChatGPT Intelligent UI 的回答能力。

本项目不是一个新的 AI 聊天客户端，不是一个前端代码生成工具，也不需要独立调用 LLM API，而是增强现有 Agent 的回答与可视化能力。

项目英文描述：

An agent skill that brings ChatGPT-style Intelligent UI to Claude Code, Codex, and other AI agents. Powered by OpenUI.

项目 Slogan：

Make every agent answer with Intelligent UI.

2. 核心设计理念

- Answer with UI, not code. 用户需要的是可以直接阅读、理解和操作的 UI，而不是 HTML、CSS 或 JavaScript 源码。
- Intelligent, not always visual. 根据问题判断是否需要 UI，避免为了可视化而可视化。
- Interaction over decoration. 优先提供真正有用的交互，而不是单纯追求精美排版。
- Skill first. 用户可以通过安装 Skill 获得核心能力，不需要替换现有 Agent Harness。
- Reuse first. 尽可能复用成熟开源项目的 DSL、组件、渲染器和设计规范，而不是重复造轮子。
- Local first. 默认本地生成、本地渲染，不需要额外 API Key，不依赖云服务。
- Progressive enhancement. 从简单的浏览器渲染开始，逐步支持常驻页面、双向交互和原生 TUI。
- Harness agnostic. 核心功能不应依赖任何特定的 Agent Harness。

3. 目标用户体验

用户在 Claude Code、Codex、Pi、OpenCode 等 Agent 中正常提问。

Agent 根据问题内容，自主决定采用以下三种回答模式。

L0：普通文本回答

适用于简单事实查询、简短解释、代码修改、命令查询等不需要可视化的问题。

直接在原生 TUI 中使用 Markdown 回答，不启动浏览器，不产生额外文件。

L1：结构化 Generative UI

适用于：

- 多方案比较。
- 数据分析。
- 时间线。
- 技术架构。
- 算法原理解释。
- 数据图表。
- 预算规划。
- 决策辅助。
- 表格和卡片展示。
- 简单交互式计算器。

Agent 生成 OpenUI Lang，由统一渲染器转换为可阅读、可交互的 UI。

TUI 中保留简洁结论，并提供对应 UI 的访问链接。

L2：自由生成式交互应用

当预定义组件不足以满足用户需求时，允许 Agent 生成独立的 HTML、CSS、JavaScript、SVG、Canvas 或 WebGL 内容，并在受限沙箱中运行。

适用于：

- 物理仿真。
- 算法动画。
- 3D 场景。
- 复杂数学可视化。
- 自定义交互组件。
- 光学成像模拟。
- 多变量动态计算。

优先使用 L1，只有标准组件无法合理表达问题时才使用 L2。

不得为了视觉效果而将普通问题强制转换为复杂 UI。

4. 需要重点研究和复用的开源项目

在开始实现之前，请实际阅读以下项目的 README、目录结构、核心实现、SKILL.md、依赖版本和许可证。

不要仅根据项目名称或简介推测其实现方式。

4.1 Answer Me With HTML

GitHub：

https://github.com/QingYunA/answer-me-with-html

重点研究：

- SKILL.md 的 Prompt 设计。
- Skill 安装和分发机制。
- 自动触发与手动触发机制。
- 如何判断问题是否适合生成页面。
- Markdown 到 HTML 的转换过程。
- CLI 与跨平台浏览器打开机制。
- HTML 模板和排版设计。
- 页面保存、归档以及用户反馈机制。
- 如何将渲染器打包成可独立运行的 Skill 脚本。

尽量复用其中成熟的 Skill 工程化设计和页面管理机制。

4.2 OpenUI

GitHub：

https://github.com/thesysdev/openui

这是本项目最重要的底层技术依赖。

重点复用：

- OpenUI Lang 生成协议。
- DSL Parser。
- React Renderer。
- 预定义 UI 组件库。
- 组件定义与类型系统。
- System Prompt 自动生成能力。
- 状态管理和用户交互机制。
- 流式解析与渲染能力。
- Browser Bundle。

重点调查以下 npm 包的当前版本、实际 API 和相互兼容性：

- "@openuidev/lang-core"
- "@openuidev/react-lang"
- "@openuidev/react-ui"
- "@openuidev/intelligent-ui-library"
- "@openuidev/browser-bundle"

Browser Bundle 参考地址：

https://github.com/thesysdev/openui/tree/main/packages/browser-bundle

OpenUI 官方 Skills：

https://github.com/thesysdev/skills

优先复用现成的 Parser 和 Renderer，不要重新设计一套与 OpenUI 功能重复的 DSL。

上述包名、目录和 API 应以实际源码及当前发布版本为准。

4.3 Open Intelligent UI

GitHub：

https://github.com/thesysdev/open-intelligent-ui

这是本项目最主要的 UI 体验参考。

重点研究：

- 如何让模型选择合适的 UI 组件。
- System Prompt 及其生成方式。
- Intelligent UI 组件库。
- Markdown 与 UI 的混合渲染。
- UI 的布局、间距、字体、颜色和视觉层级。
- 表单和图表的交互能力。
- 自由生成内容的处理方式。
- 用户操作如何传递给后续对话。
- Gallery 中的示例 UI 程序。

优先检查以下路径及其实际对应实现：

- "src/lib/library.ts"
- "src/app/gallery/"
- 与 Prompt、Renderer、Action 有关的源码。

不要直接复用整个聊天客户端，而是提取与生成式 UI 有关的独立能力。

特别关注其 Prompt 和组件体系，这两部分可能比聊天应用本身更有复用价值。

4.4 OpenUI Plugin for Open WebUI

GitHub：

https://github.com/thesysdev/openwebui-plugin

重点研究：

- 如何在现有 Agent 系统中引入 OpenUI。
- 如何使用 Browser Bundle。
- 如何通过工具调用传递 OpenUI Lang。
- 如何在无需完整 React 工程的情况下渲染 UI。
- 如何构造可独立运行的 HTML 页面。

这个项目的轻量级浏览器集成方式可能非常适合本项目的 MVP。

注意：Open WebUI 与 OpenUI 是两个不同的项目。本项目不需要安装或依赖 Open WebUI。

4.5 CopilotKit OpenIntelligentUI

GitHub：

https://github.com/CopilotKit/OpenIntelligentUI

作为辅助参考，研究：

- 普通文字与 Generative UI 的选择策略。
- 自由生成式组件。
- 动态交互和复杂可视化。
- 沙箱执行机制。
- 预定义组件与自定义组件如何共存。

4.6 后续 TUI 扩展参考

OpenTUI：

https://github.com/anomalyco/opentui

OpenCode：

https://github.com/anomalyco/opencode

Pi：

https://github.com/badlogic/pi-mono

Codex：

https://github.com/openai/codex

第一版不要修改或 Fork 这些 Harness，也不要将原生 TUI 组件作为 MVP 的前置条件。

4.7 Agent Skills 规范

https://agentskills.io/

https://github.com/agentskills/agentskills

确保 Skill 目录结构、元数据、资源引用和分发方式符合通用 Agent Skills 规范。

5. 整体架构

采用 TUI + Browser Sidecar 的混合架构。

User
  |
  v
Claude Code / Codex / Pi / OpenCode
  |
  v
Answer Me With Intelligent UI Skill
  |
  +-- L0: Markdown
  |       |
  |       v
  |      Native TUI
  |
  +-- L1: OpenUI Lang
  |       |
  |       v
  |     OpenUI Parser / Renderer
  |       |
  |       v
  |     Browser UI
  |
  +-- L2: Custom HTML / JS
          |
          v
        Sandboxed Renderer
          |
          v
        Browser UI

模型负责

- 理解用户需求。
- 判断是否需要 UI。
- 选择组件。
- 生成 UI 描述和数据。
- 必要时生成自定义交互逻辑。
- 提供简洁的自然语言结论。

渲染引擎负责

- DSL 解析。
- 组件渲染。
- 布局和样式。
- 状态管理。
- 交互事件。
- HTML 文件生成。
- 页面生命周期管理。
- 错误处理和安全隔离。

不要让模型每次重复生成完整的 HTML 页面框架、CSS 样式和通用 JavaScript 运行时。

期望的数据流为：

LLM
  -> OpenUI Lang
  -> Validation
  -> Parser
  -> Component Tree
  -> Renderer
  -> Interactive UI

而不是：

LLM
  -> Entire HTML / CSS / JavaScript Website
  -> Browser

只有 L2 模式才允许自由生成自定义应用代码。

6. 浏览器渲染策略

6.1 Standalone Mode

第一阶段实现独立 HTML 模式。

Agent 生成 OpenUI Lang 文件，通过 CLI 生成一个包含渲染器和 UI 数据的 HTML 页面。

要求：

- 支持本地打开。
- 支持直接保存和分享。
- 不需要启动完整 Web 服务。
- 优先使用本地预打包的 Browser Bundle。
- 默认不依赖 CDN。
- 支持 Windows、macOS 和 Linux。
- 支持 "--no-open" 参数。
- 不自动上传用户内容。
- 对于不支持本地文件协议的浏览器功能，提供 localhost fallback。
- 渲染失败时提供明确错误信息和 Markdown fallback。

用户安装 Skill 后，应能够通过 Agent 直接生成交互式页面，无需手动搭建 React 项目。

6.2 Sidecar Mode

第二阶段实现常驻浏览器页面。

第一次调用时启动本地 UI Server，根据配置打开浏览器或返回访问链接。

之后 Agent 不断向同一个 Server 提交新的 UI 内容，通过 SSE 或 WebSocket 更新浏览器页面。

要求：

- 不要每次回答都打开新的标签页。
- 支持多个 Agent Session 隔离。
- 支持历史回答浏览。
- 支持当前 UI 的局部或整体更新。
- 支持页面刷新后恢复状态。
- 支持多个项目或工作目录。
- 支持复制页面链接。
- 支持导出独立 HTML。
- 支持关闭 Server 和清理历史文件。

常驻页面是一个轻量的回答展示器，而不是完整的聊天客户端。

第一版 Sidecar 不需要读取 Agent 的完整对话历史，只展示通过 Skill 显式提交的 UI 内容。

6.3 原生 TUI

原生 TUI 渲染不是 MVP 的必要功能。

未来可以为支持自定义组件的 Harness 开发适配器，将部分 OpenUI 组件映射为终端组件。

例如：

- Table → 终端表格。
- Card → 终端边框布局。
- Progress → 终端进度条。
- BarChart → 字符柱状图。
- Select → 交互式选择菜单。

复杂图表、SVG、Canvas、地图、3D 和自由交互应用仍然使用浏览器。

不要为了在 TUI 中渲染完整 UI 而修改现有 Harness 的核心实现。

7. UI 设计要求

视觉体验应尽量接近 ChatGPT Intelligent UI，而不是传统的管理后台或营销网站。

优先复用 Open Intelligent UI 已有的设计系统和组件样式。

要求：

- 简洁、克制、现代。
- 支持深色和浅色模式。
- 使用一致的设计系统。
- 响应式布局。
- 合理的信息密度。
- 支持中文、英文和数学公式。
- 支持代码高亮。
- 支持长文本和复杂内容。
- 图表具有清晰的单位、图例和标签。
- 优先使用自然语言与组件混合排版。
- 正文与可视化组件形成完整的阅读体验。
- 适配窄窗口，方便与终端并排使用。

避免：

- 大面积渐变背景。
- 不必要的 Hero Section。
- 每段文字都放进卡片。
- 过度使用阴影、边框和彩色 Badge。
- 没有信息价值的装饰性图表。
- 将普通回答做成 Dashboard。
- 为了美观而删减重要信息。
- 生成无实际功能的交互按钮。
- 硬编码虚假的实验数据或统计数据。
- 过度使用标题、分割线和重复的信息模块。
- 生成明显具有模板化 AI 网页风格的内容。

所有交互都必须有实际用途。

需要特别注意：Intelligent UI 是一种回答范式，而不只是一种视觉风格。

8. 组件体系

优先复用 OpenUI 和 Intelligent UI 的现有组件。

第一阶段至少应调查并尽可能支持以下能力。

基础内容

- Markdown
- Heading
- Paragraph
- Code Block
- Math
- Table
- Image
- Link

布局

- Row
- Column
- Grid
- Card
- Divider
- Tabs
- Accordion

数据可视化

- Bar Chart
- Line Chart
- Area Chart
- Pie Chart
- Scatter Plot
- Metric
- Progress
- Comparison Table

交互组件

- Slider
- Number Input
- Text Input
- Select
- Checkbox
- Radio Group
- Button
- Form

复杂可视化

- SVG Diagram
- Flowchart
- Timeline
- Architecture Diagram
- Interactive Calculator

后续支持：

- Canvas
- WebGL
- Three.js
- 地图
- 动画与仿真
- 自定义沙箱应用

以上是目标能力列表，而不是要求使用这些名称重新定义组件。

请先建立目标能力与上游实际组件的映射表，复用已有实现，仅在确有必要时补充组件。

不要重复开发 OpenUI 已经提供的功能。

9. 交互机制

交互分为两种类型。

9.1 Client-side Interaction

不需要调用 Agent，直接在浏览器中完成。

例如：

- 滑块改变图表。
- 调整贷款金额和利率。
- 修改 Batch Size 并计算显存。
- 切换不同模型的实验结果。
- 修改数学函数参数。
- 表格排序和筛选。
- 展开、折叠内容。

优先利用上游 OpenUI 的状态和交互能力。

如果上游组件不支持任意计算，则实现受限表达式求值机制，或者使用隔离的自定义应用。

不要默认使用 eval 或任意 JavaScript 执行来计算表达式。

Client-side Interaction 必须具有低延迟，用户调整参数时不应等待模型重新生成答案。

9.2 Agent-side Interaction

用户的 UI 操作需要触发 Agent 的下一轮处理。

例如：

- 用户选择方案后要求 Agent 继续分析。
- 提交表单，让 Agent 基于输入生成新的回答。
- 点击某个组件，要求进一步解释。
- 调整配置后请求 Agent 重新生成结果。

第一版可以采用：

- 复制结构化用户操作。
- 生成可直接发送给 Agent 的后续 Prompt。
- 将操作保存为本地事件文件。
- 通过 CLI 读取用户交互结果。

后续再通过 Harness Adapter，实现自动将用户操作提交给当前 Agent Session。

不要假设通用 Skill 可以直接向任意 Harness 注入新的用户消息。

浏览器中的用户操作不应直接执行未经 Agent 正常权限流程确认的敏感操作。

10. Skill 设计

采用标准 Agent Skills 目录结构。

SKILL.md 必须使用符合 Agent Skills 规范的 YAML frontmatter，包括 name 和 description。

Skill 名称统一为：

"answer-me-with-intelligent-ui"

Skill 应包含以下内容：

- 项目定位。
- 触发条件。
- 不应触发的情况。
- L0/L1/L2 的选择策略。
- UI 生成规则。
- 组件查询方式。
- 渲染 CLI 调用方式。
- DSL 校验和错误修复流程。
- 页面链接返回规范。
- 用户交互与后续修改规范。

采用 Progressive Disclosure。

不要将完整组件库说明、全部案例和 DSL 规范全部写进 SKILL.md。

建议：

- "SKILL.md"：核心工作流程。
- "references/ui-policy.md"：UI 决策策略。
- "references/components.md"：组件规范与用法。
- "references/examples.md"：典型案例。
- "references/interaction.md"：交互能力及限制。
- "references/design-guidelines.md"：视觉设计规范。

组件文档尽可能使用 OpenUI 官方组件定义自动生成，避免手动维护一套容易过时的文档。

支持三种触发模式：

1. Smart：默认模式，复杂问题自动使用 UI。
2. Always-on：用户显式开启后，适当降低生成 UI 的门槛。
3. Manual：仅当用户明确要求可视化或使用对应 Skill 时触发。

注意：不同 Harness 对 Skill 自动发现和触发机制的支持程度不同，应提供相应配置指南，而不是假设所有 Harness 都会自动加载 Skill。

10.1 UI 决策策略

模型应根据问题的性质判断适合的回答形式。

问题类型| 推荐回答形式
简单事实查询| Markdown
简单概念解释| Markdown
多对象、多维度比较| Comparison Table
时间序列数据| Line Chart
分类数据比较| Bar Chart
技术架构和数据流| Diagram
多参数计算| Interactive Calculator
用户需要作出选择| Select / Form
数学原理解释| Interactive Visualization
复杂物理仿真| Sandboxed App
代码修改任务| 原生 Agent 工作流

上述规则是参考，不应将问题类型硬编码为固定模板。

需要允许同一回答中混合自然语言、数学公式、图表和交互组件。

10.2 UI 质量要求

生成 UI 前，Agent 应判断：

- UI 是否能显著提高信息表达效率？
- 用户是否需要进行参数调整？
- 可视化是否能帮助用户理解复杂关系？
- 组件是否具有真实的信息价值？
- 是否可以使用更简单的 Markdown 完成任务？
- 交互操作是否能够产生有意义的结果？

不要为了展示 Skill 的功能而强制生成 UI。

10.3 信息完整性

TUI 中的回答应包含足够的核心信息，即使用户不打开浏览器，也能够理解主要结论。

浏览器页面应当是对回答的增强，而不是把必要信息全部隐藏在外部链接中。

对于适合完整长文展示的问题，浏览器也可以承载完整回答。

11. 建议项目目录

answer-me-with-intelligent-ui/
├── README.md
├── README.zh-CN.md
├── LICENSE
├── THIRD_PARTY_NOTICES.md
├── package.json
├── pnpm-workspace.yaml
│
├── skills/
│   └── answer-me-with-intelligent-ui/
│       ├── SKILL.md
│       ├── references/
│       │   ├── ui-policy.md
│       │   ├── components.md
│       │   ├── examples.md
│       │   ├── interaction.md
│       │   └── design-guidelines.md
│       └── scripts/
│           └── render.mjs
│
├── packages/
│   ├── core/
│   │   ├── protocol/
│   │   ├── validation/
│   │   └── session/
│   │
│   ├── renderer/
│   │   ├── openui/
│   │   ├── components/
│   │   ├── themes/
│   │   ├── sandbox/
│   │   └── templates/
│   │
│   ├── cli/
│   │   ├── commands/
│   │   └── utils/
│   │
│   └── server/
│       ├── routes/
│       ├── sessions/
│       └── events/
│
├── adapters/
│   ├── claude-code/
│   ├── codex/
│   ├── pi/
│   └── opencode/
│
├── examples/
│   ├── charts/
│   ├── comparisons/
│   ├── calculators/
│   ├── algorithms/
│   └── simulations/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
└── docs/
    ├── architecture.md
    ├── upstream-analysis.md
    ├── compatibility.md
    └── roadmap.md

以上是目标目录，不要求第一版创建所有模块。

MVP 应保持足够简单，避免为了未来可能出现的需求提前设计过多抽象。

如果单个 package 就可以完成第一阶段，不必提前搭建复杂的 Monorepo。

12. CLI 设计

项目统一命名：

- 项目名称：Answer Me With Intelligent UI
- GitHub Repository："answer-me-with-intelligent-ui"
- Skill Name："answer-me-with-intelligent-ui"
- NPM Package："answer-me-with-intelligent-ui"
- CLI："amiui"
- 项目简称：AMIUI

建议提供以下 CLI 命令：

# 渲染 OpenUI Lang
amiui render answer.openui

# 仅生成文件，不打开浏览器
amiui render answer.openui --no-open

# 指定输出文件
amiui render answer.openui --output answer.html

# 校验 DSL
amiui validate answer.openui

# 查看组件文档
amiui components

# 查看特定组件
amiui components LineChart

# 查看生成协议与 Prompt
amiui prompt

# 检查运行环境
amiui doctor

# 后续 Sidecar 功能
amiui serve

amiui publish answer.openui --session <id>

amiui history

amiui stop

CLI 应提供清晰的机器可读输出，使 Agent 能够识别：

- 渲染是否成功。
- 输出文件路径。
- 页面访问地址。
- Session ID。
- DSL 校验错误。
- 可执行的修复建议。

上述命令是设计目标，可以根据实际技术调研调整。

对于 Skill 分发，优先考虑预打包 CLI 和渲染器，使用户不需要 Clone 整个项目并手动构建。

最终希望支持类似：

npx skills add <owner>/answer-me-with-intelligent-ui

的轻量安装体验。

具体 NPM 包名和 CLI 命令是否存在冲突，需要在正式发布前检查。

13. 安全要求

本项目需要处理 LLM 生成的内容，因此所有生成内容均应视为不可信输入。

要求：

- 校验 DSL 语法与组件参数。
- 禁止渲染器任意读取本地文件。
- 对自定义 HTML 和 JavaScript 使用独立沙箱。
- 不向沙箱暴露 Node.js API。
- 禁止沙箱访问父页面的敏感数据。
- 默认禁止自定义应用对外发起网络请求。
- 不允许生成内容直接执行 Shell 命令。
- 不允许 UI 操作绕过 Agent 的正常权限确认流程。
- 对 localhost Server 实现 Session 隔离、鉴权、Origin 校验。
- 本地服务默认仅绑定 loopback 地址。
- 避免路径穿越、HTML 注入、XSS 和任意文件覆盖。
- 不默认上传任何用户内容和运行数据。
- 关闭或明确披露上游依赖中的遥测功能。
- 上游依赖版本需要固定，并保留 lockfile。
- 对外部链接、图片资源和嵌入内容进行必要的安全限制。
- 不允许自定义 UI 访问 Agent API Key 或环境变量。
- 对本地历史记录提供清理机制。

如果某项能力暂时无法安全实现，应延后实现，而不是通过放宽沙箱权限来实现。

14. MVP 示例与验收用例

至少实现以下示例。

Case 1：普通问题

用户提问：

“BERT 是 Decoder-only 架构吗？”

预期：

直接使用普通文字回答，不生成 UI。

Case 2：算法对比

用户提问：

“对比 PPO、GRPO、DAPO 和 GSPO。”

预期：

生成结构化对比表格、关键差异、适用场景和必要的可视化。

不应编造真实性能数据。

Case 3：Bias-Variance Tradeoff

用户提问：

“解释 Batch Size 对 Bias-Variance Tradeoff 的影响。”

预期：

生成交互式折线图，允许用户调整模型复杂度和 Batch Size，观察误差分量的变化。

明确标注示意模型与真实实验数据的区别。

Case 4：LLM 显存计算器

用户提问：

“帮我计算一个 9B 模型在 300K 上下文下的 KV Cache 显存。”

预期：

生成交互式计算器，允许用户修改：

- Number of Layers
- Number of KV Heads
- Head Dimension
- Context Length
- Batch Size
- Data Type

在不重新调用 LLM 的情况下，实时计算 KV Cache 占用。

计算逻辑必须经过单元测试。

明确区分 KV Cache、模型权重和其他推理显存开销。

Case 5：Transformer 架构

用户提问：

“解释 Transformer 的 Attention、MLP 和 Residual Connection。”

预期：

生成清晰的架构图，结合文字解释组件之间的数据流。

Case 6：RoPE 交互式解释

用户提问：

“解释 RoPE 旋转位置编码的工作原理。”

预期：

生成二维向量旋转示意图，允许用户通过滑块调整 Token Position 和旋转频率，观察旋转角度和向量坐标的变化。

同时提供自然语言和数学公式解释。

Case 7：复杂自由交互

用户提问：

“可视化薄透镜成像，允许我调整焦距和物距。”

预期：

生成可交互的光路示意图，并实时更新像距和放大倍率。

正确处理实像、虚像和物体位于焦点等情况。

该用例可作为 L2 沙箱能力的后续验收项。

Case 8：连续多轮对话

用户先询问：

“帮我生成一个 LLM 推理显存计算器。”

随后询问：

“再加一个 Tensor Parallel 参数。”

预期：

能够在已有 UI 的基础上进行修改，不必重新生成无关内容。

Sidecar 模式下优先更新已有页面，而不是打开新的浏览器标签页。

Case 9：用户交互反馈

用户在 UI 中选择多个技术方案，并点击“进一步分析”。

预期：

第一版可以生成结构化的后续 Prompt，由用户复制到 Agent 中继续对话。

后续 Harness Adapter 可以将该操作自动提交给当前 Agent Session。

15. 技术栈

建议使用：

- TypeScript
- Node.js
- React
- OpenUI Lang
- OpenUI Renderer
- OpenUI Intelligent UI Library
- Vite 或其他轻量构建工具
- pnpm
- Vitest
- Playwright

原则：

- 优先选择上游项目已经使用的技术栈。
- 不强制引入 Next.js 等完整 Web 应用框架。
- MVP 不需要数据库。
- 历史记录优先使用本地文件系统。
- 第一版不需要独立 LLM Client。
- 不要为了生成 UI 而额外调用一次 LLM。
- 不确定的依赖接口必须通过实际源码和运行测试确认。
- 尽量将 Renderer 预构建为可独立分发的 Bundle。
- 尽量降低 Skill 安装后的运行依赖和启动开销。

16. 开发阶段

Phase 0：上游调研与可行性验证

完成：

1. 阅读并分析核心参考仓库。
2. 确认许可证及代码复用条件。
3. 确认 OpenUI 相关包的真实 API。
4. 验证 Browser Bundle 是否能够独立渲染目标组件。
5. 验证 Intelligent UI Library 是否适合直接复用。
6. 验证本地状态、滑块、图表联动等交互能力。
7. 验证是否可以将 Markdown 和 OpenUI 组件混合渲染。
8. 记录可直接复用、需要改造、需要自行实现的功能。
9. 创建 "docs/upstream-analysis.md"。
10. 记录实际采用的上游版本或 Commit Hash。

不要在未验证上游接口的情况下编写大量业务代码。

如果某个上游仓库、依赖或文件路径发生变化，应重新调查实际实现并调整方案。

Phase 1：最小可运行版本

实现：

- 标准 Agent Skill。
- OpenUI Lang 生成规范。
- CLI 渲染命令。
- DSL 校验。
- 独立 HTML 渲染。
- 简洁的 Intelligent UI 风格。
- 基础图表、表格和可用的交互式组件。
- 默认本地运行。
- 错误提示和 Markdown fallback。
- 安装与使用文档。

这是当前最优先的开发目标。

完成后，用户应能够实际安装 Skill，在 Claude Code 或 Codex 中提问并打开交互式回答。

Phase 2：完善生成策略与交互

实现：

- 更成熟的 UI 触发策略。
- 自动生成组件文档。
- 本地状态管理。
- 动态计算器。
- UI 修改与重新渲染。
- 深色模式。
- 响应式布局。
- 示例 Gallery。
- 安全的自定义应用沙箱。
- 自然语言与 UI 的混合排版。

Phase 3：Browser Sidecar

实现：

- 本地 Server。
- 常驻浏览器页面。
- Session 管理。
- SSE 或 WebSocket 更新。
- 历史记录。
- 页面导出。
- 用户交互事件。
- 多轮 UI 更新。
- 多 Agent Session 隔离。

Phase 4：Harness Adapter

研究并实现：

- Pi 原生扩展。
- OpenCode TUI Plugin。
- Claude Code 可用的 Hooks 或其他扩展机制。
- Codex 可用的客户端或事件接口。

在条件允许时实现：

- 原生 TUI 中的轻量组件。
- UI 操作自动回传 Agent。
- 增量流式渲染。
- 当前对话与浏览器页面同步。

不要为了支持所有 Harness 而牺牲核心 Skill 的可用性。

Phase 5：Generative UI Benchmark

建立一套用于评估生成式 UI 质量的 Benchmark。

长期可以评估不同模型、不同 Prompt、不同组件协议在以下方面的表现：

- UI 触发准确率。
- 信息表达质量。
- UI 生成成功率。
- 交互正确性。
- 布局质量。
- 视觉一致性。
- Token Efficiency。
- 生成延迟。
- 渲染性能。
- 用户任务完成效率。

Benchmark 不应成为 MVP 的前置条件。

17. 测试与验收标准

至少需要验证：

- Skill 能够成功安装和加载。
- 合法 DSL 可以正确解析和渲染。
- 非法 DSL 会返回明确错误。
- 生成的 HTML 可以正常打开。
- 普通问题不会无意义地生成 UI。
- 计算器交互不需要额外 LLM 请求。
- 中文、数学公式和代码正确显示。
- 浏览器控制台没有未处理错误。
- 页面在深色和浅色模式下均可使用。
- 页面在窄窗口下能够正常阅读。
- 不依赖外部 CDN 时仍可正常渲染。
- Windows、Linux、macOS 的路径和浏览器打开机制具有兼容性。
- 生成内容无法突破安全边界。
- 连续渲染不会无意义地重复下载依赖。
- DSL 校验失败时不会生成空白页面并宣称成功。

对于 UI 生成质量，建立一套固定测试 Prompt，记录：

- UI 触发是否合理。
- DSL 生成成功率。
- 渲染成功率。
- 交互功能正确率。
- 信息完整性。
- 生成 Token 数。
- 渲染时间。
- 页面视觉质量。

尽量通过 Playwright 实际打开页面、操作组件、截图并检查效果，而不是仅确认 TypeScript 编译成功。

未实际测试的系统和 Harness 不得标记为已支持。

18. 性能与 Token Efficiency

本项目应特别关注生成 UI 的 Token 消耗。

使用 OpenUI Lang 的重要原因之一，是避免模型每次重复生成完整 HTML、CSS 和 JavaScript。

需要对比以下几种方案：

1. 直接生成完整 HTML。
2. 扩展 Markdown + 固定渲染器。
3. OpenUI Lang + OpenUI Renderer。
4. 标准组件 + 自定义沙箱应用的混合方案。

至少评估：

- Prompt Token 数。
- Completion Token 数。
- UI 生成耗时。
- 页面渲染耗时。
- 首次安装开销。
- 渲染器 Bundle 大小。
- 浏览器内存占用。
- DSL 生成错误率。
- 多轮修改的额外 Token 消耗。

不要为了节省生成 Token 而将整个组件库文档无条件加载到每一轮对话。

优先采用 Progressive Disclosure，按需读取组件说明和示例。

19. 开源项目与文档要求

README 应清楚说明：

- 这个项目是什么。
- 为什么需要 Intelligent UI Skill。
- 与 Answer Me With HTML 的区别。
- 与 OpenUI 的关系。
- 为什么不直接开发新的聊天客户端。
- 如何安装。
- 如何在 Claude Code、Codex 等 Agent 中使用。
- 当前支持哪些组件。
- 哪些能力已经实现。
- 哪些能力尚处于规划阶段。
- 用户数据如何处理。
- 如何贡献新的组件和示例。

提供英文 README 和中文 README。

建议在 README 中展示：

- 普通 Markdown 与 Intelligent UI 回答的对比。
- 交互式计算器示例。
- 技术架构图示例。
- 算法原理可视化示例。
- TUI 与浏览器并排使用的实际截图或录屏。

不要使用虚构的产品截图冒充已实现功能。

尊重所有上游项目许可证，保留必要的版权声明和署名，并说明本项目与上游项目的关系。

20. 开发执行要求

请作为负责该开源项目的资深全栈工程师和 Agent Infrastructure Engineer 完成开发。

现在开始执行，而不是仅提供项目规划。

工作顺序：

1. 检查当前仓库和运行环境。
2. 调研上述上游开源项目。
3. 创建上游代码复用分析文档。
4. 确定最小可行技术方案。
5. 实现 Phase 1。
6. 创建真实可运行的示例。
7. 执行自动化测试。
8. 检查浏览器渲染和交互效果。
9. 完善 README 和安装说明。
10. 总结已实现能力、实际测试结果、已知限制和下一阶段计划。

开发原则：

- 优先实际完成 MVP。
- 优先复用成熟的开源实现。
- 保持代码简洁、模块化、可维护。
- 避免过度工程化。
- 不编造第三方 API。
- 不使用空壳组件冒充已实现功能。
- 不将未测试功能标记为完成。
- 尊重上游许可证并保留必要署名。
- 遇到技术分歧时，优先通过小型原型验证，而不是仅做理论讨论。
- 默认自主处理非关键技术决策，并在文档中记录理由。
- 不要为了追求架构完整性而延迟最小可运行版本。
- 如果上游方案存在技术限制，明确说明限制并给出替代方案。
- 不要在未经验证的情况下重新开发上游已有的功能。

当前任务只要求优先完成 Phase 0 和 Phase 1，不要求一次性完成所有长期规划。

最终交付物应该是一个可以真实安装、运行和继续开发的开源项目，而不是一份架构设计文档。

项目的长期愿景：

让任何 AI Agent 都能够像 ChatGPT Intelligent UI 一样，根据问题自主生成真正有价值的交互式界面。

Answer Me With Intelligent UI

Make every agent answer with Intelligent UI.