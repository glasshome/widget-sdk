import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { widgetManifestSchema } from "@glasshome/widget-contract";
import { buildWidgets } from "./index";

// Inside the package, so the fixture resolves this SDK, ui and zod as a widget project would.
const tmpDir = mkdtempSync(join(import.meta.dir, ".published-manifest-test-"));

afterAll(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

let fixtureCount = 0;

function project(files: Record<string, string>): string {
  const root = join(tmpDir, `project-${fixtureCount++}`);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const probe = (dim: string) => `import { defineWidget, field } from "@glasshome/widget-sdk";
export default defineWidget({
  manifest: { name: "Probe", minSize: { w: 1, h: 1 }, maxSize: { w: 4, h: 4 }, capabilities: [] },
  settings: { dim: ${dim} },
  component: () => "probe",
});
`;

const readManifest = (outDir: string) =>
  widgetManifestSchema.parse(
    JSON.parse(readFileSync(join(outDir, "probe", "manifest.json"), "utf8")),
  );

describe("the published manifest", () => {
  test("the build writes dist/<w>/manifest.json from the definition and leaves src alone", async () => {
    const root = project({ "src/probe/index.tsx": probe("field.number({ default: 40 })") });
    const outDir = join(root, "dist");
    await buildWidgets({ root, outDir });

    const m = readManifest(outDir);
    expect(m.sdkVersion).toMatch(/^\^2\.\d+\.\d+$/);
    expect(m.schema).toMatchObject({ type: "object", properties: { dim: { type: "number" } } });
    expect(m.defaultConfig).toEqual({ dim: 40, configVersion: 1 });
    expect(m.configVersion).toBe(1);
    expect(existsSync(join(root, "src", "probe", ".schema-hash"))).toBe(false);
    expect(existsSync(join(root, "src", "probe", "manifest.json"))).toBe(false);
  });

  test("a folder with a manifest.json and no index.tsx is no widget", async () => {
    const root = project({
      "src/probe/manifest.json": JSON.stringify({
        name: "Probe",
        minSize: { w: 1, h: 1 },
        maxSize: { w: 4, h: 4 },
        sdkVersion: "^2.0.0",
      }),
      "src/probe/entry.tsx": probe("field.number({ default: 40 })"),
    });
    const outDir = join(root, "dist");
    await buildWidgets({ root, outDir });
    expect(existsSync(join(outDir, "probe", "manifest.json"))).toBe(false);
  });

  test("a settings change with no migrate step still builds; the Hub judges it", async () => {
    const root = project({ "src/probe/index.tsx": probe("field.number({ default: 40 })") });
    const outDir = join(root, "dist");
    await buildWidgets({ root, outDir });
    writeFileSync(join(root, "src", "probe", "index.tsx"), probe("field.text({})"));
    await buildWidgets({ root, outDir });

    const m = readManifest(outDir);
    expect(m.schema).toMatchObject({ properties: { dim: { type: "string" } } });
    expect(m.configVersion).toBe(1);
  });
});
