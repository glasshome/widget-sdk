import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "bun:test";
import { exportNames } from "@glasshome/widget-contract/sdk-floor";

const dist = resolve(import.meta.dir, "../dist/testing/index.js");

test("the testing entry serves readDefinition, so an author's test never imports ./host", () => {
  const names = exportNames(readFileSync(dist, "utf-8"), (spec) =>
    spec.startsWith(".") ? readFileSync(resolve(dist, "..", spec), "utf-8") : null,
  );
  expect([...(names ?? [])]).toContain("readDefinition");
  const types = readFileSync(resolve(dist, "../index.d.ts"), "utf-8");
  expect(types).toContain("readDefinition");
});
