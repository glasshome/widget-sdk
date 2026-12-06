import { describe, expect, test } from "bun:test";
import { field } from "./config";
import { toFormSchema } from "./to-form-schema";

const configShape = () => ({
  title: field.text({ title: "Title", default: "Kitchen" }),
  areaId: field.area(),
  lights: field.entities("light", { title: "Lights" }),
});

describe("toFormSchema", () => {
  test("a choice lists its options in the order declared, integer-like values included", () => {
    const schema = toFormSchema({
      format: field.choice(["auto", "24", "12"], { title: "Format", default: "auto" }),
    }) as { properties: { format: { enum: string[] } } };
    expect(schema.properties.format.enum).toEqual(["auto", "24", "12"]);
  });

  test("returns the identical object for the same settings shape", () => {
    const shape = configShape();
    expect(toFormSchema(shape)).toBe(toFormSchema(shape));
  });

  test("returns separate results for two shape objects of the same fields", () => {
    const first = toFormSchema(configShape());
    const second = toFormSchema(configShape());
    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });

  test("keeps a result unchanged by a later call for another shape", () => {
    const shape = configShape();
    const before = structuredClone(toFormSchema(shape));
    toFormSchema({ other: field.number({ title: "Other" }) });
    expect(toFormSchema(shape)).toEqual(before);
  });

  test("injects field metadata into the JSON Schema", () => {
    expect(toFormSchema(configShape())).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        title: { default: "Kitchen", title: "Title", type: "string" },
        areaId: { formType: "area-picker", title: "Area", type: "string" },
        lights: {
          default: [],
          domain: "light",
          title: "Lights",
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["title", "lights"],
      additionalProperties: false,
    });
  });

  test("writes a field's issues onto its node", () => {
    const wire = toFormSchema({
      n: field.number({ title: "N", issues: { "too-big": "Too big" } }),
    }) as {
      properties: { n: { issues?: unknown } };
    };
    expect(wire.properties.n.issues).toEqual({ "too-big": "Too big" });
  });

  test("a single entity is a single-select list of its kind", () => {
    const wire = toFormSchema({ lights: field.entity("light") }) as {
      properties: Record<string, unknown>;
    };
    expect(wire.properties.lights).toMatchObject({
      type: "array",
      singleSelect: true,
      domain: "light",
    });
  });

  test("refuses a value that field.* did not make", () => {
    const notAField = { x: { not: "a field" } } as unknown as Parameters<typeof toFormSchema>[0];
    expect(() => toFormSchema(notAField)).toThrow('"x" is not a field');
  });
});
