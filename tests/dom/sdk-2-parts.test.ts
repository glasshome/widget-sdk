import { expect, test } from "vitest";
import { Sheet, Widget } from "@glasshome/widget-sdk";
import { SHEET_PARTS, WIDGET_PARTS } from "../../scripts/sdk-2-surface";

test("Widget and Sheet carry exactly the pinned parts at runtime", () => {
  expect(Object.keys(Widget).sort()).toEqual([...WIDGET_PARTS].sort());
  expect(Object.keys(Sheet).sort()).toEqual([...SHEET_PARTS].sort());
});
