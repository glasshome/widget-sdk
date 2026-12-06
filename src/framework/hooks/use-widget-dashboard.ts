import { useContext } from "solid-js";
import { type WidgetDashboard, WidgetCtx } from "./use-widget-context";

export const EMPTY_DASHBOARD: WidgetDashboard = { name: "", icon: "", areaId: null };

export function useWidgetDashboard(): () => WidgetDashboard {
  const ctx = useContext(WidgetCtx);
  return () => ctx?.dashboard() ?? EMPTY_DASHBOARD;
}
