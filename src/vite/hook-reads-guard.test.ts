import { describe, expect, test } from "bun:test";
import { assertHookReadsDeclared } from "./index";

const daylight = `import { useHome } from "@glasshome/widget-sdk"; const home = useHome(); home().daylight`;
const spaced = `import { Badge as p, useHome as pe, useService as O } from "@glasshome/widget-sdk";const h=pe();h().daylight.phase`;
const sunRead = [{ domain: "sun", access: "read" as const }];

describe("assertHookReadsDeclared", () => {
  test("useHome().daylight without a sun read fails the build and names the fix", () => {
    expect(() => assertHookReadsDeclared(daylight, [], "w")).toThrow(/sun\.sun/);
    expect(() => assertHookReadsDeclared(spaced, [], "area")).toThrow(
      /"area" reads useHome\(\)\.daylight, which reads sun\.sun[\s\S]*"domain": "sun", "access": "read"/,
    );
  });

  test("a destructured daylight is a read too", () => {
    for (const code of [
      `import{useHome as u}from"@glasshome/widget-sdk";const{daylight:d}=u()();`,
      `import { useHome } from "@glasshome/widget-sdk"; const { timeZone, daylight } = useHome()();`,
    ])
      expect(() => assertHookReadsDeclared(code, [], "w")).toThrow(/sun\.sun/);
  });

  test("a read of another domain does not cover it", () => {
    expect(() =>
      assertHookReadsDeclared(spaced, [{ domain: "sensor", access: "read" }], "area"),
    ).toThrow();
  });

  test("a namespace import is held to the same rule", () => {
    expect(() =>
      assertHookReadsDeclared(
        `import*as s from"@glasshome/widget-sdk";s.useHome()().daylight`,
        [],
        "area",
      ),
    ).toThrow();
  });

  test("a sun read, or sun control, passes", () => {
    expect(() => assertHookReadsDeclared(daylight, sunRead, "w")).not.toThrow();
    expect(() =>
      assertHookReadsDeclared(spaced, [{ domain: "sun", access: "control" }], "area"),
    ).not.toThrow();
  });

  test("the home's other facts need no grant", () => {
    expect(() =>
      assertHookReadsDeclared(
        `import { useHome } from "@glasshome/widget-sdk"; const home = useHome(); home().timeZone`,
        [],
        "w",
      ),
    ).not.toThrow();
  });

  test("a bundle without useHome needs nothing", () => {
    expect(() =>
      assertHookReadsDeclared(`import{Widget}from"@glasshome/widget-sdk";x.daylight`, [], "clock"),
    ).not.toThrow();
  });
});
