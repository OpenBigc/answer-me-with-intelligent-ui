import { createParser } from "@openuidev/lang-core";
import { library, componentGroups, promptOptions } from "@openuidev/intelligent-ui-library";

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  line?: number;
  statementId?: string;
  component?: string;
}

export interface ValidationResult {
  valid: boolean;
  statementCount: number;
  incomplete: boolean;
  hasRoot: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  unresolved: string[];
}

let cachedParser: ReturnType<typeof createParser> | null = null;

function getParser() {
  if (!cachedParser) {
    cachedParser = createParser(library.toJSONSchema());
  }
  return cachedParser;
}

/**
 * Strip optional markdown code fences (e.g. ```openui-lang ... ```) so agents
 * that accidentally wrap their DSL still parse cleanly when desired.
 */
export function stripCodeFences(input: string): string {
  const trimmed = input.trim();
  const fenceMatch = trimmed.match(/^```(?:openui(?:-lang)?|lang|ui)?\r?\n([\s\S]*?)\r?\n```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export function validateOpenUI(rawInput: string): ValidationResult {
  const code = stripCodeFences(rawInput);
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!code) {
    errors.push({
      severity: "error",
      code: "empty-input",
      message: "OpenUI Lang input is empty. Provide at least a `root = Col([...])` statement.",
    });
    return {
      valid: false,
      statementCount: 0,
      incomplete: true,
      hasRoot: false,
      errors,
      warnings,
      unresolved: [],
    };
  }

  const parser = getParser();
  const parsed = parser.parse(code);
  const hasRoot = Boolean(parsed.root);
  const incomplete = Boolean(parsed.meta.incomplete);
  const unresolved = parsed.meta.unresolved ?? [];

  for (const err of parsed.meta.errors ?? []) {
    errors.push({
      severity: "error",
      code: err.code || "parse-error",
      message: err.message,
      statementId: err.statementId,
      component: err.component,
    });
  }

  if (!hasRoot && !errors.some((e) => e.code === "no-root")) {
    errors.push({
      severity: "error",
      code: "no-root",
      message: "No valid `root = Col([...])` entry point found in OpenUI Lang program.",
    });
  }

  if (incomplete) {
    errors.push({
      severity: "error",
      code: "incomplete-program",
      message:
        "OpenUI Lang program appears incomplete (unclosed string, bracket, or parenthesis).",
    });
  }

  for (const name of unresolved) {
    errors.push({
      severity: "error",
      code: "unresolved-reference",
      message: `Unresolved identifier "${name}". Every referenced identifier must be defined, and component arguments must be positional (not named with \`key: value\`).`,
    });
  }

  // Warn if HtmlView is used (L2 sandbox) so agents/users are aware
  if (/\bHtmlView\s*\(/.test(code)) {
    warnings.push({
      severity: "warning",
      code: "l2-htmlview-used",
      message:
        "Program uses L2 sandboxed `HtmlView(...)`. Ensure L1 components/Svg cannot fulfill this need and keep inline HTML self-contained.",
    });
  }

  return {
    valid: errors.length === 0,
    statementCount: parsed.meta.statementCount ?? 0,
    incomplete,
    hasRoot,
    errors,
    warnings,
    unresolved,
  };
}

export interface ComponentInfo {
  name: string;
  group: string;
  description: string;
}

export function listComponents(): ComponentInfo[] {
  const groupByComp = new Map<string, string>();
  for (const group of componentGroups) {
    for (const compName of group.components) {
      groupByComp.set(compName, group.name);
    }
  }

  return Object.entries(library.components).map(([name, def]) => ({
    name,
    group: groupByComp.get(name) ?? "Other",
    description: def.description ?? "",
  }));
}

export function getOpenUIPrompt(): string {
  return library.prompt(promptOptions);
}
