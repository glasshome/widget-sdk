import { z, type ZodType } from "zod";
import type { ImagePresetSource } from "./config";
import { type ImagePresets, presetsDeclaredBy } from "./image-presets";

const built = new WeakMap<ZodType, object>();
const pictures = new WeakMap<ZodType, ImagePresets>();

/**
 * Convert a Zod config schema to JSON Schema with custom metadata injected.
 *
 * Widget field helpers attach metadata via `.meta()` (e.g. `{ domain: "light" }`,
 * `{ formType: "area-picker" }`). The `override` callback reads these from
 * `z.globalRegistry` and merges them into the JSON Schema output so the
 * form renderer can detect custom field types.
 *
 * The conversion runs once per schema object; every caller of the same schema
 * receives the same result, so read it and never change it.
 */
export function toFormSchema(schema: ZodType): object {
  let form = built.get(schema);
  if (!form) {
    form = buildFormSchema(schema);
    built.set(schema, form);
  }
  return form;
}

/** Every built-in picture a settings schema's `field.image` fields declare; the first of a repeated key wins. */
export function imagePresetsOf(schema: ZodType): ImagePresets {
  toFormSchema(schema);
  return pictures.get(schema) ?? {};
}

function buildFormSchema(schema: ZodType): object {
  const found: Record<string, ImagePresetSource> = {};
  pictures.set(schema, found);
  return z.toJSONSchema(schema, {
    override: (ctx) => {
      const presets = presetsDeclaredBy(ctx.zodSchema);
      if (presets) for (const [key, preset] of Object.entries(presets)) found[key] ??= preset;
      const meta = z.globalRegistry.get(ctx.zodSchema);
      if (meta && typeof meta === "object" && Object.keys(meta).length > 0) {
        return { ...ctx.jsonSchema, ...meta };
      }
      return ctx.jsonSchema;
    },
  });
}

/**
 * Extract default config values from a Zod schema.
 * Fields with `.default()` get their default value; optional fields without
 * defaults are omitted. Returns empty object on parse failure.
 */
export function extractDefaults(schema: ZodType): Record<string, unknown> {
  try {
    return schema.parse({}) as Record<string, unknown>;
  } catch {
    return {};
  }
}
