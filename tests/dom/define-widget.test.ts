import { describe, expect, test } from "vitest";
import { defineWidget } from "../../src/define-widget";
import { field } from "../../src/framework/config";
import { resolveStoredConfig } from "../../src/host";

const def = defineWidget({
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
});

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
    const plain = defineWidget({
      manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
      component: () => null,
    });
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
    expect(resolveStoredConfig(def, { price: 7, configVersion: 3 })).toEqual({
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

  test("a step that throws renders the defaults", () => {
    const broken = defineWidget({
      manifest: { minSize: { w: 1, h: 1 }, maxSize: { w: 1, h: 1 } },
      migrate: {
        2: () => {
          throw new Error("bad");
        },
      },
      component: () => null,
    });
    expect(resolveStoredConfig(broken, {})).toEqual({
      config: {},
      migrated: true,
      failed: true,
    });
  });
});
