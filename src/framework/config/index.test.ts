import { describe, expect, test } from "bun:test";
import type { EntityList } from "@glasshome/sync-layer";
import { z } from "zod";
import { extractDefaults, toFormSchema } from "../to-form-schema";
import { domainEntities, domainEntity, type Field, field, type Infer } from "./index";

/**
 * Parity gate: every `field.*` must produce byte-identical JSON Schema + defaults
 * to the raw-zod pattern it replaces (per the usage-inventory table). Migration is
 * safe only if these match, so each case builds the schema both ways and compares
 * the two pipeline outputs SchemaForm/defineWidget actually consume.
 */

function parity(built: Field<unknown, boolean>, raw: z.ZodType) {
  const rawObject = z.object({ x: raw });
  expect(toFormSchema({ x: built })).toEqual(z.toJSONSchema(rawObject, { unrepresentable: "any" }));
  expect(extractDefaults({ x: built })).toEqual(rawObject.parse({}));
}

describe("field.* JSON-schema + default parity vs raw zod", () => {
  const rawArea = () => z.string().optional().meta({ formType: "area-picker", title: "Area" });
  const rawEntities = (domain: string, title: string, deviceClass?: string) =>
    z
      .array(z.string())
      .default([])
      .meta({ domain, title, ...(deviceClass ? { deviceClass } : {}) });
  const rawEntity = (domain: string, title: string, deviceClass?: string) =>
    z
      .array(z.string())
      .default([])
      .meta({
        domain,
        title,
        singleSelect: true,
        ...(deviceClass ? { deviceClass } : {}),
      });

  test("area matches raw zod", () => {
    parity(field.area(), rawArea());
  });

  test("entities matches raw zod", () => {
    parity(field.entities("light"), rawEntities("light", "Lights"));
    parity(
      field.entities("sensor", { deviceClass: "power" }),
      rawEntities("sensor", "Sensors", "power"),
    );
  });

  test("entity matches raw zod", () => {
    parity(field.entity("climate"), rawEntity("climate", "Thermostat"));
    parity(
      field.entity("sensor", { deviceClass: "battery" }),
      rawEntity("sensor", "Sensor", "battery"),
    );
  });

  test("text (optional) matches raw z.string().optional()", () => {
    parity(field.text({ title: "Label" }), z.string().optional().meta({ title: "Label" }));
  });

  test("text (with default) matches raw z.string().default()", () => {
    parity(
      field.text({ title: "Label", default: "hi" }),
      z.string().default("hi").meta({ title: "Label" }),
    );
  });

  test("number matches raw z.number().min().max().default()", () => {
    parity(
      field.number({ title: "Size", min: 1, max: 10, default: 5 }),
      z.number().min(1).max(10).default(5).meta({ title: "Size" }),
    );
  });

  test("toggle matches raw z.boolean().default(false)", () => {
    parity(
      field.toggle({ title: "Show Seconds" }),
      z.boolean().default(false).meta({ title: "Show Seconds" }),
    );
    parity(
      field.toggle({ title: "Enabled", default: true }),
      z.boolean().default(true).meta({ title: "Enabled" }),
    );
  });

  test("choice matches raw z.enum().default()", () => {
    parity(
      field.choice(["digital", "analog", "square"], { title: "Clock Style", default: "digital" }),
      z.enum(["digital", "analog", "square"]).default("digital").meta({ title: "Clock Style" }),
    );
  });

  test("stringList matches raw z.array(z.string()).default([])", () => {
    parity(
      field.stringList({ title: "Items" }),
      z.array(z.string()).default([]).meta({ title: "Items" }),
    );
  });

  test("group (clock analogOptions) matches raw nested z.object().default()", () => {
    const built = field.group(
      {
        border: field.toggle({ title: "Show Border", default: false }),
        ticks: field.choice(["none", "quarter", "hour", "minute"], {
          title: "Tick Marks",
          default: "hour",
        }),
      },
      { title: "Analog Options" },
    );
    const raw = z
      .object({
        border: z.boolean().default(false).meta({ title: "Show Border" }),
        ticks: z
          .enum(["none", "quarter", "hour", "minute"])
          .default("hour")
          .meta({ title: "Tick Marks" }),
      })
      .default({ border: false, ticks: "hour" })
      .meta({ title: "Analog Options" });
    parity(built, raw);
  });
});

