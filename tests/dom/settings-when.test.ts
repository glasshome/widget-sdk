import { describe, expect, test, vi } from "vitest";
import { defineWidget } from "../../src/define-widget";
import { readDefinition } from "../../src/host";
import { type Field, field } from "../../src/framework/config";
import { conditionProblems } from "../../src/testing";

const manifest = { minSize: { w: 1, h: 1 }, maxSize: { w: 4, h: 4 } };

const def = readDefinition(
  defineWidget({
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
  }),
);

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
    const nested = readDefinition(
      defineWidget({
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
      }),
    );
    const stored = { outer: { on: false, n: 2, inner: { level: 50 } } };
    expect(nested.validate(stored)).toEqual({ ok: true, config: stored });
    expect(nested.validate({ outer: { ...stored.outer, n: 9 } })).toMatchObject({
      ok: false,
      issues: [{ path: ["outer", "n"] }],
    });
  });
});

describe("check sees only shown settings", () => {
  test("a hidden setting is gone from what check reads, so a rule on it never fires", () => {
    const seen = vi.fn((c: Record<string, unknown>) =>
      c.end !== undefined && Number(c.end) < Number(c.start)
        ? [{ field: "start", issue: "late" }]
        : [],
    );
    const ranged = readDefinition(
      defineWidget({
        manifest,
        settings: {
          timed: field.toggle({ title: "Timed" }),
          start: field.number({ title: "Start", default: 5, issues: { late: "Start after end." } }),
          end: field.number({ title: "End", default: 1, when: { key: "timed", eq: true } }),
        },
        check: (c) => seen(c) as never,
        component: () => null,
      }),
    );
    expect(ranged.validate({ timed: false, start: 5, end: 1 })).toMatchObject({ ok: true });
    expect(seen).toHaveBeenLastCalledWith({ timed: false, start: 5 });
    expect(ranged.validate({ timed: true, start: 5, end: 1 })).toMatchObject({
      ok: false,
      issues: [{ path: ["start"], message: "Start after end." }],
    });
  });
});

describe("a widget with a when this SDK cannot read", () => {
  test("loads, and the setting shows, so check sees it", () => {
    const future = readDefinition(
      defineWidget({
        manifest,
        settings: {
          s: field.toggle({ title: "S" }),
          a: field.text({ title: "A", when: { key: "s", empty: true } as never }),
        },
        check: (c) => (c.a === undefined ? [{ field: "a", issue: "unset" }] : []),
        component: () => null,
      }),
    );
    expect(future.validate({ s: false })).toMatchObject({ ok: false, issues: [{ path: ["a"] }] });
    expect(conditionProblems(future.schema)).toEqual([
      '"a" states a when node without exactly one of eq, oneOf, range, not, all, any',
    ]);
  });
});

// test-change-ok: the refusal moved from defineWidget to author time (the build and conditionProblems)
describe("the widget build refuses a condition that cannot hold", () => {
  const define = (settings: Parameters<typeof defineWidget>[0]["settings"]) => () => {
    const { schema } = readDefinition(defineWidget({ manifest, settings, component: () => null }));
    const problems = conditionProblems(schema);
    if (problems.length > 0) throw new Error(problems.map((p) => `settings: ${p}`).join("\n"));
  };

  test("a chain of more than 64 conditions fails", () => {
    const chain: Record<string, Field<boolean>> = { s0: field.toggle({ title: "0" }) };
    for (let i = 1; i < 70; i++)
      chain[`s${i}`] = field.toggle({
        title: String(i),
        when: { key: `s${i - 1}`, eq: false } as never,
      });
    expect(define(chain)).toThrow("a chain of more than 64 conditions");
  });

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

  test("a malformed or unknown condition fails, naming the setting", () => {
    const bad = (when: unknown) =>
      define({
        s: field.toggle({ title: "S" }),
        a: field.text({ title: "A", when: when as never }),
      });
    expect(bad({ key: "s", gt: 3 })).toThrow(
      'settings: "a" states a when node without exactly one of',
    );
    expect(bad({ key: "s", eq: true, range: { min: 1 } })).toThrow(
      '"a" states a when node without exactly one',
    );
    expect(bad(null)).toThrow('"a" states a when that is no condition object');
    expect(bad({ key: "s", oneOf: "x" })).toThrow('"a" states a when value of the wrong form');
    for (const key of [".s", "s[0]", "s/x"])
      expect(bad({ key, eq: true }), key).toThrow('"a" states a when key');
  });

  test("a condition past 16 levels or 256 nodes fails; a diamond of 30 settings passes", () => {
    let deep: unknown = { key: "s", eq: true };
    for (let i = 0; i < 16; i++) deep = { not: deep };
    expect(
      define({
        s: field.toggle({ title: "S" }),
        a: field.text({ title: "A", when: deep as never }),
      }),
    ).toThrow("deeper than 16 levels");
    const wide = { any: Array.from({ length: 256 }, () => ({ key: "s", eq: true })) };
    expect(
      define({
        s: field.toggle({ title: "S" }),
        a: field.text({ title: "A", when: wide as never }),
      }),
    ).toThrow("more than 256 nodes");
    const diamond: Record<string, Field<boolean>> = {
      s0: field.toggle({ title: "0", default: true }),
      s1: field.toggle({ title: "1", default: true }),
    };
    for (let i = 2; i < 30; i++)
      diamond[`s${i}`] = field.toggle({
        title: String(i),
        default: true,
        when: {
          all: [
            { key: `s${i - 1}`, eq: true },
            { key: `s${i - 2}`, eq: true },
          ],
        } as never,
      });
    const def = readDefinition(
      defineWidget({ manifest, settings: diamond, component: () => null }),
    );
    expect(conditionProblems(def.schema)).toEqual([]);
    expect(def.validate({ s0: false })).toMatchObject({ ok: true });
  });
});
