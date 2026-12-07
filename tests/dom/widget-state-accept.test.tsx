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
import { stateRefused } from "../../src/framework/hooks/use-widget-state";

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

function mount<T>(
  seed: Record<string, unknown>,
  body: (widget: WidgetHandle) => T,
  ctx: HostWidgetContext = { ...STANDALONE_HOST, updateConfig: () => {}, state: storeWith(seed) },
): T {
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

  it("an accept guard that throws on a stored value reads the fallback and notes the refusal", () => {
    const ctx: HostWidgetContext = {
      ...STANDALONE_HOST,
      updateConfig: () => {},
      state: storeWith({ list: "teal" }),
    };
    const { list } = mount(
      {},
      (widget) => {
        const [list] = widget.state("list", { count: 0 }, (s) =>
          (s as { items: unknown[] }).items.length > 0 ? { count: 1 } : undefined,
        );
        return { list };
      },
      ctx,
    );
    expect(list()).toEqual({ count: 0 });
    flush();
    expect(stateRefused(ctx)()).toBe(true);
  });

  it("a write its accept guard throws on is refused as value and notes the refusal", () => {
    const ctx: HostWidgetContext = {
      ...STANDALONE_HOST,
      updateConfig: () => {},
      state: storeWith({}),
    };
    const { word, setWord } = mount(
      {},
      (widget) => {
        const [word, setWord] = widget.state("word", "a", (s) => {
          if (s === "boom") throw new Error("boom");
          return typeof s === "string" ? s : undefined;
        });
        return { word, setWord };
      },
      ctx,
    );
    expect(stateRefused(ctx)()).toBe(false);
    expect(setWord("boom")).toEqual({ kind: "value" });
    flush();
    expect(word()).toBe("a");
    expect(stateRefused(ctx)()).toBe(true);
  });

  it("a guard that accepts null reads back the null it wrote", () => {
    const { pick, setPick } = mount({}, (widget) => {
      const [pick, setPick] = widget.state<string | null>("pick", "a", (s) =>
        s === null || typeof s === "string" ? s : undefined,
      );
      return { pick, setPick };
    });
    expect(setPick(null)).toEqual({ kind: "ok" });
    flush();
    expect(pick()).toBeNull();
  });
});
