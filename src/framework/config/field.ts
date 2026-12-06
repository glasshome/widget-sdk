import { z, type ZodType } from "zod";

declare const brand: unique symbol;

/** One setting. Opaque: only `field.*` makes one, and nothing here names zod. */
export interface Field<T, Optional extends boolean = false> {
  readonly [brand]: readonly [T, Optional];
}

export type SettingsShape = Readonly<Record<string, Field<unknown, boolean>>>;

type ValueOf<F> = F extends Field<infer T, boolean> ? T : never;
type OptionalKeys<S> = {
  [K in keyof S]: S[K] extends Field<unknown, true> ? K : never;
}[keyof S];
export type Flat<T> = { [K in keyof T]: T[K] };

/** The config a settings shape stores: optional fields become optional keys. */
export type Infer<S extends SettingsShape> = Flat<
  { [K in Exclude<keyof S, OptionalKeys<S>>]: ValueOf<S[K]> } & {
    [K in OptionalKeys<S>]?: ValueOf<S[K]>;
  }
>;

const made = new WeakSet<object>();

export function markField<T, Optional extends boolean = false>(
  schema: ZodType,
): Field<T, Optional> {
  made.add(schema);
  return schema as unknown as Field<T, Optional>;
}

export function zodOf(f: Field<unknown, boolean>): ZodType {
  if (!made.has(f))
    throw new Error("settings: a nested value is not a field; build it with field.*");
  return f as unknown as ZodType;
}

export function zodShape(shape: SettingsShape): Record<string, ZodType> {
  const out: Record<string, ZodType> = {};
  for (const [key, value] of Object.entries(shape)) {
    if (!made.has(value)) {
      throw new Error(`settings: "${key}" is not a field; build settings with field.*`);
    }
    out[key] = value as unknown as ZodType;
  }
  return out;
}

const compiled = new WeakMap<SettingsShape, z.ZodObject>();

export function compileShape(shape: SettingsShape): z.ZodObject {
  let obj = compiled.get(shape);
  if (!obj) {
    obj = z.object(zodShape(shape));
    compiled.set(shape, obj);
  }
  return obj;
}