describe("settings shape whole-schema parity", () => {
  test("area widget schema (name + area)", () => {
    const built = { name: field.text({ title: "Name" }), areaId: field.area() };
    const raw = z.object({
      name: z.string().optional().meta({ title: "Name" }),
      areaId: z.string().optional().meta({ formType: "area-picker", title: "Area" }),
    });
    expect(toFormSchema(built)).toEqual(z.toJSONSchema(raw, { unrepresentable: "any" }));
    expect(extractDefaults(built)).toEqual(raw.parse({}));
  });
});

// ---------------------------------------------------------------------------
// Type-inference parity gate (compile-time; tsc fails the build on mismatch).
// ---------------------------------------------------------------------------

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

const areaSchema = { name: field.text({ title: "Name" }), areaId: field.area() };
type _AreaMatchesRawZod = Expect<
  Equal<Infer<typeof areaSchema>, { name?: string | undefined; areaId?: string | undefined }>
>;

const mixedSchema = {
  name: field.text({ title: "Name" }),
  count: field.number({ title: "Count", default: 3 }),
  enabled: field.toggle({ title: "On" }),
  style: field.choice(["a", "b", "c"], { title: "Style", default: "a" }),
  ids: field.entities("light"),
};
type _MixedExact = Expect<
  Equal<
    Infer<typeof mixedSchema>,
    {
      name?: string | undefined;
      count: number;
      enabled: boolean;
      style: "a" | "b" | "c";
      ids: EntityList<"light">;
    }
  >
>;

// choice preserves the literal union, not widened to string
type _ChoiceLiteral = Expect<Equal<Infer<typeof mixedSchema>["style"], "a" | "b" | "c">>;

// number without a default is optional; with a default it is required
const optNum = { n: field.number({ title: "N" }) };
type _OptionalNumber = Expect<Equal<Infer<typeof optNum>["n"], number | undefined>>;

// Each `type _X = Expect<Equal<...>>` above is `true` only when inference matches;
// on drift it resolves to a tsc error under `typecheck:test`. Reference them here so
// the aliases are not flagged unused.
type _Assertions = [_AreaMatchesRawZod, _MixedExact, _ChoiceLiteral, _OptionalNumber];

test("type-inference assertions compile", () => {
  const asserted: _Assertions = [true, true, true, true];
  expect(asserted.every(Boolean)).toBe(true);
});

describe("what a field says", () => {
  const nodeOf = (built: Field<unknown, boolean>) =>
    (toFormSchema({ x: built }) as { properties: { x: Record<string, unknown> } }).properties.x;

  test("an entity field names the device a homeowner sees", () => {
    expect(nodeOf(field.entities("cover")).title).toBe("Blinds and doors");
    expect(nodeOf(field.entity("media_player")).title).toBe("Speaker or TV");
    expect(nodeOf(field.entities("light", { title: "Lamps" })).title).toBe("Lamps");
  });

  test("a domain word with no noun keeps the plain title", () => {
    expect(nodeOf(domainEntities("todo")).title).toBe("Entities");
    expect(nodeOf(domainEntity("todo")).title).toBe("Entity");
  });

  test("advanced and placeholder reach the form", () => {
    const node = nodeOf(field.text({ title: "Time zone", advanced: true, placeholder: "Local" }));
    expect(node.advanced).toBe(true);
    expect(node.placeholder).toBe("Local");
    expect(nodeOf(field.number({ title: "Cheap below", placeholder: "0.15" })).placeholder).toBe(
      "0.15",
    );
    expect(nodeOf(field.toggle({ title: "Seconds" })).advanced).toBeUndefined();
  });
});
