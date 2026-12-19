import { readBundled } from "@glasshome/widget-contract/i18n-format";
import { createComponent } from "solid-js";
import { DefinitionContext, type DefinitionInfo } from "./framework/definition-context";
import { ImagePresetsProvider } from "./framework/image-presets";
import { I18nProvider } from "./framework/i18n/provider";
import {
  type Checked,
  compileShape,
  type Infer,
  type SettingsShape,
} from "./framework/config/field";
import { extractDefaults, imagePresetsOf, toFormSchema } from "./framework/to-form-schema";
import {
  conditionedPaths,
  hiddenSettings,
  parserFor,
  withoutHidden,
} from "./framework/config/when";
import { localizeManifest } from "@glasshome/widget-contract/catalog-keys";
import type {
  DefinitionFields,
  MigrateStep,
  ValidateResult,
  WidgetDefinition,
  WidgetDefinitionInput,
} from "./types";

const wrapped = new WeakSet<object>();

function wrapComponent<C>(definition: DefinitionFields<C>, settings: SettingsShape): void {
  const presets = imagePresetsOf(settings);
  const messages = definition.messages !== undefined ? readBundled(definition.messages) : undefined;
  const base = {
    name: definition.manifest.name ?? "",
    icon: definition.manifest.icon,
    settings,
    configVersion: definition.configVersion,
    validate: definition.validate as DefinitionInfo["validate"],
  };
  let component = definition.component;
  if (Object.keys(presets).length > 0) {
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
  const inner = component;
  component = (props) =>
    createComponent(DefinitionContext, {
      value: { ...base, config: () => props.config as Record<string, unknown> },
      get children() {
        return createComponent(inner, props);
      },
    });
  definition.component = component;
  wrapped.add(component);
}

function versionOf(migrate: Readonly<Record<number, MigrateStep>> | undefined): number {
  let highest = 1;
  for (const key of Object.keys(migrate ?? {})) {
    const step = Number(key);
    if (!Number.isInteger(step) || step < 2) {
      throw new Error(`migrate: key "${key}" is not an integer of at least 2`);
    }
    highest = Math.max(highest, step);
  }
  return highest;
}

function issueText(
  schema: object,
  field: string,
  issue: string,
  lookup: ((key: string) => string | undefined) | undefined,
): string {
  const text = (from: object): string | undefined => {
    const node = (from as { properties?: Record<string, { issues?: Record<string, string> }> })
      .properties?.[field];
    return node?.issues?.[issue];
  };
  const own = text(schema);
  if (own === undefined) return issue;
  if (!lookup) return own;
  return text(localizeManifest({ name: "", schema }, lookup).schema) ?? own;
}

/**
 * Define a widget and return its definition for registration with the dashboard.
 *
 * `settings` is a shape of `field.*` values; the config type, the form schema and the defaults
 * derive from it. `check` reports rules that span fields, each by an issue id the field's
 * `issues` text names. A setting whose `when` fails is hidden: it keeps its stored value, and
 * neither its field nor `check` sees it; a `when` this SDK cannot read shows its setting, and the
 * widget build refuses one. `migrate` holds one step per config version, keyed by the version it makes.
 * When `messages` is provided, the component renders with them as its English.
 * The built-in pictures its `field.image` settings declare resolve through `imageSrc()`.
 */
export function defineWidget<S extends SettingsShape = Record<never, never>>(
  input: WidgetDefinitionInput<S>,
): WidgetDefinition<Infer<S>> {
  type C = Infer<S>;
  const { settings = {} as S, ...rest } = input;
  const compiled = compileShape(settings);
  const schema = toFormSchema(settings);
  const conditioned = conditionedPaths(schema);
  const check = rest.check;
  const validate = (
    config: unknown,
    lookup?: (key: string) => string | undefined,
  ): ValidateResult<C> => {
    const hidden = hiddenSettings(schema, conditioned, config);
    const parsed = (hidden.length > 0 ? parserFor(settings, hidden) : compiled).safeParse(config);
    if (!parsed.success) {
      return {
        ok: false,
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.filter((part): part is string | number => typeof part !== "symbol"),
          message: issue.message,
        })),
      };
    }
    const value = parsed.data as C;
    const found = (check?.(withoutHidden(value, hidden) as Checked<S>) ?? []).filter(
      ({ field }) => !hidden.includes(field),
    );
    if (found.length === 0) return { ok: true, config: value };
    return {
      ok: false,
      issues: found.map(({ field, issue }) => ({
        path: [field],
        message: issueText(schema, field, issue, lookup),
      })),
    };
  };
  const definition: DefinitionFields<C, Checked<S>> = {
    ...rest,
    configVersion: versionOf(rest.migrate),
    validate,
    schema,
    defaultConfig: extractDefaults(settings) as C,
  };
  if (!wrapped.has(definition.component)) wrapComponent(definition, settings);
  return definition as unknown as WidgetDefinition<C>;
}
