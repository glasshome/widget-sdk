import { describe, expect, test } from "bun:test";
import { BY_MAJOR } from "@glasshome/widget-contract/widget-surface";
import { isWidgetExternal } from "./index";

describe("isWidgetExternal — parity with the host import map", () => {
  test("every host-provided module is external", () => {
    // test-change-ok: the SDK 2 list shrank by row 30
    for (const id of BY_MAJOR[2]) {
      expect(isWidgetExternal(id)).toBe(true);
    }
  });

  test("every module the SDK 2 guest serves is external", () => {
    expect(isWidgetExternal("@solidjs/web")).toBe(true);
    expect(isWidgetExternal("@solidjs/signals")).toBe(false);
  });

  test("SDK 1-only modules stay external for an SDK 2 build", () => {
    expect(isWidgetExternal("solid-js/store")).toBe(true);
  });

  test("specifiers the import map does not serve get bundled", () => {
    // Externalizing these shipped builds that 404'd at mount time.
    expect(isWidgetExternal("@glasshome/ui")).toBe(false);
    expect(isWidgetExternal("@glasshome/ui/tokens")).toBe(false);
  });
});
