import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { apiDiff, apiMembers, reach } from "./api-baseline";
import { HASS_SURFACE, SDK_2_SURFACE } from "./sdk-2-surface";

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

  test("a re-export reached two ways resolves to its declaration both times", () => {
    const live = apiMembers(
      { [OWNER]: "dist/index.d.ts" },
      dts({
        "dist/index.d.ts": 'export * from "./a";\nexport type { T } from "./t";',
        "dist/a.d.ts": 'export type { T as U } from "./t";',
        "dist/t.d.ts": "export interface T { one: string }",
      }),
    );
    expect(live.get(`${OWNER}#T.one`)?.text).toBe("one: string");
  });

  test("a const's own object type splits into members, its call signature stays on the const", () => {
    const live = entry(
      [
        "interface Parts { (props: P): Element; Head: typeof Head; Row?: typeof Row }",
        "export declare const W: Parts;",
        "export declare const S: { Section: typeof Section };",
        "export declare const N = 1;",
      ].join("\n"),
    );
    expect(live.get(`${OWNER}#W`)?.text).toBe("const W: Parts ; (props: P): Element");
    expect(live.get(`${OWNER}#W.Head`)).toEqual({ text: "Head: typeof Head", optional: false });
    expect(live.get(`${OWNER}#W.Row`)?.optional).toBe(true);
    expect(live.get(`${OWNER}#S.Section`)?.text).toBe("Section: typeof Section");
    expect([...live.keys()].some((key) => key.includes("(call)"))).toBe(false);
    expect(live.get(`${OWNER}#N`)?.text).toBe("const N = 1");
  });
});

describe("prop shapes", () => {
  const files = (props: string, head: string) => ({
    "dist/index.d.ts": [
      'import * as Anatomy from "./anatomy";',
      `interface WidgetProps { ${props} }`,
      'type Tone = "a" | "b";',
      "export declare const Widget: { (props: WidgetProps): void; Head: typeof Anatomy.WidgetHead };",
    ].join("\n"),
    "dist/anatomy.d.ts": [
      `interface HeadProps { ${head} }`,
      "export declare function WidgetHead(props: HeadProps): void;",
    ].join("\n"),
  });
  const shape = (props: string, head: string) =>
    apiMembers({ [OWNER]: "dist/index.d.ts" }, dts(files(props, head)));
  const BASE_PROPS = "title: string; tone?: Tone";
  const BASE_HEAD = "label: string; line?: string";

  test("an unexported props type, and one reached through a namespace import, is recorded member by member", () => {
    const live = shape(BASE_PROPS, BASE_HEAD);
    expect(live.get(`${OWNER}#Widget:WidgetProps.title`)).toEqual({
      text: "title: string",
      optional: false,
    });
    expect(live.get(`${OWNER}#Widget:WidgetProps.tone`)?.optional).toBe(true);
    expect(live.get(`${OWNER}#Widget:Tone`)?.text).toBe('type Tone = "a" | "b"');
    expect(live.get(`${OWNER}#Widget:WidgetHead`)?.text).toBe(
      "function WidgetHead(props: HeadProps): void",
    );
    expect(live.get(`${OWNER}#Widget:HeadProps.label`)?.text).toBe("label: string");
    expect([...live.keys()].some((key) => key.startsWith(`${OWNER}#Widget.WidgetProps`))).toBe(
      false,
    );
  });

  test("a removed prop and a changed prop type fail, an added optional prop passes", () => {
    const base = Object.fromEntries(shape(BASE_PROPS, BASE_HEAD));
    expect(apiDiff(base, shape(`${BASE_PROPS}; extra?: number`, BASE_HEAD), OWNER)).toEqual([]);
    expect(apiDiff(base, shape("tone?: Tone", BASE_HEAD), OWNER)).toEqual([
      { kind: "removed", key: `${OWNER}#Widget:WidgetProps.title` },
    ]);
    expect(apiDiff(base, shape("title: number; tone?: Tone", BASE_HEAD), OWNER)).toEqual([
      { kind: "changed", key: `${OWNER}#Widget:WidgetProps.title` },
    ]);
    expect(apiDiff(base, shape(BASE_PROPS, "label: number; line?: string"), OWNER)).toEqual([
      { kind: "changed", key: `${OWNER}#Widget:HeadProps.label` },
    ]);
    expect(apiDiff(base, shape(`${BASE_PROPS}; must: string`, BASE_HEAD), OWNER)).toEqual([
      { kind: "required-added", key: `${OWNER}#Widget:WidgetProps.must` },
    ]);
  });
});

