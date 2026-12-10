import type { DefinitionInfo } from "../definition-context";
import { catalogLookup } from "../i18n/lookup";
import type { HostWidgetContext } from "./use-widget-context";
import { widgetRegistry } from "./widget-registry";

/** The home's name for the widget, else its area's name, else its one entity's name, else the localized manifest name, else the published one. */
export function widgetNameOf(
  ctx: HostWidgetContext | null | undefined,
  definition: DefinitionInfo | null,
): string {
  return (
    ctx?.name?.() ||
    widgetRegistry(ctx)?.fieldName() ||
    catalogLookup(ctx?.i18n?.())?.("manifest.name") ||
    ctx?.manifestName?.() ||
    definition?.name ||
    ""
  );
}
