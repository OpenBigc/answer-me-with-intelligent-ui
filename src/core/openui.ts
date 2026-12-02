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

  // Detect unquoted non-ASCII object keys (e.g. `{方案: "A"}`), which @openuidev/lang-core's
  // ASCII-only lexer silently corrupts into `{"?": ...}` and causes blank charts/tables.
  const unquotedNonAsciiKey = code.match(/[{,]\s*([^\x00-\x7F][^\s:{},"']*)\s*:/);
  if (unquotedNonAsciiKey) {
    errors.push({
      severity: "error",
      code: "unquoted-non-ascii-key",
      message: `Unquoted non-ASCII object key "${unquotedNonAsciiKey[1]}" is not supported by OpenUI Lang's lexer. Quote non-ASCII keys (e.g. {"${unquotedNonAsciiKey[1]}": ...}) or use ASCII keys.`,
    });
  }

  // Warn if HtmlView is used (L2 sandbox) and flag external CDN/network references
  if (/\bHtmlView\s*\(/.test(code)) {
    warnings.push({
      severity: "warning",
      code: "l2-htmlview-used",
      message:
        "Program uses L2 sandboxed `HtmlView(...)`. Runs inside an offline isolated iframe (`sandbox='allow-scripts'`, `connect-src 'none'`).",
    });

    if (/https?:\/\/[^\s"'<>]+/i.test(code)) {
      warnings.push({
        severity: "warning",
        code: "l2-external-url-blocked",
        message:
          "External URL detected alongside `HtmlView(...)`. AMIUI's L2 sandbox blocks all external scripts, stylesheets, and network requests (`connect-src 'none'`); inline all JS/CSS for 100% offline execution.",
      });
    }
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
