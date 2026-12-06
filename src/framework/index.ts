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
 *       <Widget.Icon icon={<Power />} color="blue" />
 *       <Widget.Title>My Widget</Widget.Title>
 *       <Widget.Status>Active</Widget.Status>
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
// Slot Components (also available via Widget.Icon etc.)
// ============================================================================

export { WidgetContent } from "./components/WidgetContent";
export { WidgetIcon } from "./components/WidgetIcon";
export { WidgetStatus } from "./components/WidgetStatus";
export { WidgetTitle } from "./components/WidgetTitle";
export { WidgetValue } from "./components/WidgetValue";
export {
  WidgetAction,
  WidgetBackdrop,
  WidgetChip,
  WidgetChoice,
  WidgetControls,
  WidgetGlyph,
  WidgetHead,
  WidgetHero,
  WidgetLayer,
  WidgetStepper,
} from "./components/anatomy";
export { type Confirm, useConfirm } from "./hooks/use-confirm";

// ============================================================================
// Background Components
// ============================================================================

export { WidgetSliderFill } from "./backgrounds/WidgetSliderFill";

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
export { isPanelControllable, PanelEntityRow } from "./panel/panel-entity";

// ============================================================================
// Dialog Components
// ============================================================================

export {
  buildDebugData,
  WidgetDebugTab,
  type WidgetDebugData,
  type WidgetDebugEntity,
  WidgetDebugView,
  WidgetDialog,
  type SheetTile,
  useSheetDormant,
  type WidgetDialogProps,
  type WidgetDialogTab,
} from "./dialogs";

// ============================================================================
// Hooks
// ============================================================================

export {
  type AggregationPreset,
  type ReactiveWidgetContext,
  type ServiceCallFn,
  type UseWidgetEntityGroupOptions,
  type UseWidgetEntityGroupResult,
  type Daylight,
  type DaylightPhase,
  useDaylight,
  type EntityCommand,
  type EntityCommandOptions,
  useEntityCommand,
  useIntersectionPause,
  useReducedMotion,
  useWidgetContext,
  useWidgetDashboard,
  useMaterial,
  useWidgetViewer,
  useWidgetState,
  useWidgetDialog,
  useWidgetDimensions,
  useWidgetEntityGroup,
  WidgetCtx,
  type WidgetDashboard,
  type WidgetMaterial,
  type WidgetViewer,
  type WidgetStateStore,
  type WidgetStateVerdict,
  type WidgetDialogReturn,
  type WidgetDimensions,
  type WidgetDimensionsAccessor,
  WidgetSizeCtx,
} from "./hooks";

// ============================================================================
// Language
// ============================================================================

export {
  asset,
  formatDate,
  formatDateParts,
  type FormattedPart,
  type FormattedText,
  type Formatters,
  formatNumber,
  formatRelative,
  formatTemperature,
  HostI18nContext,
  type NoFormatted,
  type NoFormattedFields,
  type StateEntity,
  t,
  type TemperatureOptions,
  type Translate,
  type TranslateArgs,
  translateState,
  type TranslateState,
  type TranslationTools,
  useTranslation,
  type WidgetI18n,
  zonedTime,
  type ZonedTime,
} from "./i18n";

// ============================================================================
// Gestures
// ============================================================================

export { type GestureHandlers, useWidgetGestures } from "./gestures/use-widget-gestures";

// ============================================================================
// Theming
// ============================================================================

export { injectTokens, type SvgColorKey, svgColors, type Tone, ToneSchema } from "./theming";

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
// Utilities
// ============================================================================

export { copyText } from "@glasshome/ui";
export { type CopyState, useCopyText } from "@glasshome/ui/solid";
export {
  calculateLightGroup,
  calculateSensorGroup,
  countActiveEntities,
  getEntityAttribute,
  isEntityActive,
  type LightGroupResult,
  type SensorGroupResult,
  type SensorGroupType,
} from "./utils";

// ============================================================================
// Types (re-export all)
// ============================================================================

export type { EntityView, WidgetStyles, WidgetVariantConfig } from "./types";
