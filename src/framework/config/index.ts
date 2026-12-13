import { z, type ZodType } from "zod";
import type { EntityList, EntityRef } from "@glasshome/sync-layer";
import type { Kind } from "@glasshome/widget-contract";
import { declareImagePresets } from "../image-presets";
import { nounOf } from "./kind-nouns";
import {
  type Field,
  type Flat,
  type Infer,
  markField,
  markGroup,
  type SettingsShape,
  type GroupField,
  zodOf,
  zodShape,
} from "./field";
import type { WhenInput } from "./when";

export { type Field, type Infer, type SettingsShape } from "./field";

/** Hard ceiling for `field.list` max: each item is a rendered subtree and,
 * typically, an entity subscription (same class of reason previews cap examples). */
const LIST_MAX_ITEMS = 24;

type Issues = { issues?: Readonly<Record<string, string>> };
/** Folds the field under the form's "More settings", for what few homeowners change. */
type Shown = { advanced?: boolean };
/** Shown in the empty box: an example, or what empty means. */
type Hint = { placeholder?: string };
/** The setting shows only while this holds; hidden, it keeps its stored value and `check` skips it. */
type When<W> = { when?: W };

type TextOpts = Issues & Shown & Hint & { title: string; description?: string; default?: string };
type NumberOpts = Issues &
  Shown &
  Hint & {
    title: string;
    description?: string;
    min?: number;
    max?: number;
    default?: number;
  };
type ToggleOpts = Issues & Shown & { title: string; description?: string; default?: boolean };
type ChoiceOpts<T extends string> = Issues &
  Shown & {
    title: string;
    description?: string;
    default?: T;
    /** Display names for the options; the raw value shows without them. */
    labels?: Partial<Record<T, string>>;
    /** Icon per option (e.g. "mdi:floor-lamp"); set, the host shows the options as icon cards. */
    icons?: Partial<Record<T, string>>;
  };
type EntitiesOpts = Issues & Shown & { title?: string; description?: string; deviceClass?: string };

/** Every field's last keys: its issue wording, its condition and its fold. */
function shared(o: Issues & Shown & When<WhenInput>) {
  return { issues: o.issues, when: o.when, advanced: o.advanced };
}

