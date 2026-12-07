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
export type { WidgetStateSetter } from "./use-widget-state";
export type { WidgetStateVerdict } from "@glasshome/widget-contract/state";
export { useWidget, type WidgetHandle, type WidgetMember } from "./use-widget";
export type { SheetAction, SheetPage } from "../sheet/page-stack";
export { type EntityCommand, useEntityCommand } from "./use-entity-command";
