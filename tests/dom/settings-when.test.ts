import { describe, expect, test } from "vitest";
import { defineWidget } from "../../src/define-widget";
import { field } from "../../src/framework/config";

const manifest = { minSize: { w: 1, h: 1 }, maxSize: { w: 4, h: 4 } };

const def = defineWidget({
  manifest,
  settings: {
    style: field.choice(["digital", "analog"], { title: "Style", default: "digital" }),
    label: field.text({
      title: "Label",
      when: { key: "style", eq: "digital" },
      issues: { empty: "Name the clock." },
    }),
    analog: field.group(
      {
        border: field.toggle({ title: "Border" }),
        size: field.number({ title: "Size", min: 1, max: 5, default: 3 }),
      },
      { title: "Analog", when: { key: "style", eq: "analog" } },
    ),
  },
  check: (c) => (c.label ? [] : [{ field: "label", issue: "empty" }]),
  component: () => null,
});

describe("hidden settings", () => {
  test("check never reports a hidden setting, and still reports it once shown", () => {
    expect(def.validate({ style: "analog" })).toMatchObject({ ok: true });
    expect(def.validate({ style: "digital" })).toEqual({
      ok: false,
      issues: [{ path: ["label"], message: "Name the clock." }],
    });
  });

  test("a hidden setting keeps its stored value through save, even one its field would refuse", () => {
    const stored = { style: "digital", label: "Hall", analog: { border: true, size: 99 } };
    expect(def.validate(stored)).toEqual({ ok: true, config: stored });
    expect(def.validate({ ...stored, style: "analog" })).toMatchObject({
      ok: false,
      issues: [{ path: ["analog", "size"] }],
    });
  });

  test("a hidden group inside a shown one keeps its value and the shown siblings are still checked", () => {
    const nested = defineWidget({
      manifest,
      settings: {
        outer: field.group({
          on: field.toggle({ title: "On" }),
          n: field.number({ title: "N", max: 5, default: 1 }),
          inner: field.group(
            { level: field.number({ title: "Level", max: 10, default: 1 }) },
            { when: { key: "outer.on", eq: true } },
          ),
        }),
      },
      component: () => null,
    });
    const stored = { outer: { on: false, n: 2, inner: { level: 50 } } };
    expect(nested.validate(stored)).toEqual({ ok: true, config: stored });
    expect(nested.validate({ outer: { ...stored.outer, n: 9 } })).toMatchObject({
      ok: false,
      issues: [{ path: ["outer", "n"] }],
    });
  });
});

describe("defineWidget refuses a condition that cannot hold", () => {
  const define = (settings: Parameters<typeof defineWidget>[0]["settings"]) => () =>
    defineWidget({ manifest, settings, component: () => null });

  test("a key that names no setting fails, naming the key and the setting", () => {
    expect(
      define({ a: field.text({ title: "A", when: { key: "missing", eq: "x" } as never }) }),
    ).toThrow('settings: "a" shows when "missing", which names no setting');
    expect(
      define({
        g: field.group({ b: field.toggle({ title: "B" }) }),
        a: field.text({ title: "A", when: { all: [{ key: "g.c", eq: true }] } as never }),
      }),
    ).toThrow('"g.c", which names no setting');
  });

  test("a value the setting never holds fails", () => {
    expect(
      define({
        s: field.choice(["x", "y"], { title: "S", default: "x" }),
        a: field.text({ title: "A", when: { key: "s", oneOf: ["x", "z"] } as never }),
      }),
    ).toThrow('"s" is "z", which it never holds');
  });

  test("a condition that waits on itself fails", () => {
    expect(
      define({
        a: field.toggle({ title: "A", when: { key: "b", eq: true } as never }),
        b: field.toggle({ title: "B", when: { key: "a", eq: true } as never }),
      }),
    ).toThrow("loop");
    expect(
      define({
        g: field.group(
          { on: field.toggle({ title: "On" }) },
          { when: { key: "g.on", eq: true } as never },
        ),
      }),
    ).toThrow("loop");
  });

  test("a when inside a list item or a variant fails", () => {
    expect(
      define({
        mode: field.variants(
          "kind",
          { a: { x: field.toggle({ title: "X", when: { key: "y", eq: true } as never }) } },
          { title: "Mode" },
        ),
      }),
    ).toThrow('a field inside "mode" states when');
  });
});
