import { formatMessage } from "@glasshome/widget-contract/i18n-format";
import { type StateTexts, stateText } from "@glasshome/widget-contract/state-texts";
import english from "../../locales/compiled/en";
import { rawEntityView } from "@glasshome/sync-layer/guest";
import type { EntityView } from "../types";
import { ENGLISH, formattingOf, type I18nScope, i18nScope, messageEnv, messageOf } from "./context";

export type StateEntity = Pick<EntityView, "kind" | "state" | "reach" | "deviceClass">;

export type TranslateState = (
  entity: StateEntity,
  options?: { attribute?: string; value?: string },
) => string;

const NUMERIC = /^-?\d+(?:\.\d+)?$/;
const SDK_STATES = new Set(["unavailable", "unknown"]);

const rawOf = (entity: StateEntity) => rawEntityView(entity as EntityView);

function rawValue(entity: StateEntity, options: { attribute?: string; value?: string }): string {
  if (options.value !== undefined) return options.value;
  if (options.attribute === undefined) {
    return entity.state ?? (entity.reach === "offline" ? "unavailable" : "unknown");
  }
  const value: unknown = rawOf(entity)?.attributes[options.attribute];
  if (typeof value === "string") return value;
  return typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}

function sdkStateWord(scope: I18nScope, raw: string): string {
  const current = scope.i18n();
  const key = raw === "unknown" ? "sdk.state.unknown" : "sdk.state.unavailable";
  const own = current ? messageOf(current.sdk, key) : undefined;
  const language = own && current ? current.language : ENGLISH;
  return formatMessage(own ?? english[key], {}, messageEnv(language, formattingOf(scope)));
}

function homeStateWord(
  states: StateTexts,
  entity: StateEntity,
  raw: string,
  attribute: string | undefined,
): string {
  const home = rawOf(entity);
  return (
    stateText(states, {
      domain: home?.domain ?? entity.kind,
      state: raw,
      deviceClass: entity.deviceClass ?? undefined,
      platform: home?.platform ?? "",
      translationKey: home?.translationKey ?? undefined,
      attribute,
    }) ?? raw
  );
}

export function stateTranslator(scope: I18nScope): TranslateState {
  return (entity, options = {}) => {
    const raw = rawValue(entity, options);
    if (NUMERIC.test(raw)) return raw;
    if (options.attribute === undefined && SDK_STATES.has(raw)) return sdkStateWord(scope, raw);
    const states = scope.i18n()?.states;
    return states ? homeStateWord(states, entity, raw, options.attribute) : raw;
  };
}

/**
 * Home Assistant's words for an entity's state, or for one attribute's value, in the member's language.
 * A number and a state with no text come back as they are.
 */
export function translateState(
  entity: StateEntity,
  options?: { attribute?: string; value?: string },
): string {
  return stateTranslator(i18nScope("translateState"))(entity, options);
}
