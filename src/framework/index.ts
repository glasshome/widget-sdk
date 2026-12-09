// ============================================================================
// Core Components
// ============================================================================

export { Widget } from "./core/Widget";
export type { PlainSlide, WidgetSlide } from "./gestures/widget-slide";

// ============================================================================
// Sheet parts (what a held widget opens)
// ============================================================================

export { Sheet, type SheetFact } from "./sheet/sheet";

// ============================================================================
// Hooks
// ============================================================================

export {
  type EntityCommand,
  useEntityCommand,
  useWidget,
  type WidgetDashboard,
  type WidgetMaterial,
  type WidgetStateSetter,
  type WidgetStateVerdict,
  type SheetAction,
  type SheetPage,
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
