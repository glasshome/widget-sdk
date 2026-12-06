import { readBundled } from "@glasshome/widget-contract/i18n-format";
import { createComponent } from "solid-js";
import { ImagePresetsProvider } from "./framework/image-presets";
import { I18nProvider } from "./framework/i18n/provider";
import { compileShape, type SettingsShape } from "./framework/config/field";
import { extractDefaults, imagePresetsOf, toFormSchema } from "./framework/to-form-schema";
import type { WidgetDefinition, WidgetDefinitionInput } from "./types";

const wrapped = new WeakSet<object>();

function wrapComponent<C>(
  definition: WidgetDefinition<C>,
  settings: SettingsShape | undefined,
): void {
  const presets = settings ? imagePresetsOf(settings) : {};
  const messages = definition.messages !== undefined ? readBundled(definition.messages) : undefined;
  const hasPresets = Object.keys(presets).length > 0;
  if (!messages && !hasPresets) return;
  let component = definition.component;
  if (hasPresets) {
    const inner = component;
    component = (props) =>
      createComponent(ImagePresetsProvider, {
        presets,
        get children() {
          return createComponent(inner, props);
        },
      });
  }
  if (messages) {
    const inner = component;
    component = (props) =>
      createComponent(I18nProvider, {
        messages,
        get children() {
          return createComponent(inner, props);
        },
      });
  }
  definition.component = component;
  wrapped.add(component);
}

/**
 * Define a widget and return its definition for registration with the dashboard.
 *
 * When `configSchema` (a shape of `field.*` settings) is provided, auto-populates `manifest.schema` (JSON Schema)
 * and `manifest.defaultConfig`, which existing consumers still read.
 * When `messages` is provided, the component renders with them as its English.
 * The built-in pictures its `field.image` settings declare resolve through `imageSrc()`.
 *
 * @template C - Widget configuration type
 */
export function defineWidget<C = Record<string, unknown>>(
  input: WidgetDefinitionInput<C>,
): WidgetDefinition<C> {
  const { configSchema: settings, ...rest } = input;
  const definition: WidgetDefinition<C> = settings
    ? {
        ...rest,
        configSchema: compileShape(settings) as unknown as WidgetDefinition<C>["configSchema"],
      }
    : rest;
  // major: L-C-028
  if (settings) {
    if (!definition.manifest.schema) {
      definition.manifest.schema = toFormSchema(settings);
    }
    if (!definition.manifest.defaultConfig) {
      definition.manifest.defaultConfig = extractDefaults(settings);
    }
  }
  if (!wrapped.has(definition.component)) wrapComponent(definition, settings);
  return definition;
}
