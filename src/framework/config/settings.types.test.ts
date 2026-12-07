import { expect, expectTypeOf, test } from "bun:test";
import type { EntityList, EntityRef } from "@glasshome/sync-layer";
import type { EntityView } from "@glasshome/sync-layer";
import type { Accessor } from "solid-js";
import { z } from "zod";
import { useEntities, useEntity } from "../../data";
import { type Field, type Infer, type SettingsShape, field } from "./index";

const settings = {
  lights: field.entity("light"),
  room: field.group({ dim: field.number({ title: "Dim", default: 40 }) }),
};
const many = { lamps: field.entities("light") };

test("a shape infers its config, optional fields as optional keys", () => {
  expectTypeOf<Infer<typeof settings>>().toEqualTypeOf<{
    lights: EntityRef<"light">;
    room: { dim: number };
  }>();
  expectTypeOf<Infer<typeof settings>["lights"]>().toExtend<readonly [] | readonly [string]>();
  const optional = { n: field.number({ title: "N" }) };
  expectTypeOf<Infer<typeof optional>>().toEqualTypeOf<{ n?: number | undefined }>();
  expect(Object.keys(settings)).toEqual(["lights", "room"]);
});

test("field.entity reads as one entity and field.entities as a list that keeps its kind", () => {
  const read = (config: Infer<typeof settings>) => useEntity(() => config.lights);
  expectTypeOf(read).returns.toEqualTypeOf<Accessor<EntityView<"light"> | undefined>>();
  expectTypeOf<Infer<typeof many>["lamps"]>().toEqualTypeOf<EntityList<"light">>();
  const readMany = (config: Infer<typeof many>) => useEntities(() => config.lamps);
  expectTypeOf(readMany).returns.toEqualTypeOf<Accessor<readonly EntityView<"light">[]>>();
  const readOne = (config: Infer<typeof many>) =>
    // @ts-expect-error a field list is not one entity
    useEntity(() => config.lamps);
  expectTypeOf(readOne).toBeFunction();
  const readPlain = (xs: { xs: readonly string[] }) =>
    // @ts-expect-error a list is not one entity
    useEntity(() => xs.xs);
  expectTypeOf(readPlain).toBeFunction();
});

test("a zod value is not a Field", () => {
  // @ts-expect-error zod is not a Field
  const bad: SettingsShape = { x: z.string() };
  expectTypeOf(bad).toBeObject();
});

test("field.group takes a shape alone, and a helper's loose optionality reads as required", () => {
  const titled = { g: field.group({ on: field.toggle({ title: "On" }) }, { title: "G" }) };
  expectTypeOf<Infer<typeof titled>>().toEqualTypeOf<{ g: { on: boolean } }>();
  const loose = { n: {} as Field<string, boolean> };
  expectTypeOf<Infer<typeof loose>>().toEqualTypeOf<{ n: string }>();
});

test("a nested value that field.* did not make is refused", () => {
  const notAField = { x: 1 } as unknown as Field<string>;
  expect(() => field.list(notAField, { title: "L", max: 2 })).toThrow("not a field");
});
