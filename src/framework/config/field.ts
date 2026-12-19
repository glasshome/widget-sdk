import { z, type ZodType } from "zod";

declare const brand: unique symbol;
declare const inner: unique symbol;

/** One setting. Opaque: only `field.*` makes one, and nothing here names zod. `When` is its own condition. */
export interface Field<T, Optional extends boolean = false, When = unknown> {
  readonly [brand]: readonly [T, Optional, When];
}

/** A `field.group`, which also carries the shape it was made from. */
export type GroupField<T, When, S> = Field<T, false, When> & { readonly [inner]: S };

export type SettingsShape = Readonly<Record<string, Field<unknown, boolean, unknown>>>;

type ValueOf<F> = F extends Field<infer T, boolean, unknown> ? T : never;
type OptionalKeys<S> = {
  [K in keyof S]: S[K] extends Field<unknown, true, unknown> ? K : never;
}[keyof S];

// A field typed by hand as `Field<T>` states no condition the type system can check.
type OwnWhen<F> =
  F extends Field<unknown, boolean, infer W> ? (unknown extends W ? never : W) : never;
type InnerOf<F> = F extends { readonly [inner]: infer S } ? S : never;

/** Every condition the fields of a shape state, its groups' included. */
export type WhensOf<S> = {
  [K in keyof S]:
    | OwnWhen<S[K]>
    | ([InnerOf<S[K]>] extends [never] ? never : WhensOf<InnerOf<S[K]>>);
}[keyof S];
export type Flat<T> = { [K in keyof T]: T[K] };

/** The config a settings shape stores: optional fields become optional keys. */
export type Infer<S extends SettingsShape> = Flat<
  { [K in Exclude<keyof S, OptionalKeys<S>>]: ValueOf<S[K]> } & {
    [K in OptionalKeys<S>]?: ValueOf<S[K]>;
  }
>;

// A hand-typed `Field<T>` may carry a when, so it counts as one.
type Hideable<S> = {
  [K in keyof S]: S[K] extends Field<unknown, boolean, infer W>
    ? [W] extends [never]
      ? never
      : K
    : never;
}[keyof S];
type CheckedValue<F> = [InnerOf<F>] extends [never] ? ValueOf<F> : Checked<InnerOf<F>>;

/** The config `check` reads: a setting with a condition may be missing, since a hidden one is removed first. */
export type Checked<S> = Flat<
  { [K in Exclude<keyof S, OptionalKeys<S> | Hideable<S>>]: CheckedValue<S[K]> } & {
    [K in OptionalKeys<S> | Hideable<S>]?: CheckedValue<S[K]>;
  }
>;

const made = new WeakSet<object>();

export function markField<T, Optional extends boolean = false, When = never>(
  schema: ZodType,
): Field<T, Optional, When> {
  made.add(schema);
  return schema as unknown as Field<T, Optional, When>;
}

const groups = new WeakMap<object, SettingsShape>();

export function markGroup<T, When, S extends SettingsShape>(
  schema: ZodType,
  shape: S,
): GroupField<T, When, S> {
  groups.set(schema, shape);
  return markField(schema) as GroupField<T, When, S>;
}

/** The shape a `field.group` was made from. */
export function groupShape(f: Field<unknown, boolean, unknown>): SettingsShape | undefined {
  return groups.get(f);
}

export function zodOf(f: Field<unknown, boolean, unknown>): ZodType {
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