describe("inline prop literals", () => {
  const part = (props: string) =>
    entry(`export declare function WidgetHead(props: { ${props} }, extra?: number): void;`);
  const base = Object.fromEntries(part("/** The label. */ label: string; line?: string"));

  test("a function's inline props literal splits into members and leaves the header", () => {
    const live = part("/** The label. */ label: string; line?: string");
    expect(live.get(`${OWNER}#WidgetHead`)?.text).toBe(
      "function WidgetHead(props: {…}, extra?: number): void",
    );
    expect(live.get(`${OWNER}#WidgetHead.(props).label`)).toEqual({
      text: "label: string",
      optional: false,
    });
    expect(live.get(`${OWNER}#WidgetHead.(props).line`)?.optional).toBe(true);
  });

  test("an added optional prop passes; a removed prop, a changed type and a new required prop fail", () => {
    expect(apiDiff(base, part("label: string; line?: string; tone?: string"), OWNER)).toEqual([]);
    expect(apiDiff(base, part("label: string"), OWNER)).toEqual([
      { kind: "removed", key: `${OWNER}#WidgetHead.(props).line` },
    ]);
    expect(apiDiff(base, part("label: number; line?: string"), OWNER)).toEqual([
      { kind: "changed", key: `${OWNER}#WidgetHead.(props).label` },
    ]);
    expect(apiDiff(base, part("label: string; line?: string; must: string"), OWNER)).toEqual([
      { kind: "required-added", key: `${OWNER}#WidgetHead.(props).must` },
    ]);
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

  test("a type re-exported from an owned package keeps its member keys under that package", () => {
    const live = reach(
      { [OWNER]: "dist/index.d.ts" },
      dts({
        ...files,
        "dist/index.d.ts": 'export type { MaterialTerms } from "@glasshome/ui/tokens";',
      }),
    );
    expect(live.get("@glasshome/ui/tokens#MaterialTerms.accent")?.text).toBe("accent: string");
  });
});

test("the baseline taken at the 2.0 cut freezes the SDK 2 surface and the types it reaches, ./host left out", () => {
  const baseline = JSON.parse(
    readFileSync(join(import.meta.dir, "..", "api-baseline.json"), "utf8"),
  );
  expect(baseline.versions).toEqual({
    "@glasshome/widget-sdk": "2.0.0",
    "@glasshome/ui": "2.0.1",
    "@glasshome/sync-layer": "1.0.0",
    "@glasshome/widget-contract": "1.0.0",
  });
  const keys = Object.keys(baseline.members);
  expect(keys.some((k) => k.startsWith("@glasshome/ui/tokens#MaterialTerms."))).toBe(true);
  expect(keys.some((k) => k.startsWith("@glasshome/widget-sdk/host"))).toBe(false);
  for (const name of SDK_2_SURFACE)
    expect(baseline.members).toHaveProperty([`@glasshome/widget-sdk#${name}`]);
  for (const name of HASS_SURFACE)
    expect(baseline.members).toHaveProperty([`@glasshome/widget-sdk/hass#${name}`]);
  const parts = (ns: string) =>
    keys
      .filter((k) => k.startsWith(`@glasshome/widget-sdk#${ns}.`))
      .map((k) => k.slice(k.indexOf(".") + 1).split(/[.(]/)[0])
      .filter((v, i, a) => a.indexOf(v) === i)
      .sort((a = "", b = "") => (a < b ? -1 : a > b ? 1 : 0));
  expect(parts("Widget")).toEqual([
    "Action",
    "Backdrop",
    "Camera",
    "Chip",
    "Choice",
    "Control",
    "Controls",
    "Head",
    "Hero",
    "Input",
    "Layer",
    "Meter",
    "SliderFill",
    "Slides",
  ]);
  expect(parts("Sheet")).toEqual(["Control", "Facts", "Row", "Section"]);
});
