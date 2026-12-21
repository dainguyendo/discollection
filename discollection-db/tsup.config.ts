import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    schema: "src/schema.ts",
  },
  outDir: "dist",
  format: ["esm"],
  target: "node22",
  platform: "node",
  clean: true,
  sourcemap: true,
  // TypeScript 7 has no compiler API for tsup's dts build, so tsc emits the declarations.
  dts: false,
  onSuccess: "tsc -p tsconfig.build.json",
  splitting: false,
  minify: false,
  treeshake: true,
});
