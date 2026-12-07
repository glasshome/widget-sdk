import type { SettingsShape } from "./config/field";
import { toFormSchema } from "./to-form-schema";

const keys = new WeakMap<SettingsShape, readonly string[]>();

/** The settings keys of every entity field, in order. */
export function entityKeys(shape: SettingsShape): readonly string[] {
  const held = keys.get(shape);
  if (held) return held;
  const properties = (toFormSchema(shape) as { properties?: Record<string, { domain?: unknown }> })
    .properties;
  const found = Object.entries(properties ?? {})
    .filter(([, node]) => typeof node.domain === "string")
    .map(([key]) => key);
  keys.set(shape, found);
  return found;
}

const areaKeys = new WeakMap<SettingsShape, string | undefined>();

/** The settings key of the first area field, whose area names a widget the home never named. */
export function firstAreaKey(shape: SettingsShape): string | undefined {
  if (areaKeys.has(shape)) return areaKeys.get(shape);
  const properties = (
    toFormSchema(shape) as { properties?: Record<string, { formType?: unknown }> }
  ).properties;
  const found = Object.entries(properties ?? {}).find(
    ([, node]) => node.formType === "area-picker",
  )?.[0];
  areaKeys.set(shape, found);
  return found;
}

/** The settings key of the first entity field, which a sheet's `scope` and the Head's `active` read. */
export const firstEntityKey = (shape: SettingsShape): string | undefined => entityKeys(shape)[0];

/** The entity ids one entity field stores: a list, one id, or none. */
function idsIn(config: Record<string, unknown>, key: string): readonly string[] {
  const value = config[key];
  if (Array.isArray(value)) return value.filter((id): id is string => typeof id === "string");
  return typeof value === "string" && value !== "" ? [value] : [];
}

/** The ids of the first entity field a widget's config stores, which a sheet's `scope` reads. */
export function firstEntityIds(
  definition: { settings: SettingsShape; config: () => Record<string, unknown> } | null | undefined,
): readonly string[] {
  const key = definition ? firstEntityKey(definition.settings) : undefined;
  return definition && key ? idsIn(definition.config(), key) : [];
}

/** The ids every entity field of a widget's config stores, once each. */
export function allEntityIds(
  definition: { settings: SettingsShape; config: () => Record<string, unknown> } | null | undefined,
): readonly string[] {
  if (!definition) return [];
  const config = definition.config();
  return [...new Set(entityKeys(definition.settings).flatMap((key) => idsIn(config, key)))];
}
