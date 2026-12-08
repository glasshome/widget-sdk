import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "bun:test";
import { exportNames } from "@glasshome/widget-contract/sdk-floor";

const pkg = JSON.parse(readFileSync(resolve(import.meta.dir, "../package.json"), "utf-8")) as {
  exports: Record<string, unknown>;
};

test("the package serves the block 22 subpaths and no others", () => {
  expect(Object.keys(pkg.exports).sort()).toEqual([
    ".",
    "./deprecations",
    "./export-history",
    "./hass",
    "./host",
    "./package.json",
    "./tailwind-sources",
    "./testing",
    "./testing/tools",
    "./tsconfig",
  ]);
});

test("the camera chunk holds only the camera, so a sealed engine can swap the file for its seat", () => {
  const chunk = resolve(import.meta.dir, "../dist/media/camera-stream.js");
  const names = exportNames(readFileSync(chunk, "utf-8"), () => null);
  expect([...(names ?? [])].sort()).toEqual(["Camera", "CameraStream"]);
  const index = readFileSync(resolve(import.meta.dir, "../dist/index.js"), "utf-8");
  expect(index).toContain('from "./media/camera-stream.js"');
});