/** Drop `undefined` values so meta output matches a hand-written `.meta({...})`. */
function meta(entries: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(entries)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function text<const W extends WhenInput = never>(
  o: TextOpts & When<W> & { default: string },
): Field<string, false, NoInfer<W>>;
function text<const W extends WhenInput = never>(
  o: TextOpts & When<W>,
): Field<string, true, NoInfer<W>>;
function text(o: TextOpts & When<WhenInput>): Field<string, boolean, WhenInput> {
  const base = o.default !== undefined ? z.string().default(o.default) : z.string().optional();
  return markField(
    base.meta(
      meta({
        title: o.title,
        description: o.description,
        placeholder: o.placeholder,
        ...shared(o),
      }),
    ),
  );
}

function number<const W extends WhenInput = never>(
  o: NumberOpts & When<W> & { default: number },
): Field<number, false, NoInfer<W>>;
function number<const W extends WhenInput = never>(
  o: NumberOpts & When<W>,
): Field<number, true, NoInfer<W>>;
function number(o: NumberOpts & When<WhenInput>): Field<number, boolean, WhenInput> {
  let base = z.number();
  if (o.min !== undefined) base = base.min(o.min);
  if (o.max !== undefined) base = base.max(o.max);
  const withDefault = o.default !== undefined ? base.default(o.default) : base.optional();
  return markField(
    withDefault.meta(
      meta({
        title: o.title,
        description: o.description,
        placeholder: o.placeholder,
        ...shared(o),
      }),
    ),
  );
}

function toggle<const W extends WhenInput = never>(
  o: ToggleOpts & When<W>,
): Field<boolean, false, NoInfer<W>> {
  return markField(
    z
      .boolean()
      .default(o.default ?? false)
      .meta(
        meta({
          title: o.title,
          description: o.description,
          ...shared(o),
        }),
      ),
  );
}

function choice<const T extends string, const W extends WhenInput = never>(
  values: readonly T[],
  o: ChoiceOpts<T> & When<W> & { default: T },
): Field<T, false, NoInfer<W>>;
function choice<const T extends string, const W extends WhenInput = never>(
  values: readonly T[],
  o: ChoiceOpts<T> & When<W>,
): Field<T, true, NoInfer<W>>;
function choice<const T extends string>(
  values: readonly T[],
  o: ChoiceOpts<T> & When<WhenInput>,
): Field<T, boolean, WhenInput> {
  const base = z.enum(values as unknown as [T, ...T[]]);
  const withDefault = o.default !== undefined ? base.default(o.default) : base.optional();
  return markField(
    withDefault.meta(
      meta({
        enum: [...values],
        title: o.title,
        description: o.description,
        labels: o.labels,
        icons: o.icons,
        ...shared(o),
      }),
    ),
  );
}

type ChoicesOpts<T extends string> = Issues &
  Shown & {
    title: string;
    description?: string;
    default?: readonly T[];
    labels?: Partial<Record<T, string>>;
  };

function choices<const T extends string, const W extends WhenInput = never>(
  values: readonly T[],
  o: ChoicesOpts<T> & When<W>,
): Field<T[], false, NoInfer<W>> {
  return markField(
    z
      .array(z.enum(values as unknown as [T, ...T[]]))
      .default([...(o.default ?? [])])
      .meta(
        meta({
          title: o.title,
          description: o.description,
          labels: o.labels,
          ...shared(o),
        }),
      ),
  );
}

function entityIds(
  domain: string,
  o: (EntitiesOpts & When<WhenInput>) | undefined,
  label: string,
  single: boolean,
) {
  return z
    .array(z.string())
    .default([])
    .meta(
      meta({
        domain,
        title: o?.title ?? nounOf(domain, single) ?? label,
        description: o?.description,
        deviceClass: o?.deviceClass,
        singleSelect: single ? true : undefined,
        issues: o?.issues,
        when: o?.when,
        advanced: o?.advanced,
      }),
    );
}

/** Entities of any domain word; `field.entities` narrows it to a kind, `hassField` keeps it open. */
export function domainEntities<const W extends WhenInput = never>(
  domain: string,
  o?: EntitiesOpts & When<W>,
): Field<readonly string[], false, NoInfer<W>> {
  return markField(entityIds(domain, o, "Entities", false));
}

/** One entity of any domain word; `field.entity` narrows it to a kind, `hassField` keeps it open. */
export function domainEntity<const W extends WhenInput = never>(
  domain: string,
  o?: EntitiesOpts & When<W>,
): Field<readonly [] | readonly [string], false, NoInfer<W>> {
  return markField(entityIds(domain, o, "Entity", true));
}

function area<const W extends WhenInput = never>(
  o?: { title?: string } & Issues & Shown & When<W>,
): Field<string, true, NoInfer<W>> {
  return markField(
    z
      .string()
      .optional()
      .meta(
        meta({
          formType: "area-picker",
          title: o?.title ?? "Area",
          issues: o?.issues,
          when: o?.when,
          advanced: o?.advanced,
        }),
      ),
  );
}

/**
 * Icon name (e.g. "mdi:lightbulb"). The host renders its icon picker; the
 * widget only declares that this field is an icon.
 */
function icon<const W extends WhenInput = never>(
  o: { title?: string; description?: string; default: string } & Issues & Shown & When<W>,
): Field<string, false, NoInfer<W>>;
function icon<const W extends WhenInput = never>(
  o?: { title?: string; description?: string } & Issues & Shown & When<W>,
): Field<string, true, NoInfer<W>>;
function icon(
  o?: { title?: string; description?: string; default?: string } & Issues & Shown & When<WhenInput>,
): Field<string, boolean, WhenInput> {
  const base = z.string().meta(
    meta({
      formType: "icon-picker",
      title: o?.title ?? "Icon",
      description: o?.description,
      issues: o?.issues,
      when: o?.when,
      advanced: o?.advanced,
    }),
  );
  return markField(o?.default !== undefined ? base.default(o.default) : base.optional());
}

/** A built-in picture: `thumb` travels in the manifest for the picker, `src` stays in the bundle. */
export interface ImagePresetSource {
  label: string;
  src: string;
  thumb: string;
}

type ImageOpts = Issues &
  Shown & {
    title?: string;
    description?: string;
    /** Built-in pictures the picker offers before the household's uploads. */
    presets?: Record<string, ImagePresetSource>;
  };

/**
 * Image id (an opaque handle, not a URL), or a picked preset. The host renders
 * its picker; the widget resolves the value with `imageSrc()`.
 */
function image<const W extends WhenInput = never>(
  o: ImageOpts & When<W> & { default: string },
): Field<string, false, NoInfer<W>>;
function image<const W extends WhenInput = never>(
  o?: ImageOpts & When<W>,
): Field<string, true, NoInfer<W>>;
function image(
  o?: ImageOpts & When<WhenInput> & { default?: string },
): Field<string, boolean, WhenInput> {
  const presets =
    o?.presets &&
    Object.fromEntries(
      Object.entries(o.presets).map(([key, p]) => [key, { label: p.label, thumb: p.thumb }]),
    );
  const base = z.string().meta(
    meta({
      formType: "image-picker",
      title: o?.title ?? "Image",
      description: o?.description,
      presets,
      issues: o?.issues,
      when: o?.when,
      advanced: o?.advanced,
    }),
  );
  if (o?.presets) declareImagePresets(base, o.presets);
  return markField(o?.default !== undefined ? base.default(o.default) : base.optional());
}

function stringList<const W extends WhenInput = never>(
  o: { title: string; description?: string } & Issues & Shown & When<W>,
): Field<string[], false, NoInfer<W>> {
  return markField(
    z
      .array(z.string())
      .default([])
      .meta(
        meta({
          title: o.title,
          description: o.description,
          ...shared(o),
        }),
      ),
  );
}

function group<S extends SettingsShape, const W extends WhenInput = never>(
  shape: S,
  o: { title?: string } & Issues & Shown & When<W> = {},
): GroupField<Infer<S>, NoInfer<W>, S> {
  const obj = z.object(zodShape(shape));
  const defaults = obj.safeParse({});
  const base: ZodType = obj;
  return markGroup(
    base
      .default(defaults.success ? defaults.data : {})
      .meta(meta({ title: o.title, ...shared(o) })),
    shape,
  );
}

type ListOpts = Issues &
  Shown & {
    title: string;
    description?: string;
    min?: number;
    max: number;
    addLabel?: string;
    /** Field name whose value captions the collapsed item row. Must exist in
     * every item (for variants: in `shared` or common to all variants). A name,
     * not a function: it has to survive JSON serialization. */
    labelField?: string;
  };

type VariantShapes = Record<string, SettingsShape>;

type VariantsOpts<V extends VariantShapes, S extends SettingsShape> = Issues &
  Shown & {
    title: string;
    description?: string;
    /** Display names for the discriminator Select, keyed by variant kind. */
    labels?: { [K in keyof V]?: string };
    /** Fields merged into every variant (variant-specific fields win on collision). */
    shared?: S;
  };

type VariantsOutput<D extends string, V extends VariantShapes, S extends SettingsShape> = {
  [K in keyof V & string]: Flat<Infer<S & V[K]> & { [P in D]: K }>;
}[keyof V & string];

/** Structural view of a zod def, for walking nested field trees. */
type WalkableDef = {
  shape?: Record<string, ZodType>;
  options?: readonly ZodType[];
  element?: ZodType;
  innerType?: ZodType;
};

function walkableDef(schema: ZodType): WalkableDef {
  return schema.def as WalkableDef;
}

function containsListField(schema: ZodType): boolean {
  const schemaMeta = z.globalRegistry.get(schema);
  if (schemaMeta?.formType === "list") return true;
  const def = walkableDef(schema);
  if (def.shape) return Object.values(def.shape).some(containsListField);
  if (def.options) return def.options.some(containsListField);
  if (def.element) return containsListField(def.element);
  if (def.innerType) return containsListField(def.innerType);
  return false;
}

function unwrap(schema: ZodType): ZodType {
  let current = schema;
  let inner = walkableDef(current).innerType;
  while (inner) {
    current = inner;
    inner = walkableDef(current).innerType;
  }
  return current;
}

/** Field names present in every possible item shape, or null when the item is
 * not an object/union of objects. */
function itemFieldNames(item: ZodType): ReadonlySet<string> | null {
  const def = walkableDef(unwrap(item));
  if (def.shape) return new Set(Object.keys(def.shape));
  if (def.options) {
    const sets: Array<ReadonlySet<string>> = [];
    for (const option of def.options) {
      const names = itemFieldNames(option);
      if (!names) return null;
      sets.push(names);
    }
    const [first, ...rest] = sets;
    if (!first) return null;
    const common = new Set<string>();
    for (const name of first) {
      if (rest.every((s) => s.has(name))) common.add(name);
    }
    return common;
  }
  return null;
}

/** Defaults for one variant: seed the discriminator, let the object fill field
 * defaults. `extractDefaults` alone parses `{}`, which a discriminated union
 * rejects (no discriminator), so the union carries this as its `.default()`. */
function variantDefaults(
  option: ZodType,
  discriminator: string,
  kind: string,
): Record<string, unknown> {
  const seed = { [discriminator]: kind };
  try {
    return option.parse(seed) as Record<string, unknown>;
  } catch {
    return seed;
  }
}

type Unconditioned<IW> = unknown extends IW
  ? unknown
  : [IW] extends [never]
    ? unknown
    : { readonly "a list item shows with its list, so it takes no when": never };

function list<T, IW, const W extends WhenInput = never>(
  itemField: Field<T, boolean, IW> & Unconditioned<IW>,
  o: ListOpts & When<W>,
): Field<T[], false, NoInfer<W>> {
  const item = zodOf(itemField);
  if (!Number.isInteger(o.max) || o.max < 1) {
    throw new Error(`field.list: max must be a positive integer, got ${o.max}`);
  }
  if (o.max > LIST_MAX_ITEMS) {
    throw new Error(`field.list: max ${o.max} exceeds the ceiling of ${LIST_MAX_ITEMS}`);
  }
  if (o.min !== undefined && (!Number.isInteger(o.min) || o.min < 0 || o.min > o.max)) {
    throw new Error(`field.list: min must be an integer between 0 and max, got ${o.min}`);
  }
  if (containsListField(item)) {
    throw new Error("field.list: a list item cannot contain another field.list (depth 1 only)");
  }
  if (o.labelField !== undefined) {
    const names = itemFieldNames(item);
    if (!names?.has(o.labelField)) {
      throw new Error(
        `field.list: labelField "${o.labelField}" must name a field present in every item`,
      );
    }
  }
  let arr = z.array(item);
  if (o.min !== undefined) arr = arr.min(o.min);
  arr = arr.max(o.max);
  const base: ZodType = arr;
  return markField(
    base.default([]).meta(
      meta({
        formType: "list",
        title: o.title,
        description: o.description,
        addLabel: o.addLabel,
        labelField: o.labelField,
        ...shared(o),
      }),
    ),
  );
}

function variants<
  D extends string,
  V extends VariantShapes,
  S extends SettingsShape = Record<never, never>,
  const W extends WhenInput = never,
>(
  discriminator: D,
  variantShapes: V,
  o: VariantsOpts<V, S> & When<W>,
): Field<VariantsOutput<D, V, S>, false, NoInfer<W>> {
  const kinds = Object.keys(variantShapes);
  const firstKind = kinds[0];
  if (firstKind === undefined) {
    throw new Error("field.variants: at least one variant is required");
  }
  if (o.shared && discriminator in o.shared) {
    throw new Error(
      `field.variants: shared fields cannot redefine the discriminator "${discriminator}"`,
    );
  }
  for (const [kind, shape] of Object.entries(variantShapes)) {
    if (discriminator in shape) {
      throw new Error(
        `field.variants: variant "${kind}" cannot redefine the discriminator "${discriminator}"`,
      );
    }
  }
  if (o.labels) {
    for (const labelKind of Object.keys(o.labels)) {
      if (!(labelKind in variantShapes)) {
        throw new Error(`field.variants: labels names unknown variant "${labelKind}"`);
      }
    }
  }
  // The literal comes last so no spread can shadow it (guards above make that a
  // hard error anyway, with a better message).
  const optionSchemas = Object.entries(variantShapes).map(([kind, shape]) =>
    z.object({
      ...zodShape(o.shared ?? {}),
      ...zodShape(shape),
      [discriminator]: z.literal(kind),
    }),
  );
  // Options are built with computed keys, so TS cannot see the discriminator
  // literal statically; the guards above make it a runtime invariant.
  const union = z.discriminatedUnion(
    discriminator,
    optionSchemas as unknown as readonly [
      z.core.$ZodTypeDiscriminable<D>,
      ...z.core.$ZodTypeDiscriminable<D>[],
    ],
  );
  const firstOption = optionSchemas[0];
  const base: ZodType = union;
  return markField(
    base.default(firstOption ? variantDefaults(firstOption, discriminator, firstKind) : {}).meta(
      meta({
        formType: "variants",
        discriminator,
        title: o.title,
        description: o.description,
        labels: o.labels,
        ...shared(o),
      }),
    ),
  );
}

const entities = <K extends Kind, const W extends WhenInput = never>(
  kind: K,
  o?: EntitiesOpts & When<W>,
): Field<EntityList<K>, false, NoInfer<W>> => markField(zodOf(domainEntities(kind, o)));
const entity = <K extends Kind, const W extends WhenInput = never>(
  kind: K,
  o?: EntitiesOpts & When<W>,
): Field<EntityRef<K>, false, NoInfer<W>> => markField(zodOf(domainEntity(kind, o)));

/** The setting kinds a widget declares, one builder per control the household sees. */
export const field = {
  text,
  number,
  toggle,
  choice,
  choices,
  entities,
  entity,
  area,
  icon,
  image,
  stringList,
  group,
  list,
  variants,
};
