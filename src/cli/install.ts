import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type SkillTarget = "agents" | "claude" | "codex" | "pi";

export interface InstallResult {
  target: SkillTarget | "custom";
  sourceDir: string;
  destDir: string;
  overwritten: boolean;
}

const SKILL_NAME = "answer-me-with-intelligent-ui";

export function resolveSkillSourceDir(cwd = process.cwd()): string {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(cwd, "skills", SKILL_NAME),
    resolve(__dirname, "..", "..", "skills", SKILL_NAME),
    resolve(__dirname, "..", "skills", SKILL_NAME),
    // When running directly from skills/answer-me-with-intelligent-ui/scripts/amiui.mjs
    resolve(__dirname, ".."),
  ];

  for (const dir of candidates) {
    if (existsSync(join(dir, "SKILL.md")) && existsSync(join(dir, "references"))) {
      return dir;
    }
  }

  throw new Error(
    `Could not locate the "${SKILL_NAME}" skill folder (expected SKILL.md and references/).`,
  );
}

export function resolveTargetDir(target: SkillTarget, home = homedir()): string {
  switch (target) {
    case "agents":
      return join(home, ".agents", "skills", SKILL_NAME);
    case "claude":
      return join(home, ".claude", "skills", SKILL_NAME);
    case "codex":
      return join(home, ".codex", "skills", SKILL_NAME);
    case "pi":
      return join(home, ".pi", "agent", "skills", SKILL_NAME);
  }
}

export function installSkill(options: {
  target?: SkillTarget;
  dest?: string;
  home?: string;
  cwd?: string;
}): InstallResult {
  const sourceDir = resolveSkillSourceDir(options.cwd);
  const destDir = options.dest
    ? resolve(options.dest)
    : resolveTargetDir(options.target ?? "agents", options.home);

  if (resolve(sourceDir) === resolve(destDir)) {
    throw new Error(`Source and destination directories are identical: ${destDir}`);
  }

  const overwritten = existsSync(destDir);
  if (overwritten) {
    rmSync(destDir, { recursive: true, force: true });
  }

  mkdirSync(dirname(destDir), { recursive: true });
  cpSync(sourceDir, destDir, { recursive: true });

  return {
    target: options.dest ? "custom" : (options.target ?? "agents"),
    sourceDir,
    destDir,
    overwritten,
  };
}
