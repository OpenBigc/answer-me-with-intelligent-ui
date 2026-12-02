import { describe, expect, it } from "vitest";
import { AMIUI_HTMLVIEW_CSP, buildSandboxedSrcDoc } from "../../src/renderer/amiui-library.js";

describe("L2 HtmlView sandbox hardening", () => {
  it("enforces zero-network offline CSP inside the iframe", () => {
    expect(AMIUI_HTMLVIEW_CSP).toContain("default-src 'none'");
    expect(AMIUI_HTMLVIEW_CSP).toContain("connect-src 'none'");
    expect(AMIUI_HTMLVIEW_CSP).toContain("frame-src 'none'");
    expect(AMIUI_HTMLVIEW_CSP).toContain("form-action 'none'");
    expect(AMIUI_HTMLVIEW_CSP).not.toContain("cdn.jsdelivr.net");
    expect(AMIUI_HTMLVIEW_CSP).not.toContain("unpkg.com");
    expect(AMIUI_HTMLVIEW_CSP).not.toContain("fonts.googleapis.com");
  });

  it("embeds the strict CSP and color scheme in generated srcDoc", () => {
    const doc = buildSandboxedSrcDoc("<canvas id='c'></canvas>", "dark");
    expect(doc).toContain(`content="${AMIUI_HTMLVIEW_CSP}"`);
    expect(doc).toContain("color-scheme:dark");
    expect(doc).toContain("<canvas id='c'></canvas>");
  });
});
