# Answer Me With Intelligent UI: install guide for AI agents

> This file is written for the AI agent that installs the project. A person can follow it too.

I want you to install **Answer Me With Intelligent UI** (`answer-me-with-intelligent-ui`) for me. Execute all the steps below autonomously. Do not ask me anything, except once in Step 1 if Node.js is missing or older than 20. Decide each point yourself with the defaults here, and tell me what you did in one report at the end.

OBJECTIVE: the `answer-me-with-intelligent-ui` skill is installed for the agent you are running in, and its bundled CLI (`amiui.mjs`) passes `doctor` and can render a standalone offline Intelligent UI page.

DONE WHEN: `node <skill dir>/scripts/amiui.mjs doctor` prints `[OK]` for Node.js, Intelligent UI Library, and Offline Renderer, and a verification `.html` page renders cleanly with `--no-open`.

## Rules

- Do not ask me questions. The only exception is Step 1: if Node.js is missing or older than 20, ask me once whether to install it, because nothing else can work without it.
- Prefer the zero-build skill installer (`npx -y skills add ...`) in Step 3. Do not clone or build the repository unless `npx` fails (fallback path in Step 3). The CLI (`scripts/amiui.mjs`) and offline renderer are already pre-bundled inside `skills/answer-me-with-intelligent-ui/`.
- Install into **one** skill location for your agent so the same skill is not loaded twice.
- Never delete an existing install unless updating it via the same install method (Step 2).
- Put the commands of one step in a single shell call, so I approve as few prompts as possible.

## TODO

- [ ] Check Node.js 20 or newer (offer to install it if missing or older)
- [ ] Check whether `answer-me-with-intelligent-ui` is already installed
- [ ] Install the skill for your agent
- [ ] Verify with `amiui.mjs doctor` and a `--no-open` test render
- [ ] Send the final report

## Step 1: Check Node.js

```bash
node --version
```

You need **v20 or newer**. If it is, go to Step 2.

If it is older or missing, show me the exact command for my system below and ask me once whether to run it. For `nvm`, also tell me that it adds lines to my shell profile.

| System | Command |
| :--- | :--- |
| macOS with Homebrew | `brew install node` |
| Windows | `winget install OpenJS.NodeJS.LTS` |
| Linux, or macOS without Homebrew | `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh \| bash`, then `. ~/.nvm/nvm.sh && nvm install --lts` |

- I agree: run the command, then run `node --version` again. If the shell does not find the new `node`, run `. ~/.nvm/nvm.sh` first, here and before `node` in later steps (`nvm`), or use `"C:\Program Files\nodejs\node.exe"` (Windows). If it still fails, stop and tell me what happened.
- I say no: stop here and tell me in one sentence, with the link https://nodejs.org/.

## Step 2: Check for an existing install

Check the standard global skill directories:

```bash
ls -d ~/.agents/skills/answer-me-with-intelligent-ui ~/.claude/skills/answer-me-with-intelligent-ui ~/.codex/skills/answer-me-with-intelligent-ui ~/.pi/agent/skills/answer-me-with-intelligent-ui 2>/dev/null
```

(On Windows PowerShell, check `$HOME\.agents\skills\answer-me-with-intelligent-ui`, `$HOME\.claude\skills\answer-me-with-intelligent-ui`, `$HOME\.codex\skills\answer-me-with-intelligent-ui`, `$HOME\.pi\agent\skills\answer-me-with-intelligent-ui`.)

Decide without asking:

- Nothing found: go to Step 3.
- Found in your agent's skill directory: update it with `npx -y skills update answer-me-with-intelligent-ui -y` (or re-run the Step 3 command), then go to Step 4.
- Found in another agent's skill directory only: keep it intact, do not remove it, and install for your agent in Step 3 (or if your agent already reads `~/.agents/skills`, skip Step 3 and go to Step 4).

## Step 3: Install

### Preferred: install via `skills` CLI (no clone, no build)

```bash
npx -y skills add OpenBigc/answer-me-with-intelligent-ui -g -y -a <your agent name>
```

You know which agent you are. Use the agent name documented by `npx -y skills add --help` (for example `claude-code`, `codex`, `cursor`, `opencode`, `gemini-cli`, `pi`).

