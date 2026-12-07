import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "bun:test";
import { scanPackage } from "./export-names";
import { HASS_SURFACE, SDK_2_REMOVED, SDK_2_SURFACE } from "./sdk-2-surface";

const pkgDir = resolve(import.meta.dir, "..");
const history: Record<string, string[]> = JSON.parse(
  readFileSync(resolve(pkgDir, "dist/export-history.json"), "utf-8"),
);
const sdk1 = history["1.36.1"] ?? [];

test("the SDK 2 surface is 16 names and ./hass serves 2", () => {
  expect(SDK_2_SURFACE).toHaveLength(16);
  expect(new Set(SDK_2_SURFACE).size).toBe(16);
  expect(HASS_SURFACE).toEqual(["hassField", "useHass"]);
});

test("the removed list is every SDK 1 name the surface drops", () => {
  expect(SDK_2_REMOVED).toEqual(sdk1.filter((n) => !SDK_2_SURFACE.includes(n)).sort());
  expect(SDK_2_REMOVED).toHaveLength(148);
});

test("a name born and gone within 2.0 is on neither list", () => {
  for (const bornAndGone of [
    "isOn",
    "isLive",
    "byKind",
    "useAreas",
    "ResponsiveDialogHead",
    "hass",
    "GestureHandlers",
  ]) {
    expect(SDK_2_SURFACE).not.toContain(bornAndGone);
    expect(SDK_2_REMOVED).not.toContain(bornAndGone);
  }
});

test("the built entry serves exactly the SDK 2 surface", () => {
  expect([...(scanPackage(pkgDir) ?? [])].sort()).toEqual([...SDK_2_SURFACE].sort());
  expect(history["2.0.0"]).toEqual([...SDK_2_SURFACE].sort());
});
