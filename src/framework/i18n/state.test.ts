import { STANDALONE_HOST } from "../hooks/standalone-host";
import { describe, expect, test } from "bun:test";
import type { StateTexts } from "@glasshome/widget-contract/state-texts";
import { getEntityView } from "@glasshome/sync-layer";
import { setState } from "@glasshome/sync-layer/guest";
import { children, createComponent, createRoot, flush } from "solid-js";
import { type HostWidgetContext, WidgetCtx } from "../hooks/use-widget-context";
import type { EntityView } from "../types";
import type { WidgetI18n } from "./context";
import { i18nScope } from "./context";
import { stateTranslator, type TranslateStateOptions } from "./state";

const translateState = (
  entity: Parameters<ReturnType<typeof stateTranslator>>[0],
  options?: TranslateStateOptions,
) => stateTranslator(i18nScope("translateState"))(entity, options);

const states: StateTexts = {
  component: {
    climate: {
      _: {
        state: { heat_cool: "Chauffage/climatisation" },
        attributes: {
          hvac_action: { heating: "Chauffe" },
          preset_mode: { eco: "Éco" },
        },
      },
    },
    binary_sensor: { _: { state: { on: "Activé" } }, door: { state: { on: "Ouverte" } } },
  },
  entity: {
    acme: { climate: { boiler: { state: { heat_cool: "Mode mixte" } } } },
    unifi_access: {
      select: { door_lock_rule: { state: { keep_lock: "Verrouillage permanent" } } },
      sensor: { door_lock_rule: { state: { keep_lock: "Verrouillé" } } },
    },
  },
};

const french: WidgetI18n = {
  language: "fr",
  formatting: "fr-FR",
  catalog: null,
  sdk: { "sdk.state.unavailable": ["Indisponible"] },
  ui: null,
  states,
};

function inWidget<T>(read: () => T, i18n: WidgetI18n | null = french): T {
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    ...(i18n && { i18n: () => i18n }),
  };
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

const NOW = "2026-01-01T00:00:00.000Z";

function view(
  id: string,
  state: string,
  attributes: Record<string, unknown> = {},
  registry: { platform?: string; translation_key?: string; device_class?: string } = {},
): EntityView {
  setState((s) => {
    s.entities[id] = {
      entity_id: id,
      state,
      attributes,
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
    s.entityRegistry[id] = {
      entity_id: id,
      platform: "generic_thermostat",
      translation_key: null,
      ...registry,
    } as never;
  });
  flush();
  const seen = getEntityView(id);
  if (!seen) throw new Error(`no view of ${id}`);
  return seen;
}

const climate = (state: string) => view("climate.hall", state);

describe("translateState", () => {
  test("reads the domain's text for a state", () => {
    const hall = climate("heat_cool");
    expect(inWidget(() => translateState(hall))).toBe("Chauffage/climatisation");
  });

  test("reads unavailable from the SDK's own words", () => {
    const hall = climate("unavailable");
    expect(inWidget(() => translateState(hall))).toBe("Indisponible");
  });

  test("leaves a number for formatNumber", () => {
    const hall = climate("21.5");
    expect(inWidget(() => translateState(hall))).toBe("21.5");
  });

  test("uses the device class when the entity carries no translation key", () => {
    const door = view("binary_sensor.door", "on", {}, { platform: "zha", device_class: "door" });
    expect(inWidget(() => translateState(door))).toBe("Ouverte");
  });

  test("prefers the entity's own translation key under its platform", () => {
    const boiler = view(
      "climate.boiler",
      "heat_cool",
      {},
      {
        platform: "acme",
        translation_key: "boiler",
      },
    );
    expect(inWidget(() => translateState(boiler))).toBe("Mode mixte");
  });

  test("translates a climate attribute for an entity with no translation key", () => {
    const thermostat = view("climate.hall", "heat", { hvac_action: "heating", preset_mode: "eco" });
    expect(inWidget(() => translateState(thermostat, { field: "activity" }))).toBe("Chauffe");
    expect(inWidget(() => translateState(thermostat, { field: "preset" }))).toBe("Éco");
  });

  test("reads an entity key under the entity's own domain", () => {
    const rule = { platform: "unifi_access", translation_key: "door_lock_rule" };
    const select = view("select.rule", "keep_lock", {}, rule);
    const sensor = view("sensor.rule", "keep_lock", {}, rule);
    const lock = view("lock.rule", "keep_lock", {}, rule);
    expect(inWidget(() => translateState(select))).toBe("Verrouillage permanent");
    expect(inWidget(() => translateState(sensor))).toBe("Verrouillé");
    expect(inWidget(() => translateState(lock))).toBe("keep_lock");
  });
});

describe("translateState with no SDK words from the host", () => {
  const englishMember: WidgetI18n = { ...french, language: "en", formatting: "en-US", sdk: null };

  test("an English member reads Unavailable and Unknown", () => {
    const gone = climate("unavailable");
    expect(inWidget(() => translateState(gone), englishMember)).toBe("Unavailable");
    const unread = climate("unknown");
    expect(inWidget(() => translateState(unread), englishMember)).toBe("Unknown");
  });

  test("a host with no language reads the SDK's English and leaves other states raw", () => {
    const gone = climate("unavailable");
    expect(inWidget(() => translateState(gone), null)).toBe("Unavailable");
    const unread = climate("unknown");
    expect(inWidget(() => translateState(unread), null)).toBe("Unknown");
    const mixed = climate("heat_cool");
    expect(inWidget(() => translateState(mixed), null)).toBe("heat_cool");
  });
});
