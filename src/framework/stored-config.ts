import type { WidgetDefinition } from "../types";

type StoredConfigDefinition = Pick<
  WidgetDefinition<unknown>,
  "configVersion" | "migrate" | "validate" | "defaultConfig"
>;

export interface StoredConfig {
  config: Record<string, unknown>;
  migrated: boolean;
  failed: boolean;
}

const asRecord = (value: unknown): Record<string, unknown> => value as Record<string, unknown>;

/** The one door a stored config passes to become one the widget renders: migrate, validate, stamp. */
export function resolveStoredConfig(
  definition: StoredConfigDefinition,
  stored: Record<string, unknown>,
): StoredConfig {
  const storedVersion = typeof stored.configVersion === "number" ? stored.configVersion : 1;
  const defaults = { config: asRecord(definition.defaultConfig), migrated: false, failed: true };
  const steps = Object.entries(definition.migrate ?? {})
    .map(([key, step]) => ({ key: Number(key), step }))
    .filter(({ key }) => key > storedVersion)
    .sort((a, b) => a.key - b.key);
  let config = { ...stored };
  try {
    for (const { step } of steps) config = step(config);
  } catch {
    return { ...defaults, migrated: true };
  }
  const result = definition.validate(config);
  const migrated = steps.length > 0;
  if (!result.ok) return { ...defaults, migrated };
  return {
    config: {
      ...asRecord(result.config),
      configVersion: Math.max(storedVersion, definition.configVersion),
    },
    migrated,
    failed: false,
  };
}
