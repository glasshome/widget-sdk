import type { CompiledCatalog } from "@glasshome/widget-contract/i18n-format";
import { render } from "@solidjs/testing-library";
import { useContext } from "solid-js";
import { describe, expect, test } from "vitest";
import { DefinitionContext } from "../../src/framework/definition-context";
import { defineWidget } from "../../src/define-widget";
import { field } from "../../src/framework/config";
import { catalogLookup, readDefinition, resolveStoredConfig } from "../../src/host";

const def = readDefinition(
  defineWidget({
    manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 4, h: 4 } },
    settings: {
      price: field.entity("sensor"),
      cheapBelow: field.number({
        title: "Cheap below",
        issues: { "needs-price": "Cheap below needs a price sensor." },
      }),
      seen: field.toggle({ title: "Seen", default: false }),
    },
    migrate: { 2: (c) => ({ ...c, cheapBelow: c.cheap }), 3: (c) => ({ ...c, seen: true }) },
    check: (c) =>
      c.cheapBelow !== undefined && c.price.length === 0
        ? [{ field: "cheapBelow", issue: "needs-price" }]
        : [],
    component: () => null,
  }),
);

describe("defineWidget", () => {
  test("validate reports a check issue with the field's own text", () => {
    expect(def.validate({ price: [], cheapBelow: 3 })).toEqual({
      ok: false,
      issues: [{ path: ["cheapBelow"], message: "Cheap below needs a price sensor." }],
    });
  });

  test("validate reads the issue text from the active catalog", () => {
    const result = def.validate({ price: [], cheapBelow: 3 }, (key) =>
      key.endsWith(".issues.needs-price") ? "Besoin d'un capteur de prix." : undefined,
    );
    expect(result).toEqual({
      ok: false,
      issues: [{ path: ["cheapBelow"], message: "Besoin d'un capteur de prix." }],
    });
  });

  test("validate reports a shape error before running check", () => {
    expect(def.validate({ price: 7 })).toMatchObject({
      ok: false,
      issues: [{ path: ["price"] }],
    });
  });

  test("validate passes a config both layers accept", () => {
    expect(def.validate({ price: ["sensor.p"], cheapBelow: 3 })).toEqual({
      ok: true,
      config: { price: ["sensor.p"], cheapBelow: 3, seen: false },
    });
  });

  test("configVersion is the highest migrate key, else 1", () => {
    expect(def.configVersion).toBe(3);
    const plain = readDefinition(
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        component: () => null,
      }),
    );
    expect(plain.configVersion).toBe(1);
  });

  test("a migrate key below 2 or not an integer is refused", () => {
    const build = (key: number) => () =>
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        migrate: { [key]: (c) => c },
        component: () => null,
      });
    expect(build(1)).toThrow("migrate");
    expect(build(2.5)).toThrow("migrate");
  });

  test("schema and defaultConfig derive from settings", () => {
    expect(Object.keys((def.schema as { properties: object }).properties)).toEqual([
      "price",
      "cheapBelow",
      "seen",
    ]);
    expect(def.defaultConfig).toEqual({ price: [], seen: false });
  });
});

