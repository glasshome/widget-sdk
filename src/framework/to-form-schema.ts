import type { ZodType } from "zod";
import type { ImagePresetSource } from "./config";
import { compileShape, type SettingsShape } from "./config/field";
import { writeFormSchema } from "./form-schema-writer";
import { type ImagePresets, presetsDeclaredBy } from "./image-presets";

const built = new WeakMap<SettingsShape, object>();
const pictures = new WeakMap<SettingsShape, ImagePresets>();

/**
 * A settings shape as the JSON Schema its form renders, written once per shape object; every caller
 * of the same shape receives the same result, so read it and never change it.
 */
export function toFormSchema(shape: SettingsShape): object {
  let form = built.get(shape);
  if (!form) {
    form = writeFormSchema(shape);
    built.set(shape, form);
  }
  return form;
}

type Children = {
  shape?: Record<string, ZodType>;
  options?: readonly ZodType[];
  element?: ZodType;
  innerType?: ZodType;
};

function collectPresets(node: ZodType, found: Record<string, ImagePresetSource>): void {
  const presets = presetsDeclaredBy(node);
  if (presets) for (const [key, preset] of Object.entries(presets)) found[key] ??= preset;
  const def = node.def as Children;
  for (const child of Object.values(def.shape ?? {})) collectPresets(child, found);
  for (const child of def.options ?? []) collectPresets(child, found);
  if (def.element) collectPresets(def.element, found);
  if (def.innerType) collectPresets(def.innerType, found);
}

/** Every built-in picture a settings schema's `field.image` fields declare; the first of a repeated key wins. */
export function imagePresetsOf(shape: SettingsShape): ImagePresets {
  let found = pictures.get(shape);
  if (!found) {
    const collected: Record<string, ImagePresetSource> = {};
    collectPresets(compileShape(shape), collected);
    found = collected;
    pictures.set(shape, found);
  }
  return found;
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
