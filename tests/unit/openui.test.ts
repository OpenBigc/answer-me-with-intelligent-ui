import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  getOpenUIPrompt,
  listComponents,
  stripCodeFences,
  validateOpenUI,
} from "../../src/core/openui.js";

function collectExamples(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectExamples(full));
    } else if (entry.name.endsWith(".openui")) {
      results.push(full);
    }
  }
  return results;
}

describe("stripCodeFences", () => {
  it("strips openui-lang fenced code blocks", () => {
    const raw = "```openui-lang\nroot = Text(\"Hello\")\n```";
    expect(stripCodeFences(raw)).toBe('root = Text("Hello")');
  });

  it("leaves plain OpenUI Lang untouched", () => {
    const raw = 'root = Text("Hello")';
    expect(stripCodeFences(raw)).toBe(raw);
  });
});

describe("validateOpenUI", () => {
  it("validates a minimal valid OpenUI Lang program", () => {
    const res = validateOpenUI('root = Col([Title("Hello", "xl"), Text("World")])');
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.statementCount).toBe(1);
  });

  it("rejects empty input", () => {
    const res = validateOpenUI("   \n  ");
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it("reports unknown component names", () => {
    const res = validateOpenUI('root = FakeWidget("abc")');
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.message.includes("FakeWidget") || e.code === "unknown-component")).toBe(true);
  });

  it("validates all bundled examples/*.openui files", () => {
    const files = collectExamples(join(process.cwd(), "examples"));
    expect(files.length).toBeGreaterThanOrEqual(7);
    for (const file of files) {
      const code = readFileSync(file, "utf8");
      const res = validateOpenUI(code);
      expect(res.valid, `Expected ${file} to be valid, got: ${JSON.stringify(res.errors)}`).toBe(true);
    }
  });

  it("rejects unquoted non-ASCII object keys that would corrupt chart data", () => {
    const bad = validateOpenUI(
      'root = Col([Chart("bar", [{方案: "API", 费用: 100}], "方案", ["费用"])])',
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.code === "unquoted-non-ascii-key")).toBe(true);

    const good = validateOpenUI(
      'root = Col([Chart("bar", [{"方案": "API", "费用": 100}], "方案", ["费用"])])',
    );
    expect(good.valid).toBe(true);
  });

  it("warns when L2 HtmlView is used and flags external URLs", () => {
    const clean = validateOpenUI('root = Col([HtmlView("<div>hi</div>", 200, "Demo")])');
    expect(clean.valid).toBe(true);
    expect(clean.warnings.some((w) => w.code === "l2-htmlview-used")).toBe(true);
    expect(clean.warnings.some((w) => w.code === "l2-external-url-blocked")).toBe(false);

    const withCdn = validateOpenUI(
      'root = Col([HtmlView("<script src=\\"https://cdn.jsdelivr.net/npm/foo\\"></script>", 200)])',
    );
    expect(withCdn.valid).toBe(true);
    expect(withCdn.warnings.some((w) => w.code === "l2-external-url-blocked")).toBe(true);
  });
});

describe("listComponents & getOpenUIPrompt", () => {
  it("exposes intelligent-ui-library components", () => {
    const comps = listComponents();
    const allNames = comps.map((c) => c.name);
    expect(allNames.length).toBeGreaterThanOrEqual(40);
    expect(allNames).toContain("Chart");
    expect(allNames).toContain("Slider");
    expect(allNames).toContain("Svg");
    expect(allNames).toContain("Math");
    expect(allNames).toContain("Table");
  });

  it("generates non-empty prompt containing OpenUI Lang syntax and component signatures", () => {
    const prompt = getOpenUIPrompt();
    expect(prompt).toContain("Chart(");
    expect(prompt).toContain("Slider(");
    expect(prompt).toContain("Svg(");
  });
});
