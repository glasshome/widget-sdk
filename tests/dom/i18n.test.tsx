import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { render, screen } from "@solidjs/testing-library";
import { NumberField } from "@glasshome/ui/solid";
import { useFakeTime } from "@glasshome/ui/testing";
import type { BundledCatalog, CompiledCatalog } from "@glasshome/widget-contract/i18n-format";
import type { StateTexts } from "@glasshome/widget-contract/state-texts";
import { type Accessor, createSignal, flush } from "solid-js";
import { type JSX } from "@solidjs/web";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { defineWidget } from "../../src/define-widget";
import { readDefinition } from "../../src/host";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks";
import { useTranslation, type WidgetI18n } from "../../src/framework/i18n";
import { getEntityView, setState } from "@glasshome/sync-layer/guest";

const messages: BundledCatalog = {
  v: 1,
  messages: {
    greeting: ["Hello ", { arg: "name" }],
    rooms: [
      {
        plural: "n",
        branches: { one: [{ pound: true }, " room"], other: [{ pound: true }, " rooms"] },
      },
    ],
  },
};

const manifest = {
  name: "i18n-probe",
  minSize: { w: 1, h: 1 },
  maxSize: { w: 2, h: 2 },
  sdkVersion: "^2.0.0",
};

const i18nFor = (
  language: string,
  catalog: CompiledCatalog | null,
  more: Partial<WidgetI18n> = {},
) =>
  ({
    language,
    formatting: `${language}-${language.toUpperCase()}`,
    catalog,
    sdk: null,
    ui: null,
    states: null,
    ...more,
  }) satisfies WidgetI18n;

type WidgetComponent = (props: { config: Record<string, unknown> }) => JSX.Element;

function mount(component: WidgetComponent, i18n?: Accessor<WidgetI18n | undefined>) {
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    i18n,
  };
  const Component = component;
  return (
    <WidgetCtx value={ctx}>
      <Component config={{}} />
    </WidgetCtx>
  );
}

const probe = (Body: () => JSX.Element) =>
  readDefinition(defineWidget({ manifest: { ...manifest }, messages, component: () => <Body /> }));

describe("a widget's own words", () => {
  it("speaks the member's catalog", () => {
    const widget = probe(() => {
      const { t } = useTranslation();
      return <p>{t("greeting", { name: "Ana" })}</p>;
    });
    render(() =>
      mount(widget.component, () => i18nFor("fr", { greeting: ["Bonjour ", { arg: "name" }] })),
    );
    expect(screen.getByText("Bonjour Ana")).toBeTruthy();
  });

  it("falls back to its bundled English for a key the catalog lacks", () => {
    const widget = probe(() => {
      const { t } = useTranslation();
      return <p>{t("rooms", { n: 2 })}</p>;
    });
    render(() => mount(widget.component, () => i18nFor("fr", { greeting: ["Bonjour"] })));
    expect(screen.getByText("2 rooms")).toBeTruthy();
  });

  it("shows the key when no catalog has it", () => {
    const widget = probe(() => {
      const { t } = useTranslation();
      return <p>{t("missing.key")}</p>;
    });
    render(() => mount(widget.component, () => i18nFor("fr", {})));
    expect(screen.getByText("missing.key")).toBeTruthy();
  });

  it("keys each instance to its own language", () => {
    const widget = probe(() => {
      const { t } = useTranslation();
      return <p>{t("greeting", { name: "Ana" })}</p>;
    });
    render(() => (
      <>
        {mount(widget.component, () => i18nFor("fr", { greeting: ["Bonjour ", { arg: "name" }] }))}
        {mount(widget.component, () => i18nFor("de", { greeting: ["Hallo ", { arg: "name" }] }))}
      </>
    ));
    expect(screen.getByText("Bonjour Ana")).toBeTruthy();
    expect(screen.getByText("Hallo Ana")).toBeTruthy();
  });

  it("speaks English from its messages on a host that sends no i18n", () => {
    const widget = probe(() => {
      const { t } = useTranslation();
      return <p>{t("greeting", { name: "Ana" })}</p>;
    });
    render(() => mount(widget.component));
    expect(screen.getByText("Hello Ana")).toBeTruthy();
  });

  it("gives the language its catalog resolved to", () => {
    let language: Accessor<string> = () => "";
    const widget = probe(() => {
      language = useTranslation().language;
      return <p>probe</p>;
    });
    render(() => mount(widget.component, () => i18nFor("fr", null)));
    expect(language()).toBe("en");
  });
});

