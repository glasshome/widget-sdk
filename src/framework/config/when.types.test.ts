import { expectTypeOf, test } from "bun:test";
import type { defineWidget } from "../../define-widget";
import { readDefinition } from "../../host/read-definition";
import type { WidgetDefinition } from "../../types";
import { type Field, field } from "./index";

const manifest = { name: "w", minSize: { w: 1, h: 1 }, maxSize: { w: 2, h: 2 } };
type Define = typeof defineWidget;

test("a when names a setting of the shape, nested ones by dotted path, with a value it can hold", () => {
  const typesOnly = (define: Define) =>
    define({
      manifest,
      settings: {
        style: field.choice(["digital", "analog"], { title: "Style", default: "digital" }),
        count: field.number({ title: "Count", default: 1 }),
        layout: field.text({ title: "Layout", when: { key: "style", eq: "digital" } }),
        analog: field.group(
          {
            border: field.toggle({ title: "Border" }),
            ticks: field.toggle({ title: "Ticks", when: { key: "analog.border", eq: true } }),
          },
          { when: { not: { key: "style", oneOf: ["digital"] } } },
        ),
        gap: field.number({
          title: "Gap",
          when: {
            any: [
              { key: "count", range: { min: 2 } },
              { all: [{ key: "analog.border", eq: false }] },
            ],
          },
        }),
      },
      component: () => null,
    });
  expectTypeOf(typesOnly).toBeFunction();
});

test("a when naming a missing setting, a value it never holds or a range on text fails to compile", () => {
  const style = field.choice(["digital", "analog"], { title: "Style", default: "digital" });
  const missing = (define: Define) =>
    define({
      manifest,
      // @ts-expect-error "styl" is no setting
      settings: { style, layout: field.text({ title: "L", when: { key: "styl", eq: "digital" } }) },
      component: () => null,
    });
  const wrongValue = (define: Define) =>
    define({
      manifest,
      // @ts-expect-error style never holds "square"
      settings: { style, layout: field.text({ title: "L", when: { key: "style", eq: "square" } }) },
      component: () => null,
    });
  const rangeOnText = (define: Define) =>
    define({
      manifest,
      // @ts-expect-error a range reads a number
      settings: {
        style,
        layout: field.text({ title: "L", when: { key: "style", range: { min: 1 } } }),
      },
      component: () => null,
    });
  const nestedMissing = (define: Define) =>
    define({
      manifest,
      // @ts-expect-error a group's own condition names a missing setting too
      settings: {
        style,
        g: field.group({ x: field.toggle({ title: "X", when: { key: "nope", eq: true } }) }),
      },
      component: () => null,
    });
  expectTypeOf(missing).toBeFunction();
  expectTypeOf(wrongValue).toBeFunction();
  expectTypeOf(rangeOnText).toBeFunction();
  expectTypeOf(nestedMissing).toBeFunction();
});

test("a field with a when cannot be a list item", () => {
  const item = field.text({ title: "T", when: { key: "x", eq: "y" } });
  // @ts-expect-error a list item shows with its list
  const list = field.list(item, { title: "L", max: 2 });
  expectTypeOf(list).toBeObject();
});

test("a field typed by hand as Field<T> takes a when and opts out of its own compile-time check", () => {
  const typed: Field<string> = field.text({
    title: "T",
    default: "x",
    when: { key: "style", eq: "digital" },
  });
  const shape = (define: Define) =>
    define({
      manifest,
      settings: {
        style: field.choice(["digital", "analog"], { title: "S", default: "digital" }),
        typed,
      },
      component: () => null,
    });
  expectTypeOf(shape).toBeFunction();
});

test("check reads a conditioned setting as possibly missing, inside groups too", () => {
  const typesOnly = (define: Define) =>
    define({
      manifest,
      settings: {
        style: field.choice(["digital", "analog"], { title: "S", default: "digital" }),
        layout: field.text({ title: "L", default: "auto", when: { key: "style", eq: "digital" } }),
        g: field.group({
          on: field.toggle({ title: "On" }),
          n: field.number({ title: "N", default: 1, when: { key: "g.on", eq: true } }),
        }),
      },
      check: (c) => {
        expectTypeOf(c.style).toEqualTypeOf<"digital" | "analog">();
        expectTypeOf(c.layout).toEqualTypeOf<string | undefined>();
        expectTypeOf(c.g.on).toEqualTypeOf<boolean>();
        expectTypeOf(c.g.n).toEqualTypeOf<number | undefined>();
        return [];
      },
      component: () => null,
    });
  expectTypeOf(typesOnly).toBeFunction();
});

test("check reads a hand-typed Field<T> as possibly missing, since it may carry a when", () => {
  const end: Field<number> = field.number({
    title: "End",
    default: 1,
    when: { key: "timed", eq: true },
  });
  const typesOnly = (define: Define) =>
    define({
      manifest,
      settings: { timed: field.toggle({ title: "Timed" }), end },
      check: (c) => {
        expectTypeOf(c.end).toEqualTypeOf<number | undefined>();
        // @ts-expect-error end may be hidden, so it may be missing
        c.end.toFixed();
        return [];
      },
      component: () => null,
    });
  expectTypeOf(typesOnly).toBeFunction();
});

test("a definition fits WidgetDefinition<C>, through which check cannot be called", () => {
  const typesOnly = (define: Define) => {
    const settings = { a: field.number({ title: "A", default: 1 }) };
    const def = define({ manifest, settings, check: () => [], component: () => null });
    const held: WidgetDefinition<{ a: number }> = def;
    const register = <C>(definition: WidgetDefinition<C>) => readDefinition(definition).manifest;
    register(def);
    // @ts-expect-error a reader of WidgetDefinition<C> cannot hand check a config
    readDefinition(held).check?.({ a: 1 });
    return held;
  };
  expectTypeOf(typesOnly).toBeFunction();
});
