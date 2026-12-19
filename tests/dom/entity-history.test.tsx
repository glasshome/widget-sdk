import { installDataSource } from "@glasshome/sync-layer/host";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, expectTypeOf, it } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { useCalendarEvents, useForecast, useHistory } from "../../src/data";

type WatchError = { kind: "refused" | "failed" | (string & {}) } | null;

const NOW = Date.UTC(2026, 11, 3, 12);
const HOUR = 3_600_000;

let held: number;
let removeSource = () => {};

function install(source: Parameters<typeof installDataSource>[0] = {}) {
  removeSource = installDataSource({
    clock: { now: () => NOW } as never,
    trackHistory: () => {
      held++;
      return Promise.resolve({ entityHistory: [], fetchedAt: NOW } as never);
    },
    untrackHistory: () => void held--,
    ...source,
  });
}

beforeEach(() => {
  held = 0;
});

afterEach(() => {
  removeSource();
  removeSource = () => {};
});

function mountHistory<T>(read: () => T) {
  let result: T | undefined;
  const view = render(() => (
    <Widget>
      {(() => {
        result = read();
        return null;
      })()}
    </Widget>
  ));
  return { view, result: () => result as T };
}

describe("useHistory through the SDK entry", () => {
  it("windows from startTime, tracks while mounted and releases on unmount", async () => {
    install();
    const start = new Date(NOW - 6 * HOUR);
    const { view, result } = mountHistory(() =>
      useHistory(() => "sensor.demo_temperature", { startTime: start }),
    );
    flush();
    await expect.poll(() => held).toBe(1);
    expect(result()()?.window.startTime.getTime()).toBe(NOW - 6 * HOUR);
    expect(result()()?.error).toBeNull();
    view.unmount();
    expect(held).toBe(0);
  });

  it("reports a refused tracker as { kind: refused }", async () => {
    install({
      trackHistory: () => Promise.reject(Object.assign(new Error("no"), { kind: "refused" })),
    });
    const { result } = mountHistory(() =>
      useHistory(() => "sensor.demo_temperature", { startTime: new Date(NOW - HOUR) }),
    );
    await expect.poll(() => result()()?.error).toEqual({ kind: "refused" });
  });

  it("reports a failed fetch as { kind: failed } in both forms", async () => {
    install({
      trackHistory: () => Promise.reject(new Error("down")),
      statistics: () => Promise.reject(new Error("down")),
    });
    const startTime = new Date(NOW - HOUR);
    const { result } = mountHistory(() => ({
      changes: useHistory(() => "sensor.demo_temperature", { startTime }),
      buckets: useHistory(() => "sensor.energy", { startTime, every: "hour" }),
    }));
    await expect.poll(() => result().changes()?.error).toEqual({ kind: "failed" });
    await expect.poll(() => result().buckets.error).toEqual({ kind: "failed" });
  });

  it("reads statistics buckets with every", async () => {
    install({
      statistics: async (ids) => ({
        [ids[0] ?? ""]: [{ start: NOW - HOUR, end: NOW, sum: 4 }],
      }),
    });
    const { result } = mountHistory(() =>
      useHistory(() => "sensor.energy", { startTime: new Date(NOW - 6 * HOUR), every: "hour" }),
    );
    await expect.poll(() => result()()?.length).toBe(1);
    expect(result()()?.[0]?.sum).toBe(4);
  });

  it("types every watch error as { kind } or null", () => {
    type Held<Read> = Read extends () => infer View ? NonNullable<View> : never;
    expectTypeOf<Held<ReturnType<typeof useForecast>>["errors"]["daily"]>().toEqualTypeOf<
      WatchError | undefined
    >();
    expectTypeOf<Held<ReturnType<typeof useCalendarEvents>>["error"]>().toEqualTypeOf<WatchError>();
  });
});
