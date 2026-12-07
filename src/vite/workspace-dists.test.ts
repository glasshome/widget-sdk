import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertWorkspaceDistsFresh } from "./workspace-dists";

const tmpDir = mkdtempSync(join(tmpdir(), "glasshome-workspace-dists-"));

afterAll(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

let fixtureCount = 0;
const BUILT = new Date("2026-12-01T10:00:00Z");
const BEFORE = new Date("2026-12-01T09:00:00Z");
const AFTER = new Date("2026-12-01T11:00:00Z");

function file(path: string, at: Date): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, "x");
  utimesSync(path, at, at);
}

/** A project whose SDK is a workspace checkout linked into node_modules, edited at `sourceAt`. */
function project(sourceAt: Date, linked = true): { root: string; sdkDir: string } {
  const root = join(tmpDir, `project-${fixtureCount++}`);
  const modules = join(root, "node_modules", "@glasshome");
  const sdkDir = linked ? join(root, "..", `sdk-${fixtureCount}`) : join(modules, "widget-sdk");
  mkdirSync(sdkDir, { recursive: true });
  writeFileSync(join(sdkDir, "package.json"), JSON.stringify({ name: "@glasshome/widget-sdk" }));
  file(join(sdkDir, "dist", "index.js"), BUILT);
  file(join(sdkDir, "src", "index.ts"), sourceAt);
  file(join(sdkDir, "src", "index.test.ts"), AFTER);
  if (linked) {
    mkdirSync(modules, { recursive: true });
    symlinkSync(sdkDir, join(modules, "widget-sdk"));
  }
  return { root, sdkDir };
}

describe("assertWorkspaceDistsFresh", () => {
  test("a workspace SDK edited after its build is refused, by path", () => {
    const { root, sdkDir } = project(AFTER);
    expect(() => assertWorkspaceDistsFresh(root, sdkDir)).toThrow(sdkDir);
  });

  test("a workspace SDK built after its last edit passes; a test file is no build input", () => {
    const { root, sdkDir } = project(BEFORE);
    expect(() => assertWorkspaceDistsFresh(root, sdkDir)).not.toThrow();
  });

  test("an installed SDK is never checked", () => {
    const { root, sdkDir } = project(AFTER, false);
    expect(() => assertWorkspaceDistsFresh(root, sdkDir)).not.toThrow();
  });
});
