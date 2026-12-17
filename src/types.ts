import type { CapabilityGrant, ExampleSetup } from "@glasshome/widget-contract";
import type { BundledCatalog } from "@glasshome/widget-contract/i18n-format";
import type { JSX } from "@solidjs/web";
import type { Checked, Infer, SettingsShape } from "./framework/config/field";
import type { WhenCheck } from "./framework/config/when";

/**
 * Grid size constraint — number of columns (w) and rows (h).
 */
export interface GridSize {
  w: number;
  h: number;
}

/**
 * A curated showcase state for preview-image generation. Config references
 * demo-fixture entity ids; the preview harness renders it at `size` and
 * screenshots light + dark. `examples[0]` is the thumbnail.
 *
 * `at` is the instant the demo home shows (ISO 8601 with offset); `state`
 * rests demo devices in a named state before the widget mounts, by entity id.
 *
 * @template C - Widget configuration type
 */
export interface WidgetExample<C = Record<string, unknown>> extends ExampleSetup {
  config: C;
  size: GridSize;
  label?: string;
}

/**
 * What a widget declares about itself in `defineWidget`. Framework-agnostic: no SolidJS imports.
 * The build derives the rest of the published manifest (`name`, `defaultSize`, `schema`, versions).
 */
export interface WidgetManifest<C = Record<string, unknown>> {
  name?: string;
  description?: string;
  icon?: string;
  minSize: GridSize;
  maxSize: GridSize;
  defaultSize?: GridSize;
  capabilities?: CapabilityGrant[]; // HA access the widget requests; enforced by the host
  examples?: WidgetExample<C>[]; // Curated showcase states for auto-generated preview images
}

/** A migration step: the config as the previous version stored it in, the next version's out. */
export type MigrateStep = (config: Record<string, unknown>) => Record<string, unknown>;

/** What `check` reports for a config whose fields each pass alone. */
export interface CheckIssue<C> {
  field: keyof C & string;
  issue: string;
}

export type ValidateResult<C> =
  | { ok: true; config: C }
  | { ok: false; issues: { path: (string | number)[]; message: string }[] };

/** What a widget component receives. */
export type WidgetProps<S extends SettingsShape> = { config: Infer<S> };

declare const sealed: unique symbol;

/**
 * What `defineWidget` returns, for the widget's `export default`. Sealed: only the host reads
 * inside it, through `readDefinition` on `@glasshome/widget-sdk/host`.
 *
 * @template C - Widget configuration type
 */
export interface WidgetDefinition<C = Record<string, unknown>> {
  readonly [sealed]: { readonly config: C };
}

/** A definition as the host reads it through `readDefinition`; the runtime object `defineWidget` builds. */
export interface DefinitionFields<C = Record<string, unknown>, Shown = never> {
  manifest: WidgetManifest<C>;
  /** Steps keyed by the config version each one produces; the highest key is `configVersion`. */
  migrate?: Readonly<Record<number, MigrateStep>>;
  /** Reads the shown settings only, so only `validate` calls it; through `DefinitionFields<C>` it cannot be called. */
  check?: (config: Shown) => readonly CheckIssue<C>[];
  component: (props: { config: C }) => JSX.Element;
  /**
   * The widget's English: `import en from "./locales/en.json"`. TypeScript sees the file's own
   * shape (a flat key to message object); the build compiles it to a `BundledCatalog`.
   */
  messages?: BundledCatalog | Readonly<Record<string, string>>;
  configVersion: number;
  /** Shape errors, then `check` issues; `lookup` reads a catalog key's text in the active language. */
  validate: (config: unknown, lookup?: (key: string) => string | undefined) => ValidateResult<C>;
  schema: object;
  defaultConfig: C;
}

/** What `defineWidget` accepts. `S` is inferred from `settings`. */
export interface WidgetDefinitionInput<S extends SettingsShape> {
  manifest: WidgetManifest<Infer<S>>;
  settings?: S & WhenCheck<S>;
  migrate?: Readonly<Record<number, MigrateStep>>;
  check?: (config: Checked<S>) => readonly CheckIssue<Infer<S>>[];
  component: (props: WidgetProps<S>) => JSX.Element;
  messages?: BundledCatalog | Readonly<Record<string, string>>;
}
