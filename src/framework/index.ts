/**
 * Widget Framework - Main Barrel Export
 *
 * A SolidJS framework for building GlassHome widgets with minimal boilerplate.
 * This is the single entry point for the entire framework module.
 *
 * @example
 * ```tsx
 * import {
 *   Widget,
 *   useWidgetGestures,
 * } from "@glasshome/widget-sdk";
 *
 * export function MyWidget(props) {
 *   const gestures = useWidgetGestures(() => ({ tap: handleTap }));
 *
 *   return (
 *     <Widget>
 *       <Widget.Head icon="mdi:power" name="My Widget" />
 *       <Widget.Hero value="Active" />
 *     </Widget>
 *   );
 * }
 * ```
 */

// ============================================================================
// Core Components
// ============================================================================

export { Widget } from "./core/Widget";

// ============================================================================
// Sheet parts (what a held tile opens)
// ============================================================================

export {
  type PanelFact,
  PanelFacts,
  PanelRow,
  type PanelRowProps,
  PanelRows,
  PanelSection,
  type PanelSlide,
} from "./panel/panel";
export { PanelEntityRow } from "./panel/panel-entity";

// ============================================================================
// Dialog Components
// ============================================================================

export {
  buildDebugData,
  type WidgetDebugData,
  type WidgetDebugEntity,
  WidgetDialog,
  type SheetTile,
  type WidgetDialogProps,
  type WidgetDialogTab,
} from "./dialogs";

// ============================================================================
// Hooks
// ============================================================================

export {
  type AggregationPreset,
  type ServiceCallFn,
  type UseWidgetEntityGroupOptions,
  type UseWidgetEntityGroupResult,
  type EntityCommand,
  useEntityCommand,
  useWidget,
  useWidgetState,
  useWidgetDialog,
  useWidgetEntityGroup,
  type WidgetDashboard,
  type WidgetMaterial,
  type WidgetViewer,
  type WidgetStateStore,
  type WidgetStateVerdict,
  type WidgetDialogReturn,
  type WidgetDimensions,
  type WidgetHandle,
  type WidgetMember,
} from "./hooks";

// ============================================================================
// Language
// ============================================================================

export {
  type FormattedPart,
  type FormattedText,
  type Formatters,
  type NoFormatted,
  type NoFormattedFields,
  type StateEntity,
  type TemperatureOptions,
  type Translate,
  type TranslateArgs,
  type TranslateState,
  type TranslationTools,
  useTranslation,
  type WidgetI18n,
} from "./i18n";

// ============================================================================
// Gestures
// ============================================================================

export { type GestureHandlers, useWidgetGestures } from "./gestures/use-widget-gestures";

// ============================================================================
// Theming
// ============================================================================

export type { Tone } from "./theming";

// ============================================================================
// Config Schema Helpers
// ============================================================================

export {
  type ConfigShape,
  defineConfig,
  field,
  type Field,
  type ImagePresetSource,
  type Infer,
} from "./config";
export { imageSrc } from "./image-src";

// ============================================================================
// Types (re-export all)
// ============================================================================

export type { EntityView } from "./types";
