import type { DefinitionFields, WidgetDefinition } from "../types";

type StoredConfigDefinition = Pick<
  DefinitionFields<unknown>,
  "configVersion" | "migrate" | "validate" | "defaultConfig"
>;

/** The host's one view inside a definition: the object `defineWidget` built, unchanged. */
export function readDefinition<C>(definition: WidgetDefinition<C>): DefinitionFields<C> {
  return definition as unknown as DefinitionFields<C>;
}

/** Why a stored config fell to the defaults: the step that threw, the issues that refused it, or a validate that threw. */
export type StoredConfigFailure =
  | { kind: "step"; key: number; error: unknown }
  | { kind: "invalid"; issues: { path: (string | number)[]; message: string }[] }
  | { kind: "threw"; error: unknown };

export type StoredConfig =
  | { config: Record<string, unknown>; migrated: boolean; failed: false }
  | {
      config: Record<string, unknown>;
      migrated: boolean;
      failed: true;
      reason: StoredConfigFailure;
    };

const asRecord = (value: unknown): Record<string, unknown> => value as Record<string, unknown>;

function isValidateResult(value: unknown): value is ReturnType<StoredConfigDefinition["validate"]> {
  if (typeof value !== "object" || value === null) return false;
  const result = value as { ok?: unknown; config?: unknown; issues?: unknown };
  if (result.ok === true) return typeof result.config === "object" && result.config !== null;
  return result.ok === false && Array.isArray(result.issues);
}

/** The one door a stored config passes to become one the widget renders: migrate, validate, stamp. */
export function resolveStoredConfig(
  definition: StoredConfigDefinition,
  stored: Record<string, unknown>,
): StoredConfig {
  const storedVersion = typeof stored.configVersion === "number" ? stored.configVersion : 1;
  const defaults = asRecord(definition.defaultConfig);
  const steps = Object.entries(definition.migrate ?? {})
    .map(([key, step]) => ({ key: Number(key), step }))
    .filter(({ key }) => key > storedVersion)
    .sort((a, b) => a.key - b.key);
  const migrated = steps.length > 0;
  let config = { ...stored };
  for (const { key, step } of steps) {
    try {
      config = step(config);
    } catch (error) {
      return { config: defaults, migrated, failed: true, reason: { kind: "step", key, error } };
    }
  }
  let result: ReturnType<typeof definition.validate>;
  try {
    result = definition.validate(config);
    if (!isValidateResult(result)) throw new TypeError("validate returned a malformed result");
  } catch (error) {
    return { config: defaults, migrated, failed: true, reason: { kind: "threw", error } };
  }
  if (!result.ok) {
    return {
      config: defaults,
      migrated,
      failed: true,
      reason: { kind: "invalid", issues: result.issues },
    };
  }
  return {
    config: {
      ...asRecord(result.config),
      configVersion: Math.max(storedVersion, definition.configVersion),
    },
    migrated,
    failed: false,
  };
}
