import { render } from "@solidjs/testing-library";
import { type Accessor, createSignal, flush, type Signal } from "solid-js";
import { describe, expect, expectTypeOf, it } from "vitest";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import {
  type HostWidgetContext,
  WidgetCtx,
  type WidgetStateStore,
} from "../../src/framework/hooks/use-widget-context";
import { useWidget, type WidgetHandle } from "../../src/framework/hooks/use-widget";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function storeWith(seed: Record<string, unknown>): WidgetStateStore {
  const values = new Map(Object.entries(seed));
  const signals = new Map<string, Signal<number>>();
  const signalFor = (key: string) => {
    let signal = signals.get(key);
    if (!signal) {
      signal = createSignal(0);
      signals.set(key, signal);
    }
    return signal;
  };
  return {
    read: (key) => {
      signalFor(key)[0]();
      return values.get(key);
    },
    write(key, value) {
      values.set(key, value);
      signalFor(key)[1]((n) => n + 1);
      return { kind: "ok" };
    },
  };
}

function mount<T>(seed: Record<string, unknown>, body: (widget: WidgetHandle) => T): T {
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    state: storeWith(seed),
  };
  let made: { value: T } | undefined;
  function Body() {
    made = { value: body(useWidget()) };
    return null;
  }
  render(() => (
    <WidgetCtx value={ctx}>
      <Body />
    </WidgetCtx>
  ));
  if (!made) throw new Error("the body did not run");
  return made.value;
}

describe("useWidget().state", () => {
  it("guards a primitive fallback by its type, and an accept guard decides what reads and what writes", () => {
    const { n, rgb, setRgb } = mount({ n: "7" }, (widget) => {
      const [n] = widget.state("n", 0);
      const [rgb, setRgb] = widget.state("c", { r: 0 }, (s) =>
        isRecord(s) && typeof s.r === "number" ? { r: s.r } : undefined,
      );
      return { n, rgb, setRgb };
    });
    expect(n()).toBe(0);
    expect(setRgb({ r: Number.NaN })).toEqual({ kind: "value" });
    expect(setRgb({ r: 3 })).toEqual({ kind: "ok" });
    expect(setRgb((prev) => ({ r: prev.r + 1 }))).toEqual({ kind: "ok" });
    flush();
    expect(rgb()).toEqual({ r: 4 });
  });

  it("widens a primitive fallback and narrows only through an explicit type and accept", () => {
    const { thrown, tab, setTab, mode } = mount({}, (widget) => {
      let thrown: unknown;
      try {
        // @ts-expect-error an object fallback needs accept
        widget.state("o", { a: 1 });
      } catch (error) {
        thrown = error;
      }
      const [tab, setTab] = widget.state("tab", "today");
      const [mode] = widget.state<"day" | "week">("mode", "day", (s) =>
        s === "day" || s === "week" ? s : undefined,
      );
      return { thrown, tab, setTab, mode };
    });
    expect(String(thrown)).toMatch(/accept/);
    expect(setTab("week")).toEqual({ kind: "ok" });
    flush();
    expect(tab()).toBe("week");
    expectTypeOf(tab).toEqualTypeOf<Accessor<string>>();
    expect(mode()).toBe("day");
    expectTypeOf(mode).toEqualTypeOf<Accessor<"day" | "week">>();
  });

  it("reads a stored list of strings and refuses a list with anything else", () => {
    const { ids, names, setNames } = mount({ ids: ["a", 1], names: ["b"] }, (widget) => {
      const [ids] = widget.state("ids", []);
      const [names, setNames] = widget.state("names", []);
      return { ids, names, setNames };
    });
    expect(ids()).toEqual([]);
    expect(names()).toEqual(["b"]);
    expect(setNames(["c", "d"])).toEqual({ kind: "ok" });
    flush();
    expect(names()).toEqual(["c", "d"]);
    expectTypeOf(names).toEqualTypeOf<Accessor<readonly string[]>>();
  });

  it("guards a boolean and a string fallback by their types", () => {
    const { on, setOn, word } = mount({ on: "true", word: 3 }, (widget) => {
      const [on, setOn] = widget.state("on", false);
      const [word] = widget.state("word", "none");
      return { on, setOn, word };
    });
    expect(on()).toBe(false);
    expect(word()).toBe("none");
    expect(setOn(true)).toEqual({ kind: "ok" });
    flush();
    expect(on()).toBe(true);
  });
});
