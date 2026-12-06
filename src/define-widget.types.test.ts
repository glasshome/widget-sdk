import { expectTypeOf, test } from "bun:test";
import type { BundledCatalog } from "@glasshome/widget-contract/i18n-format";
import type { JSX } from "@solidjs/web";
import type { defineWidget } from "./define-widget";
import { field, type Infer } from "./framework/config";
import type { WidgetDefinition, WidgetProps } from "./types";

const manifest = {
  name: "hello",
  minSize: { w: 1, h: 1 },
  maxSize: { w: 2, h: 2 },
  sdkVersion: "^2.0.0",
};

test("messages takes a plain locale JSON import as TypeScript sees it", () => {
  const typesOnly = (define: typeof defineWidget, en: Readonly<Record<string, string>>) =>
    define({ manifest, messages: en, component: () => null });
  expectTypeOf(typesOnly).toBeFunction();
  expectTypeOf<Readonly<Record<string, string>>>().toExtend<
    NonNullable<WidgetDefinition["messages"]>
  >();
  expectTypeOf<{ hi: string; "rooms.count": string }>().toExtend<
    NonNullable<WidgetDefinition["messages"]>
  >();
});

test("messages takes the bundled catalog the build compiles", () => {
  expectTypeOf<BundledCatalog>().toExtend<NonNullable<WidgetDefinition["messages"]>>();
});

test("messages refuses values that are not text", () => {
  const typesOnly = (define: typeof defineWidget) =>
    // @ts-expect-error a locale file holds only strings
    define({ manifest, messages: { hi: 1 }, component: () => null });
  expectTypeOf(typesOnly).toBeFunction();
});

const settings = { title: field.text({ title: "Title", default: "a" }) };

test("component returns JSX.Element and takes the config the settings infer", () => {
  expectTypeOf<
    Parameters<typeof defineWidget>[0]["component"]
  >().returns.toEqualTypeOf<JSX.Element>();
  expectTypeOf<WidgetProps<typeof settings>>().toEqualTypeOf<{ config: Infer<typeof settings> }>();
  const typed = (define: typeof defineWidget) =>
    define({
      manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 2, h: 2 } },
      settings,
      check: (config) => (config.title === "" ? [{ field: "title", issue: "empty" }] : []),
      component: (props) => {
        expectTypeOf(props.config.title).toBeString();
        return null;
      },
    });
  expectTypeOf(typed).toBeFunction();
});

test("the manifest refuses what the build derives", () => {
  const typesOnly = (define: typeof defineWidget) => {
    define({
      // @ts-expect-error sdkVersion is the build's
      manifest: { sdkVersion: "^2.0.0", minSize: { w: 1, h: 1 }, maxSize: { w: 2, h: 2 } },
      component: () => null,
    });
    define({
      // @ts-expect-error configVersion is the highest migrate key
      manifest: { configVersion: 2, minSize: { w: 1, h: 1 }, maxSize: { w: 2, h: 2 } },
      component: () => null,
    });
  };
  expectTypeOf(typesOnly).toBeFunction();
});

test("a config type is not a settings shape", () => {
  const typesOnly = (define: typeof defineWidget) =>
    // @ts-expect-error a type argument names a shape, not a config
    define<{ a: string }>({ manifest, component: () => null });
  expectTypeOf(typesOnly).toBeFunction();
});
