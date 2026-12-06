/**
 * Framework Hooks - Barrel Export
 *
 * Hooks for widget development: context, dialog, entity group.
 */

// Context
export {
  type HostWidgetContext,
  type ServiceCallFn,
  WidgetCtx,
  type WidgetDashboard,
  type WidgetMaterial,
  type WidgetViewer,
  type WidgetDimensions,
  type WidgetStateStore,
} from "./use-widget-context";
export { useWidgetState } from "./use-widget-state";
export type { WidgetStateVerdict } from "@glasshome/widget-contract/state";
export { useWidget, type WidgetHandle, type WidgetMember } from "./use-widget";
// Dialog
export { useWidgetDialog, type WidgetDialogReturn } from "./use-widget-dialog";
// Entity Group
export {
  type AggregationPreset,
  type UseWidgetEntityGroupOptions,
  type UseWidgetEntityGroupResult,
  useWidgetEntityGroup,
} from "./use-widget-entity-group";
export { type EntityCommand, useEntityCommand } from "./use-entity-command";
