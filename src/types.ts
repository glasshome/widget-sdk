import type { CapabilityGrant } from "@glasshome/widget-contract";
import type { BundledCatalog } from "@glasshome/widget-contract/i18n-format";
import type { ZodType } from "zod";
import type { SettingsShape } from "./framework/config/field";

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
 * @template C - Widget configuration type
 */
export interface WidgetExample<C = Record<string, unknown>> {
  config: C;
  size: GridSize;
  label?: string;
}

/**
 * Widget manifest — declarative metadata about a widget.
 * Framework-agnostic: no SolidJS imports.
 */
export interface WidgetManifest<C = Record<string, unknown>> {
  name: string;
  description?: string;
  minSize: GridSize;
  maxSize: GridSize;
  defaultSize?: GridSize;
  sdkVersion: string;
  icon?: string;
  // major: L-C-028
  schema?: object; // Backward compat; auto-populated by vite plugin from configSchema
  // major: L-C-028
  defaultConfig?: Record<string, unknown>; // Backward compat; replaced by Zod .default() values
  configVersion?: number; // Per D-11: integer, bumped on breaking config changes
  capabilities?: CapabilityGrant[]; // HA access the widget requests; enforced by the host
  cssUrl?: string; // Set by the build when the widget emits a CSS file
  examples?: WidgetExample<C>[]; // Curated showcase states for auto-generated preview images
}

/**
 * A complete widget definition combining manifest metadata with a component.
 * The component return type is `any` so the type contract does not force SolidJS
 * (internally the runtime knows it is SolidJS, but widget authors code against
 * a stable contract that does not leak framework internals).
 *
 * @template C - Widget configuration type
 */
export interface WidgetDefinition<C = Record<string, unknown>> {
  manifest: WidgetManifest<C>;
  configSchema?: ZodType<C, unknown>; // compiled from the settings shape by defineWidget
  migrate?: (config: Record<string, unknown>, fromConfigVersion: number) => Record<string, unknown>; // Per D-13: optional migration function
  // major: L-C-031
  // oxlint-disable-next-line typescript/no-explicit-any -- public signature; tighten in 2.0
  component: (props: { config: C }) => any;
  /**
   * The widget's English: `import en from "./locales/en.json"`. TypeScript sees the file's own
   * shape (a flat key to message object); the build compiles it to a `BundledCatalog`.
   */
  messages?: BundledCatalog | Readonly<Record<string, string>>;
}

/** What `defineWidget` accepts: the definition with its settings as a shape of fields. */
export type WidgetDefinitionInput<C = Record<string, unknown>> = Omit<
  WidgetDefinition<C>,
  "configSchema"
> & { configSchema?: SettingsShape };
