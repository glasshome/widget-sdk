import type { SettingsShape } from "./config/field";
import { toFormSchema } from "./to-form-schema";

/** The settings key of the first entity field, which a sheet's `scope` and the Head's `active` read. */
const keys = new WeakMap<SettingsShape, string | undefined>();

export function firstEntityKey(shape: SettingsShape): string | undefined {
  if (keys.has(shape)) return keys.get(shape);
  const key = findKey(shape);
  keys.set(shape, key);
  return key;
}

function findKey(shape: SettingsShape): string | undefined {
  const properties = (toFormSchema(shape) as { properties?: Record<string, { domain?: unknown }> })
    .properties;
  return Object.entries(properties ?? {}).find(([, node]) => typeof node.domain === "string")?.[0];
}
