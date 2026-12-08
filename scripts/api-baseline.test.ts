import { describe, expect, test } from "bun:test";
import { apiDiff, apiMembers, reach } from "./api-baseline";

const OWNER = "@glasshome/widget-sdk";
const dts = (files: Record<string, string>) => (path: string) => files[path] ?? "";
const entry = (source: string) => apiMembers({ [OWNER]: "i.d.ts" }, dts({ "i.d.ts": source }));
const BASE =
  "export interface Ctx { a: string; b?: number }\nexport declare function f(x: string): void;";

describe("apiMembers", () => {
  test("an interface member gets its own key, text and optionality", () => {
    const live = entry(BASE);
    expect(live.get(`${OWNER}#Ctx.a`)).toEqual({ text: "a: string", optional: false });
    expect(live.get(`${OWNER}#Ctx.b`)).toEqual({ text: "b?: number", optional: true });
    expect(live.get(`${OWNER}#f`)).toEqual({
      text: "function f(x: string): void",
      optional: false,
    });
  });

  test("classes, enums and object type aliases split into members; private members stay out", () => {
    const live = entry(
      [
        "export declare class K { private x; y: number; static s(): void; get g(): string }",
        "export declare enum E { A = 1, B }",
        "export type L = { p: string; q?: number };",
        "export type U = string | number;",
      ].join("\n"),
    );
    expect([...live.keys()].sort()).toEqual(
      ["#E", "#E.A", "#E.B", "#K", "#K.g", "#K.static s", "#K.y", "#L", "#L.p", "#L.q", "#U"].map(
        (key) => `${OWNER}${key}`,
      ),
    );
    expect(live.get(`${OWNER}#U`)?.text).toBe("type U = string | number");
  });

  test("export lists, renames and star re-exports across files resolve to their declarations", () => {
    const live = apiMembers(
      { [OWNER]: "dist/index.d.ts" },
      dts({
        "dist/index.d.ts": 'export * from "./a";\nexport { Hidden as Shown } from "./b";',
        "dist/a.d.ts": "export interface A { one: string }",
        "dist/b.d.ts": "interface Hidden { two: number }\nexport { Hidden };",
      }),
    );
    expect(live.get(`${OWNER}#A.one`)?.text).toBe("one: string");
    expect(live.get(`${OWNER}#Shown.two`)?.text).toBe("two: number");
    expect(live.has(`${OWNER}#Hidden`)).toBe(false);
  });
});

describe("apiDiff", () => {
  const base = Object.fromEntries(entry(BASE));

  test("no change, an added optional member and a new export pass", () => {
    expect(apiDiff(base, entry(BASE), OWNER)).toEqual([]);
    const grown = entry(
      "export interface Ctx { a: string; b?: number; c?: boolean }\nexport declare function f(x: string): void;\nexport declare const extra: number;",
    );
    expect(apiDiff(base, grown, OWNER)).toEqual([]);
  });

  test("a removed export or member, a changed text and a new required member fail, sorted", () => {
    const broken = entry("export interface Ctx { a: number; d: string }");
    expect(apiDiff(base, broken, OWNER)).toEqual([
      { kind: "changed", key: `${OWNER}#Ctx.a` },
      { kind: "removed", key: `${OWNER}#Ctx.b` },
      { kind: "required-added", key: `${OWNER}#Ctx.d` },
      { kind: "removed", key: `${OWNER}#f` },
    ]);
  });

  test("only the owner's keys are compared", () => {
    const other = { ...base, "@glasshome/ui#Gone": { text: "interface Gone", optional: false } };
    expect(apiDiff(other, entry(BASE), OWNER)).toEqual([]);
    expect(apiDiff(other, entry(BASE), "@glasshome/ui")).toEqual([
      { kind: "removed", key: "@glasshome/ui#Gone" },
    ]);
  });
});

describe("reach", () => {
  const files = {
    "dist/index.d.ts":
      'import type { MaterialTerms } from "@glasshome/ui/tokens";\nexport interface Props { terms: MaterialTerms }',
    "node_modules/@glasshome/ui/package.json": JSON.stringify({
      exports: { "./tokens": { types: "./dist/tokens/index.d.ts" } },
    }),
    "node_modules/@glasshome/ui/dist/tokens/index.d.ts":
      "export interface MaterialTerms { accent: string }\nexport interface Unreached { z: number }",
  };

  test("a type a public type refers to keeps its member keys under the public specifier", () => {
    const live = reach({ [OWNER]: "dist/index.d.ts" }, dts(files));
    expect(live.get("@glasshome/ui/tokens#MaterialTerms.accent")).toEqual({
      text: "accent: string",
      optional: false,
    });
    expect(live.has("@glasshome/ui/tokens#Unreached")).toBe(false);
  });
});
