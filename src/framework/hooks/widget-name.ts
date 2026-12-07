import type { DefinitionInfo } from "../definition-context";
import { catalogLookup } from "../i18n/lookup";
import type { HostWidgetContext } from "./use-widget-context";
import { widgetRegistry } from "./widget-registry";

/** The home's name for the widget, else its first entity field's friendly names or its area's name, else the localized manifest name. */
export function widgetNameOf(
  ctx: HostWidgetContext | null | undefined,
  definition: DefinitionInfo | null,
): string {
  return (
    ctx?.name?.() ||
    widgetRegistry(ctx)?.fieldName() ||
    catalogLookup(ctx?.i18n?.())?.("manifest.name") ||
    definition?.name ||
    ""
  );
}
