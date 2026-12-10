import type { Component, ComponentProps } from "solid-js";
import { expectTypeOf, test } from "vitest";
import { type EntityView, Sheet, Widget } from "../../src/index";
import { SHEET_PARTS, WIDGET_PARTS } from "../../scripts/sdk-2-surface";

test("Widget carries exactly the pinned parts", () => {
  expectTypeOf<
    Exclude<keyof typeof Widget, keyof Component<Parameters<typeof Widget>[0]>>
  >().toEqualTypeOf<(typeof WIDGET_PARTS)[number]>();
});

test("Sheet carries exactly the pinned parts", () => {
  expectTypeOf<keyof typeof Sheet>().toEqualTypeOf<(typeof SHEET_PARTS)[number]>();
});

test("Widget.Camera takes a camera view, a transport and muted", () => {
  expectTypeOf<ComponentProps<typeof Widget.Camera>>().toMatchTypeOf<{
    entity: EntityView<"camera"> | undefined;
    via?: "webrtc" | "hls" | "image";
    muted?: boolean;
  }>();
});

test("parts take the widget's own class and the control row's layout flags", () => {
  expectTypeOf<ComponentProps<typeof Widget.Head>>().toHaveProperty("class");
  expectTypeOf<ComponentProps<typeof Widget.Hero>>().toHaveProperty("valueClass");
  expectTypeOf<ComponentProps<typeof Widget.Backdrop>>().toHaveProperty("class");
  expectTypeOf<ComponentProps<typeof Widget.Controls>>().toHaveProperty("wide");
  expectTypeOf<ComponentProps<typeof Widget.Controls>>().toHaveProperty("keep");
});
