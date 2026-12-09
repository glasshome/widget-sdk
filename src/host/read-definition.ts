import type { DefinitionFields, WidgetDefinition } from "../types";

/** The host's one view inside a definition: the object `defineWidget` built, unchanged. */
export function readDefinition<C>(definition: WidgetDefinition<C>): DefinitionFields<C> {
  return definition as unknown as DefinitionFields<C>;
}
