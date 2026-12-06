import { STANDALONE_HOST } from "../hooks/standalone-host";
import { describe, expect, test } from "bun:test";
import { children, createComponent, createRoot } from "solid-js";
import { loadSdkCatalog } from "../../host/sdk-catalog";
import { type HostWidgetContext, WidgetCtx } from "../hooks/use-widget-context";
import type { EntityView } from "../types";
import { calculateSensorGroup } from "../utils/entity-aggregation";
import { interpretValue } from "../utils/interpret-value";
import { HostI18nContext, type WidgetI18n } from "./context";
import { sdkI18n } from "./sdk-text";

/** Run with an owner and no widget around it, as a component outside any widget does. */
function outsideWidget<T>(read: () => T): T {
  return createRoot((dispose) => {
    const out = read();
    dispose();
    return out;
  });
}

async function french(): Promise<WidgetI18n> {
  return {
    language: "fr",
    formatting: "fr-FR",
    catalog: null,
    sdk: await loadSdkCatalog("fr"),
    ui: null,
    states: null,
  };
}

function underHost<T>(i18n: WidgetI18n, read: () => T): T {
  let out: T | undefined;
  createRoot((dispose) => {
    children(() =>
      createComponent(HostI18nContext, {
        value: () => i18n,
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

async function inFrench<T>(read: () => T): Promise<T> {
  const i18n = await french();
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    i18n: () => i18n,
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

const sensor = (id: string, state: string) =>
  ({ id, state, attributes: {} }) as unknown as EntityView;

describe("the SDK's words", () => {
  test("a sensor group describes itself in the member's language", async () => {
    const result = await inFrench(() =>
      calculateSensorGroup([sensor("a", "20"), sensor("b", "22"), sensor("c", "21")], "max"),
    );
    expect(result.description).toBe("Maximum sur 3");
  });

  test("an interpreted value is a word of the member's language", async () => {
    expect(await inFrench(() => interpretValue(5, "°C"))).toBe("Froid");
  });

  test("English with no widget around it", () => {
    expect(outsideWidget(() => interpretValue(5, "°C"))).toBe("Cold");
    expect(
      outsideWidget(() => calculateSensorGroup([sensor("a", "1"), sensor("b", "2")], "max"))
        .description,
    ).toBe("Maximum of 2");
  });

  test("a component the host renders outside any widget speaks the language the host lends it", async () => {
    const label = underHost(await french(), () => sdkI18n().text("sdk.camera.full-screen"));
    expect(label).toBe("Plein écran");
  });
});
