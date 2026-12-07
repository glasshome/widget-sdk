import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverWidgets, generateRegistry } from "./discover";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("generateRegistry", () => {
  test("an entry is the widget's published manifest with its bundle beside it", () => {
    const root = mkdtempSync(join(tmpdir(), "registry-"));
    dirs.push(root);
    const src = join(root, "src");
    const out = join(root, "dist");
    mkdirSync(join(src, "clock"), { recursive: true });
    writeFileSync(join(src, "clock", "index.tsx"), "export default {};\n");
    mkdirSync(join(out, "clock"), { recursive: true });
    writeFileSync(
      join(out, "clock", "manifest.json"),
      JSON.stringify({
        name: "Clock",
        minSize: { w: 1, h: 1 },
        maxSize: { w: 2, h: 2 },
        sdkVersion: "^2.0.0",
        capabilities: [],
      }),
    );
    generateRegistry(src, out);
    const registry = JSON.parse(readFileSync(join(out, "registry.json"), "utf8"));
    expect(registry.widgets).toEqual([
      {
        name: "Clock",
        minSize: { w: 1, h: 1 },
        maxSize: { w: 2, h: 2 },
        sdkVersion: "^2.0.0",
        capabilities: [],
        bundleUrl: "./clock.js",
      },
    ]);
  });
});

describe("discoverWidgets", () => {
  test("a widget is src/<w>/index.tsx; common and _ folders are shared code", () => {
    const root = mkdtempSync(join(tmpdir(), "discover-"));
    dirs.push(root);
    for (const dir of ["clock", "common", "_art", "notes"]) mkdirSync(join(root, dir));
    for (const dir of ["clock", "common", "_art"]) writeFileSync(join(root, dir, "index.tsx"), "");
    writeFileSync(join(root, "notes", "manifest.json"), "{}");
    expect(discoverWidgets(root).map((w) => w.name)).toEqual(["clock"]);
  });
});
