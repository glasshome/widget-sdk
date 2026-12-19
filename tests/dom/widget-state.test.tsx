import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { render, screen } from "@solidjs/testing-library";
import { checkWidgetStateWrite } from "@glasshome/widget-contract/state";
import { createSignal, type Signal } from "solid-js";
import { flush, createSignal as signal, Show } from "solid-js";
import { describe, expect, it } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import {
  type HostWidgetContext,
  useWidget,
  WidgetCtx,
  type WidgetStateVerdict,
} from "../../src/framework/hooks";
import type { WidgetStateStore } from "../../src/framework/hooks/use-widget-context";

type Recent = [number, number][];

const isPair = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === "number");

const acceptRecent = (stored: unknown): Recent | undefined =>
  Array.isArray(stored) && stored.length <= 4 && stored.every(isPair) ? stored : undefined;

function hostStore(seed: Record<string, string> = {}, verdict?: WidgetStateVerdict) {
  const signals = new Map<string, Signal<string | undefined>>();
  const signalFor = (key: string) => {
    let signal = signals.get(key);
    if (!signal) {
      signal = createSignal<string | undefined>(seed[key]);
      signals.set(key, signal);
    }
    return signal;
  };
  const writes: Array<[string, string | null]> = [];
  const store: WidgetStateStore = {
    read: (key) => {
      const text = signalFor(key)[0]();
      return text === undefined ? undefined : JSON.parse(text);
    },
    write(key, value) {
      const json = value === undefined ? null : JSON.stringify(value);
      const current = Object.fromEntries(
        [...signals].flatMap(([k, [get]]) => {
          const text = get();
          return text === undefined ? [] : [[k, text]];
        }),
      );
      const answer = verdict ?? { kind: checkWidgetStateWrite(current, key, json) };
      if (answer.kind !== "ok") return answer;
      writes.push([key, json]);
      signalFor(key)[1](json ?? undefined);
      return answer;
    },
  };
  const setFromHost = (key: string, json: string | undefined) => signalFor(key)[1](json);
  return { store, writes, setFromHost };
}

const ctxWith = (state?: WidgetStateStore): HostWidgetContext => ({
  ...STANDALONE_HOST,
  updateConfig: () => {},
  state,
});

let setRecent: (next: Recent | ((prev: Recent) => Recent)) => WidgetStateVerdict = () => ({
  kind: "off",
});

function Probe(props: { id: string }) {
  const [recent, set] = useWidget().state("recent", [], acceptRecent);
  setRecent = set;
  return (
    <span data-testid={props.id}>
      {recent()
        .map((pair) => pair.join(","))
        .join(" ")}
    </span>
  );
}

function mount(ctx: HostWidgetContext) {
  render(() => (
    <WidgetCtx value={ctx}>
      <Probe id="a" />
      <Probe id="b" />
    </WidgetCtx>
  ));
}

const text = (id: string) => screen.getByTestId(id).textContent;

describe("useWidget().state", () => {
  it("reads the host's value through the accept guard", () => {
    mount(ctxWith(hostStore({ recent: "[[216,75]]" }).store));
    expect(text("a")).toBe("216,75");
  });

  it("a stored value its guard refuses reads the fallback", () => {
    mount(ctxWith(hostStore({ recent: '"teal"' }).store));
    expect(text("a")).toBe("");
  });

  it("a host change to the key reaches every reader", () => {
    const host = hostStore();
    mount(ctxWith(host.store));
    host.setFromHost("recent", "[[1,2]]");
    flush();
    expect(text("a")).toBe("1,2");
    expect(text("b")).toBe("1,2");
  });

  it("a write reaches the host once and every reader of the key", () => {
    const host = hostStore({ recent: "[[1,2]]" });
    mount(ctxWith(host.store));
    expect(setRecent((prev) => [[3, 4], ...prev])).toEqual({ kind: "ok" });
    expect(host.writes).toEqual([["recent", "[[3,4],[1,2]]"]]);
    flush();
    expect(text("a")).toBe("3,4 1,2");
    expect(text("b")).toBe("3,4 1,2");
  });

  it("an oversize write returns value and changes nothing", () => {
    const host = hostStore({ recent: "[[1,2]]" });
    mount(ctxWith(host.store));
    const oversize = Array.from({ length: 2000 }, () => [123.456, 78.9] as [number, number]);
    expect(setRecent(oversize)).toEqual({ kind: "value" });
    expect(host.writes).toEqual([]);
    expect(text("a")).toBe("1,2");
  });

  it("a write the host turns off returns off and changes nothing", () => {
    const host = hostStore({ recent: "[[1,2]]" }, { kind: "off" });
    mount(ctxWith(host.store));
    expect(setRecent([[5, 6]])).toEqual({ kind: "off" });
    expect(text("a")).toBe("1,2");
  });

  it("without a host store the hook keeps values for the mount", () => {
    mount(ctxWith());
    expect(text("a")).toBe("");
    expect(setRecent([[7, 8]])).toEqual({ kind: "ok" });
    flush();
    expect(text("a")).toBe("7,8");
    expect(text("b")).toBe("7,8");
    expect(setRecent(Array.from({ length: 2000 }, () => [123.456, 78.9]))).toEqual({
      kind: "value",
    });
    expect(text("a")).toBe("7,8");
  });

  it("without a host store the body and the parts inside <Widget> share one store, across a remount", () => {
    const [shown, setShown] = signal(true);
    let setInBody: (next: Recent) => WidgetStateVerdict = () => ({ kind: "off" });
    function Body() {
      const [recent, set] = useWidget().state("recent", [], acceptRecent);
      setInBody = set;
      return (
        <>
          <span data-testid="body">
            {recent()
              .map((pair) => pair.join(","))
              .join(" ")}
          </span>
          <Show when={shown()}>
            <Widget>
              <Probe id="part" />
            </Widget>
          </Show>
        </>
      );
    }
    render(() => (
      <WidgetCtx value={ctxWith()}>
        <Body />
      </WidgetCtx>
    ));
    expect(setRecent([[1, 2]])).toEqual({ kind: "ok" });
    flush();
    expect(text("body")).toBe("1,2");
    expect(setInBody([[3, 4]])).toEqual({ kind: "ok" });
    flush();
    expect(text("part")).toBe("3,4");
    setShown(false);
    flush();
    setShown(true);
    flush();
    expect(text("part")).toBe("3,4");
  });

  // test-change-ok the Date case needed zod's z.date(), which SDK 2 drops; NaN still covers the JSON round trip
  it("a value that would not read back through the guard is refused", () => {
    const host = hostStore();
    let setCount: (next: number) => WidgetStateVerdict = () => ({ kind: "ok" });
    function Count() {
      setCount = useWidget().state("count", 0)[1];
      return null;
    }
    render(() => (
      <WidgetCtx value={ctxWith(host.store)}>
        <Count />
      </WidgetCtx>
    ));
    expect(setCount(Number.NaN)).toEqual({ kind: "value" });
    expect(setCount(2)).toEqual({ kind: "ok" });
    expect(host.writes).toEqual([["count", "2"]]);
  });

  it("throws outside a widget", () => {
    // test-change-ok useWidget words its own error; the claim, a throw outside a widget, is unchanged
    expect(() => render(() => <Probe id="c" />)).toThrow(/within a widget/i);
  });
});
