import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { expect, test } from "bun:test";
import { exportNames } from "@glasshome/widget-contract/sdk-floor";
import { HASS_SURFACE } from "./sdk-2-surface";

const entry = resolve(import.meta.dir, "../dist/hass/index.js");

test("widget-sdk/hass serves useHass and hassField", () => {
  const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf-8") : null);
  const names = exportNames(readFileSync(entry, "utf-8"), (spec) =>
    read(resolve(dirname(entry), spec)),
  );
  expect([...(names ?? [])].sort()).toEqual([...HASS_SURFACE].sort());
});
