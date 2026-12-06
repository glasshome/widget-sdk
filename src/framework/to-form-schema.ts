import { z } from "zod";
import type { ImagePresetSource } from "./config";
import { compileShape, type SettingsShape } from "./config/field";
import { type ImagePresets, presetsDeclaredBy } from "./image-presets";

const built = new WeakMap<SettingsShape, object>();
const pictures = new WeakMap<SettingsShape, ImagePresets>();

/**
 * Convert a settings shape to JSON Schema with custom metadata injected.
 *
 * Widget field helpers attach metadata via `.meta()` (e.g. `{ domain: "light" }`,
 * `{ formType: "area-picker" }`). The `override` callback reads these from
 * `z.globalRegistry` and merges them into the JSON Schema output so the
 * form renderer can detect custom field types.
 *
 * The conversion runs once per shape object; every caller of the same shape
 * receives the same result, so read it and never change it.
 */
export function toFormSchema(shape: SettingsShape): object {
  let form = built.get(shape);
  if (!form) {
    form = buildFormSchema(shape);
    built.set(shape, form);
  }
  return form;
}

/** Every built-in picture a settings schema's `field.image` fields declare; the first of a repeated key wins. */
export function imagePresetsOf(shape: SettingsShape): ImagePresets {
  toFormSchema(shape);
  return pictures.get(shape) ?? {};
}

function buildFormSchema(shape: SettingsShape): object {
  const found: Record<string, ImagePresetSource> = {};
  pictures.set(shape, found);
  return z.toJSONSchema(compileShape(shape), {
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
 * Extract default config values from a settings shape.
 * Fields with `.default()` get their default value; optional fields without
 * defaults are omitted. Returns empty object on parse failure.
 */
export function extractDefaults(shape: SettingsShape): Record<string, unknown> {
  const schema = compileShape(shape);
  try {
    return schema.parse({}) as Record<string, unknown>;
  } catch {
    return {};
  }
}
