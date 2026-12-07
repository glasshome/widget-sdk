/**
 * Widget Framework - Main Barrel Export
 *
 * A SolidJS framework for building GlassHome widgets with minimal boilerplate.
 * This is the single entry point for the entire framework module.
 *
 * @example
 * ```tsx
 * import { Widget } from "@glasshome/widget-sdk";
 *
 * export function MyWidget(props) {
 *   return (
 *     <Widget tap={handleTap}>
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
export type { PlainSlide, WidgetSlide } from "./gestures/widget-slide";

// ============================================================================
// Sheet parts (what a held tile opens)
// ============================================================================

export { Sheet, type SheetFact } from "./sheet/sheet";

// ============================================================================
// Hooks
// ============================================================================

export {
  type ServiceCallFn,
  type EntityCommand,
  useEntityCommand,
  useWidget,
  type WidgetDashboard,
  type WidgetMaterial,
  type WidgetViewer,
  type WidgetStateStore,
  type WidgetStateSetter,
  type WidgetStateVerdict,
  type SheetAction,
  type SheetPage,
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

export { useWidgetGestures } from "./gestures/use-widget-gestures";

// ============================================================================
// Theming
// ============================================================================

export type { Tone } from "./theming";

// ============================================================================
// Config Schema Helpers
// ============================================================================

export {
  field,
  type Field,
  type ImagePresetSource,
  type Infer,
  type SettingsShape,
} from "./config";
export { imageSrc } from "./image-src";

// ============================================================================
// Types (re-export all)
// ============================================================================

export type { EntityView, JsonValue } from "./types";