describe("ui inside a widget", () => {
  it("speaks the ui catalog in hand on the first frame", () => {
    useFakeTime();
    const widget = probe(() => <NumberField value={21} step={1} />);
    const ui: CompiledCatalog = { "ui.number-field.increment": ["Augmenter"] };
    render(() => mount(widget.component, () => i18nFor("fr", {}, { ui })));
    expect(screen.getByRole("button", { name: "Augmenter" })).toBeTruthy();
  });
});

describe("translateState", () => {
  it("shows the raw state until the state texts arrive, then the member's words", () => {
    const states: StateTexts = {
      component: { climate: { _: { state: { heat_cool: "Chauffage/climatisation" } } } },
      entity: {},
    };
    const [i18n, setI18n] = createSignal<WidgetI18n>(i18nFor("fr", {}));
    const entity = {
      kind: "climate",
      state: "heat_cool",
      reach: "online",
      deviceClass: null,
    } as const;
    const widget = probe(() => {
      const { translateState } = useTranslation();
      return <p data-testid="state">{translateState(entity)}</p>;
    });
    render(() => mount(widget.component, i18n));
    expect(screen.getByTestId("state").textContent).toBe("heat_cool");
    setI18n(i18nFor("fr", {}, { states }));
    flush();
    expect(screen.getByTestId("state").textContent).toBe("Chauffage/climatisation");
  });
});

const NOW = "2026-01-01T00:00:00.000Z";

function viewOf(id: string, state: string, attributes: Record<string, unknown> = {}) {
  setState((s) => {
    s.entities[id] = {
      entity_id: id,
      state,
      attributes,
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
  });
  flush();
  const seen = getEntityView(id);
  if (!seen) throw new Error(`no view of ${id}`);
  return seen;
}

describe("translateState by field", () => {
  const states: StateTexts = {
    component: {
      cover: { _: { state: { opening: "Opening" } } },
      climate: { _: { attributes: { hvac_action: { heating: "Heating" } } } },
    },
    entity: {},
  };

  it("words a state from the view alone and an attribute from its field", () => {
    const cover = viewOf("cover.garage", "opening");
    const thermostat = viewOf("climate.hall", "heat", { hvac_action: "heating" });
    const widget = probe(() => {
      const { translateState } = useTranslation();
      const typesOnly = () => {
        // @ts-expect-error an attribute name is no longer an option
        translateState(thermostat, { attribute: "preset_mode" });
      };
      expect(typesOnly).toBeTypeOf("function");
      return (
        <p data-testid="words">
          {translateState(cover)}{" "}
          {translateState(thermostat, { field: "activity", value: "heating" })}
        </p>
      );
    });
    render(() => mount(widget.component, () => i18nFor("en", {}, { states })));
    expect("translationKey" in cover).toBe(false);
    expect(screen.getByTestId("words").textContent).toBe("Opening Heating");
  });
});

describe("useTranslation's formatters", () => {
  it("format inside a click handler, where no owner runs", async () => {
    const widget = probe(() => {
      const { formatNumber } = useTranslation();
      const [shown, setShown] = createSignal("");
      return (
        <button type="button" onClick={() => setShown(formatNumber(21.5))}>
          {shown() || "press"}
        </button>
      );
    });
    render(() => mount(widget.component, () => i18nFor("fr", {})));
    await userEvent.click(screen.getByRole("button", { name: "press" }));
    flush();
    expect(screen.getByRole("button").textContent).toBe("21,5");
  });
});

describe("defineWidget", () => {
  it("wraps the component once when called twice on one definition", () => {
    const definition = probe(() => {
      const { t } = useTranslation();
      return <p>{t("greeting", { name: "Ana" })}</p>;
    });
    const once = definition.component;
    expect(
      readDefinition(
        defineWidget({ manifest: definition.manifest, component: definition.component }),
      ).component,
    ).toBe(once);
    render(() => mount(definition.component));
    expect(screen.getByText("Hello Ana")).toBeTruthy();
  });
});
