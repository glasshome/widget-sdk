import type { Kind } from "@glasshome/widget-contract";
import { formatMessage } from "@glasshome/widget-contract/i18n-format";
import { type StateTexts, stateText } from "@glasshome/widget-contract/state-texts";
import english, { type SdkKey } from "../../locales/compiled/en";
import { rawEntityView, stateAttribute } from "@glasshome/sync-layer/guest";
import type { EntityView } from "../types";
import { ENGLISH, formattingOf, type I18nScope, messageEnv, messageOf } from "./context";
import { BINARY_SENSOR_CLASS_KEYS, STATE_KEYS } from "./state-words";

export type StateEntity = Pick<EntityView, "kind" | "state" | "reach" | "deviceClass">;

type StateField = "mode" | "preset" | "fanMode" | "activity";

export type TranslateStateOptions = { field?: StateField; value?: string };

export type TranslateState = (entity: StateEntity, options?: TranslateStateOptions) => string;

const NUMERIC = /^-?\d+(?:\.\d+)?$/;
const SDK_STATES = new Set(["unavailable", "unknown"]);

const rawOf = (entity: StateEntity) => rawEntityView(entity as EntityView);

function attributeOf(entity: StateEntity, options: TranslateStateOptions): string | undefined {
  return options.field === undefined
    ? undefined
    : stateAttribute(entity.kind as Kind, options.field);
}

function rawValue(
  entity: StateEntity,
  options: TranslateStateOptions,
  attribute: string | undefined,
): string {
  if (options.value !== undefined) return options.value;
  if (attribute === undefined) {
    return entity.state ?? (entity.reach === "offline" ? "unavailable" : "unknown");
  }
  const value: unknown = rawOf(entity)?.attributes[attribute];
  if (typeof value === "string") return value;
  return typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}

function sdkWord(scope: I18nScope, key: SdkKey): string {
  const current = scope.i18n();
  const own = current ? messageOf(current.sdk, key) : undefined;
  const language = own && current ? current.language : ENGLISH;
  return formatMessage(own ?? english[key], {}, messageEnv(language, formattingOf(scope)));
}

function kindWords(kind: Kind): Readonly<Record<string, SdkKey>> | null {
  return Object.hasOwn(STATE_KEYS, kind) ? STATE_KEYS[kind] : null;
}

function ownKey(entity: StateEntity, raw: string): SdkKey | undefined {
  const words = kindWords(entity.kind as Kind);
  const key = words && Object.hasOwn(words, raw) ? words[raw] : undefined;
  const device = entity.deviceClass ?? "";
  if (
    entity.kind !== "binary_sensor" ||
    key === undefined ||
    !Object.hasOwn(BINARY_SENSOR_CLASS_KEYS, device)
  )
    return key;
  return BINARY_SENSOR_CLASS_KEYS[device as keyof typeof BINARY_SENSOR_CLASS_KEYS][
    raw === "on" ? 0 : 1
  ];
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
    const attribute = attributeOf(entity, options);
    const raw = rawValue(entity, options, attribute);
    if (NUMERIC.test(raw)) return raw;
    if (attribute === undefined) {
      if (SDK_STATES.has(raw))
        return sdkWord(scope, `sdk.state.${raw as "unknown" | "unavailable"}`);
      const key = ownKey(entity, raw);
      if (key) return sdkWord(scope, key);
    }
    const states = scope.i18n()?.states;
    return states ? homeStateWord(states, entity, raw, attribute) : raw;
  };
}
