import { describe, expect, test } from "bun:test";
import { children, createComponent, createRoot } from "solid-js";
import { loadSdkCatalog } from "../../host/sdk-catalog";
import { type HostWidgetContext, WidgetCtx } from "../hooks/use-widget-context";
import { STANDALONE_HOST } from "../hooks/standalone-host";
import type { EntityView } from "../types";
import type { WidgetI18n } from "../i18n/context";
import { CONTROLS, listsAsGroup, PANEL_ROWS, REPORTED } from "./table";

const view = (fields: Record<string, unknown>) =>
  ({ reach: "online", ...fields }) as unknown as EntityView;

async function inGerman<T>(read: () => T): Promise<T> {
  const i18n: WidgetI18n = {
    language: "de",
    formatting: "de-DE",
    catalog: null,
    sdk: await loadSdkCatalog("de"),
    ui: null,
    states: null,
  };
  const ctx: HostWidgetContext = { ...STANDALONE_HOST, updateConfig: () => {}, i18n: () => i18n };
  let out: T | undefined;
  createRoot((dispose) => {
    children(() =>
      createComponent(WidgetCtx, {
        value: ctx,
        get children() {
          out = read();
          return null;
        },
      }),
    )();
    dispose();
  });
  return out as T;
}

describe("the sheet rows", () => {
  test("a sensor row reads the number in the member's format with its unit", async () => {
    const sensor = view({
      kind: "sensor",
      state: "21.5",
      unitOfMeasurement: "°C",
      deviceClass: "temperature",
    });
    expect(await inGerman(() => PANEL_ROWS.sensor?.state(sensor))).toBe("21,5 °C");
    expect(PANEL_ROWS.sensor?.icon).toBeFunction();
  });

  test("a sensor row formats only a fully numeric state", async () => {
    const read = (state: string | null) =>
      inGerman(() => PANEL_ROWS.sensor?.state(view({ kind: "sensor", state })));
    expect(await read("21.5")).toBe("21,5");
    for (const text of ["2026-12-07T10:00:00", "1.2.3", "12:30", "0x10", "Infinity"])
      expect(await read(text)).toBe(text);
  });

  test("a binary sensor row names its state and when it changed, with an icon for its class", async () => {
    const door = view({
      kind: "binary_sensor",
      state: "on",
      deviceClass: "door",
      lastChanged: new Date("2026-11-20T15:04:00"),
    });
    const row = PANEL_ROWS.binary_sensor;
    expect(await inGerman(() => row?.state(door))).toBe("Geöffnet · 20. Nov., 15:04");
    expect(typeof row?.icon === "function" ? row.icon(door) : row?.icon).toBe("mdi:door-open");
  });

  test("a group of scenes has no rows to list, a group of lights has", () => {
    const scenes = [view({ id: "scene.a", kind: "scene" }), view({ id: "scene.b", kind: "scene" })];
    const lights = [view({ id: "light.a", kind: "light" }), view({ id: "light.b", kind: "light" })];
    expect(listsAsGroup(scenes)).toBe(false);
    expect(listsAsGroup(lights)).toBe(true);
    expect(listsAsGroup(lights.slice(0, 1))).toBe(false);
  });
});

describe("the control rows", () => {
  test("every word a control draws as a value reads one back", () => {
    const everything = new Proxy({}, { get: () => 1 }) as unknown as EntityView;
    const drawn = Object.entries(CONTROLS).filter(
      ([, row]) => row !== null && row.sheet !== "action",
    );
    const blind = drawn.filter(
      ([word]) => REPORTED[word as keyof typeof REPORTED](everything) === undefined,
    );
    expect(blind.map(([word]) => word)).toEqual([]);
  });
});
