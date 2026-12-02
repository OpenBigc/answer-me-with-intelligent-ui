import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createParser } from "@openuidev/lang-core";
import { library } from "@openuidev/intelligent-ui-library";

/**
 * Reference formula for LLM inference VRAM & KV Cache estimation (GiB = 1024^3 bytes):
 *   weightsGB = paramsB * 1e9 * weightBytes / 2^30
 *   kvCacheGB = 2 * layers * kvHeads * headDim * seqLen * batch * kvBytes / 2^30
 */
function calcKvCacheGB(params: {
  layers: number;
  kvHeads: number;
  headDim: number;
  seqLen: number;
  batch: number;
  kvBytes: number;
}): number {
  const { layers, kvHeads, headDim, seqLen, batch, kvBytes } = params;
  return Number(
    ((2 * layers * kvHeads * headDim * seqLen * batch * kvBytes) / 1073741824).toFixed(2),
  );
}

function calcWeightsGB(paramsB: number, weightBytes: number): number {
  return Number(((paramsB * 1_000_000_000 * weightBytes) / 1073741824).toFixed(2));
}

describe("Case 4: LLM 9B 300K KV Cache Math", () => {
  it("computes accurate BF16, FP8, and INT4 KV cache sizes for 9B GQA @ 300K context", () => {
    const base = { layers: 36, kvHeads: 8, headDim: 128, seqLen: 300_000, batch: 1 };
    const bf16 = calcKvCacheGB({ ...base, kvBytes: 2 });
    const fp8 = calcKvCacheGB({ ...base, kvBytes: 1 });
    const int4 = calcKvCacheGB({ ...base, kvBytes: 0.5 });

    // 2 * 36 * 8 * 128 * 300000 * 1 * 2 / 1073741824 = 41.20... GiB
    expect(bf16).toBeCloseTo(41.2, 2);
    expect(fp8).toBeCloseTo(20.6, 2);
    expect(int4).toBeCloseTo(10.3, 2);
    expect(calcWeightsGB(9, 2)).toBeCloseTo(16.76, 2);
  });

  it("parses examples/calculators/llm-kv-cache.openui with accurate default constants and formulas", () => {
    const code = readFileSync(
      join(process.cwd(), "examples/calculators/llm-kv-cache.openui"),
      "utf8",
    );
    const parser = createParser(library.toJSONSchema());
    const parsed = parser.parse(code);
    expect(parsed.meta.errors).toEqual([]);
    expect(parsed.root).toBeTruthy();

    // Verify the exact default parameters and divisor (1073741824 = 2^30) are encoded in the DSL
    expect(code).toContain("$paramsB = 9");
    expect(code).toContain("$seqK = 300");
    expect(code).toContain("$layers = 36");
    expect(code).toContain("$kvHeads = 8");
    expect(code).toContain("$headDim = 128");
    expect(code).toContain("1073741824");
  });
});
