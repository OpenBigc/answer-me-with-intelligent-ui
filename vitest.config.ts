import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      name: "virtual-amiui-renderer-assets-dev",
      resolveId(id) {
        if (id === "virtual:amiui-renderer-assets") return "\0virtual:amiui-renderer-assets";
      },
      load(id) {
        if (id === "\0virtual:amiui-renderer-assets") {
          return 'export const RENDERER_JS = ""; export const RENDERER_CSS = "";';
        }
      },
    },
  ],
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 15000,
  },
});
