import { STANDALONE_HOST } from "../hooks/standalone-host";
import { describe, expect, test } from "bun:test";
import { children, createComponent, createRoot } from "solid-js";
import { loadSdkCatalog } from "../../host/sdk-catalog";
import { type HostWidgetContext, WidgetCtx } from "../hooks/use-widget-context";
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

describe("the SDK's words", () => {
  test("a group row hint is in the member's language", async () => {
    expect(await inFrench(() => sdkI18n().text("sdk.sheet.group"))).toBe(
      // test-change-ok French moved to tu
      "Maintiens-en un pour le régler seul",
    );
  });

  test("English with no widget around it", () => {
    expect(outsideWidget(() => sdkI18n().text("sdk.sheet.group"))).toBe("Hold one to set it alone");
  });

  test("a component the host renders outside any widget speaks the language the host lends it", async () => {
    const label = underHost(await french(), () => sdkI18n().text("sdk.camera.full-screen"));
    expect(label).toBe("Plein écran");
  });
});
