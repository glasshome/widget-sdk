import type { CompiledCatalog } from "@glasshome/widget-contract/i18n-format";
import type { StateTexts } from "@glasshome/widget-contract/state-texts";
import {
  formattingOf,
  type I18nScope,
  resolvedLanguage,
  type WidgetI18n,
} from "../framework/i18n/context";
import de from "../locales/compiled/de";
import enXA from "../locales/compiled/en-XA";
import es from "../locales/compiled/es";
import fr from "../locales/compiled/fr";
import { formattersOf } from "../framework/i18n/format";
import { stateTranslator } from "../framework/i18n/state";
import { translator, type TranslationTools } from "../framework/i18n/translate";

const SDK_CATALOGS: Readonly<Record<string, CompiledCatalog>> = { fr, es, de, "en-XA": enXA };

export interface TestLanguage {
  language: string;
  formatting: string;
  catalog: CompiledCatalog | null;
  english: CompiledCatalog | null;
  states?: StateTexts | null;
}

export function i18nOf(language: TestLanguage): WidgetI18n {
  return {
    language: language.language,
    formatting: language.formatting,
    catalog: language.catalog,
    sdk: Object.hasOwn(SDK_CATALOGS, language.language)
      ? (SDK_CATALOGS[language.language] ?? null)
      : null,
    ui: null,
    states: language.states ?? null,
  };
}

export function languageTools(language: TestLanguage): TranslationTools {
  const scope: I18nScope = { i18n: () => i18nOf(language), messages: language.english };
  return {
    t: translator(scope),
    language: () => resolvedLanguage(scope),
    locale: () => formattingOf(scope),
    translateState: stateTranslator(scope),
    ...formattersOf(scope),
  };
}