- There is no npm package named `answer-me-with-intelligent-ui`: `npm install answer-me-with-intelligent-ui` will 404. Use the command above.
- If you pass `-a '*'` (all agents), lines like `Failed to install N - <agent>: <agent> does not support global skill installation` are expected for agents without global skill support. Step 4 decides whether the install works.

### Fallback: if `npx skills` is unavailable or does not recognize your agent

Clone the repository into a temporary folder and run the pre-bundled installer directly (no `pnpm install` or build needed):

```bash
git clone --depth 1 https://github.com/OpenBigc/answer-me-with-intelligent-ui.git /tmp/amiui-src && node /tmp/amiui-src/skills/answer-me-with-intelligent-ui/scripts/amiui.mjs install --target <agents|claude|codex|pi> && rm -rf /tmp/amiui-src
```

Pick `--target` matching your agent (`agents` for `~/.agents/skills`, `claude` for `~/.claude/skills`, `codex` for `~/.codex/skills`, `pi` for `~/.pi/agent/skills`), or pass `--dest <path>` for a custom skill directory. On Windows PowerShell, use `$env:TEMP\amiui-src` instead of `/tmp/amiui-src`.

## Step 4: Check that it works

Locate the installed skill directory, run `doctor`, and render a small offline verification page (with `--no-open` so no browser window pops up):

```bash
dir=$(ls -d ~/.agents/skills/answer-me-with-intelligent-ui ~/.claude/skills/answer-me-with-intelligent-ui ~/.codex/skills/answer-me-with-intelligent-ui ~/.pi/agent/skills/answer-me-with-intelligent-ui 2>/dev/null | head -1)
node "$dir/scripts/amiui.mjs" --version && node "$dir/scripts/amiui.mjs" doctor
```

Then verify an actual offline render with `--no-open`:

```bash
printf 'root = Col([Title("AMIUI Ready", "xl"), Text("Offline Intelligent UI verification passed."), Math("E = mc^2")])\n' | node "$dir/scripts/amiui.mjs" render --no-open --no-sidecar --title "AMIUI Install Check"
```

Confirm:
1. `--version` prints a version number (e.g. `0.1.0`).
2. `doctor` prints `[OK]` for Node.js, Intelligent UI Library (52 components), and Offline Renderer.
3. `render` outputs `Rendered: <path>.html` and exits `0`.

If a check fails, see Troubleshooting, try the fix once, and report what happened.

## Step 5: The final report

Send one concise message with these items:

1. **Installed location & method**: the exact skill directory path and whether it used `npx skills` or the fallback `amiui.mjs install`.
2. **Verification result**: `amiui.mjs --version`, `doctor` summary, and the path of the rendered verification `.html` page.
3. **Next step for the user**: whether they need to restart or start a new session for the skill to load (or "nothing" if already loaded).
4. **Optional tip (1 line)**: mention that if they want live-updating answers in a single browser tab instead of opening new tabs, they can run `node <skill dir>/scripts/amiui.mjs serve` (Browser Sidecar). Do not start it automatically.

## Troubleshooting

| Problem | Cause and fix |
| :--- | :--- |
| `node: command not found`, or Node older than 20 | Go back to Step 1 and offer to install Node.js 20+. |
| `npm install answer-me-with-intelligent-ui` returns 404 | There is no npm package. Use `npx -y skills add OpenBigc/answer-me-with-intelligent-ui` or the fallback installer in Step 3. |
| `npx` cannot reach the network or fails | Use the `git clone --depth 1` + `amiui.mjs install` fallback in Step 3, or report the network error with the README link. |
| `Failed to install N - <agent>: <agent> does not support global skill installation` | Not a failure when using `-a '*'`. If Step 4 passes `doctor` and `render`, the install works. |
| Skill not visible after install | Start a new session (or reload skills in your agent) so it picks up the newly installed `SKILL.md`. |
| Windows path / PowerShell quoting errors | Use `$HOME\.agents\skills\answer-me-with-intelligent-ui\scripts\amiui.mjs` and pass input via a temp `.openui` file instead of `printf \| ...`. |

EXECUTE NOW: complete the TODO list above to achieve: `amiui.mjs doctor` passes and `amiui.mjs render --no-open --no-sidecar` produces a valid standalone offline HTML page. Do not ask me anything except the Node.js question in Step 1; send the final report.
