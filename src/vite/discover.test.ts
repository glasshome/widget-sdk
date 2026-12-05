import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateRegistry } from "./discover";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("generateRegistry", () => {
  test("a local entry keeps the version its manifest declares", () => {
    const root = mkdtempSync(join(tmpdir(), "registry-"));
    dirs.push(root);
    const src = join(root, "src");
    mkdirSync(join(src, "clock"), { recursive: true });
    writeFileSync(
      join(src, "clock", "manifest.json"),
      JSON.stringify({
        name: "Clock",
        version: "1.2.3",
        minSize: { w: 1, h: 1 },
        maxSize: { w: 2, h: 2 },
        sdkVersion: "^2.0.0",
        capabilities: [],
      }),
    );
    const out = join(root, "dist");
    generateRegistry(src, out);
    const registry = JSON.parse(readFileSync(join(out, "registry.json"), "utf8"));
    expect(registry.widgets[0]).toMatchObject({ version: "1.2.3", bundleUrl: "./clock.js" });
  });
});
