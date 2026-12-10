import { expect, test } from "bun:test";
import pkg from "../package.json";

test("the SDK's runtime dependencies carry no build tooling", () => {
  expect(Object.keys(pkg.dependencies).sort()).toEqual([
    "@glasshome/widget-contract",
    "clsx",
    "hls.js",
    "tailwind-merge",
    "zod",
  ]);
});
