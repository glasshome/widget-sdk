import { resolve } from "node:path";
import { expect, test } from "bun:test";
import { scanPackage } from "./export-names";

const names = new Set(scanPackage(resolve(import.meta.dir, "..")) ?? []);

test("the raw store is off the entry", () => {
  for (const gone of ["state", "useStore"]) expect(names.has(gone)).toBe(false);
  expect(names.has("useEntities")).toBe(true);
});