describe("resolveStoredConfig", () => {
  test("runs every step above the stored version in order, then stamps", () => {
    expect(resolveStoredConfig(def, { cheap: 5, price: ["sensor.p"] })).toEqual({
      config: { price: ["sensor.p"], cheapBelow: 5, seen: true, configVersion: 3 },
      migrated: true,
      failed: false,
    });
  });

  test("a stored version skips the steps at or below it", () => {
    expect(
      resolveStoredConfig(def, { price: ["sensor.p"], cheapBelow: 1, configVersion: 2 }).config,
    ).toEqual({ price: ["sensor.p"], cheapBelow: 1, seen: true, configVersion: 3 });
  });

  test("a current config is not migrated", () => {
    expect(resolveStoredConfig(def, { price: ["sensor.p"], configVersion: 3 }).migrated).toBe(
      false,
    );
  });

  test("a config saved under a higher published floor keeps its number", () => {
    expect(
      resolveStoredConfig(def, { price: ["sensor.p"], configVersion: 5 }).config.configVersion,
    ).toBe(5);
  });

  test("a config that fails validation renders the defaults", () => {
    expect(resolveStoredConfig(def, { price: 7, configVersion: 3 })).toMatchObject({
      config: def.defaultConfig,
      migrated: false,
      failed: true,
    });
  });

  test("a config that fails a check renders the defaults", () => {
    expect(resolveStoredConfig(def, { price: [], cheapBelow: 2, configVersion: 3 }).failed).toBe(
      true,
    );
  });

  test("a step that throws renders the defaults and names the step", () => {
    const error = new Error("bad");
    const broken = readDefinition(
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        migrate: {
          2: () => {
            throw error;
          },
        },
        component: () => null,
      }),
    );
    expect(resolveStoredConfig(broken, {})).toEqual({
      config: {},
      migrated: true,
      failed: true,
      reason: { kind: "step", key: 2, error },
    });
  });

  test("a rejected config carries the issues that refused it", () => {
    expect(resolveStoredConfig(def, { price: 7, configVersion: 3 })).toMatchObject({
      failed: true,
      reason: { kind: "invalid", issues: [{ path: ["price"] }] },
    });
  });

  test("a validate that throws renders the defaults instead of faulting", () => {
    const error = new Error("check blew up");
    const throwing = readDefinition(
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        check: () => {
          throw error;
        },
        component: () => null,
      }),
    );
    expect(resolveStoredConfig(throwing, {})).toMatchObject({
      failed: true,
      reason: { kind: "threw", error },
    });
  });

  test.each([
    ["null", () => null],
    ["an empty object", () => ({})],
    ["ok without a config", () => ({ ok: true })],
    ["a refusal without issues", () => ({ ok: false })],
  ])("a validate that returns %s takes the same path as one that throws", (_name, validate) => {
    const stub = {
      configVersion: 1,
      defaultConfig: { n: 1 },
      validate: validate as never,
    };
    expect(resolveStoredConfig(stub, { n: 9 })).toMatchObject({
      config: { n: 1 },
      failed: true,
      reason: { kind: "threw", error: expect.any(TypeError) },
    });
  });

  test("a stored version above the definition's passes through and is not written back", () => {
    const flat = readDefinition(
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        settings: { n: field.number({ title: "N", default: 1 }) },
        component: () => null,
      }),
    );
    expect(resolveStoredConfig(flat, { n: 4, configVersion: 2 })).toEqual({
      config: { n: 4, configVersion: 2 },
      migrated: false,
      failed: false,
    });
  });
});

describe("check issue text in the active catalog", () => {
  const catalog = (text: string): CompiledCatalog => ({
    "manifest.config.x-mnugkylqijswy33x.issues.needs-price": [text],
  });
  const i18n = (language: string, text: string) => ({
    language,
    formatting: language,
    catalog: catalog(text),
    sdk: null,
    ui: null,
    states: null,
  });

  test("a French catalog yields the French issue", () => {
    const lookup = catalogLookup(i18n("fr", "Le seuil nécessite un capteur de prix."));
    const named = readDefinition(
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        settings: {
          cheapBelow: field.number({
            title: "Cheap below",
            issues: { "needs-price": "Cheap below needs a price sensor." },
          }),
        },
        check: () => [{ field: "cheapBelow", issue: "needs-price" }],
        component: () => null,
      }),
    );
    expect(lookup).toBeDefined();
    expect(named.validate({ cheapBelow: 1 }, lookup)).toEqual({
      ok: false,
      issues: [{ path: ["cheapBelow"], message: "Le seuil nécessite un capteur de prix." }],
    });
  });

  test("no catalog reads as no lookup", () => {
    expect(catalogLookup(undefined)).toBeUndefined();
    expect(catalogLookup({ ...i18n("fr", "x"), catalog: null })).toBeUndefined();
  });
});

describe("the definition context", () => {
  test("the widget's tree reads its settings and validate door", () => {
    let seen: { keys: string[]; ok: boolean } | undefined;
    const widget = readDefinition(
      defineWidget({
        manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
        settings: { n: field.number({ title: "N", default: 2 }) },
        component: () => {
          const info = useContext(DefinitionContext);
          seen = { keys: Object.keys(info?.settings ?? {}), ok: info?.validate({}).ok === true };
          return null;
        },
      }),
    );
    const Component = widget.component;
    render(() => Component({ config: { n: 2 } }));
    expect(seen).toEqual({ keys: ["n"], ok: true });
  });
});
