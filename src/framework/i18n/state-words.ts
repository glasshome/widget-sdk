import type { DeviceClassOf, Kind, StateOf } from "@glasshome/widget-contract";
import english, { type SdkKey } from "../../locales/compiled/en";

type ListedState<K extends Kind> = string extends StateOf<K> ? never : StateOf<K> & string;

/** The catalog key of every state the contract lists, and of each binary_sensor class's on and off. */
export type StateWordKey =
  | { [K in Kind]: `sdk.state.${K}.${ListedState<K>}` }[Kind]
  | `sdk.state.binary_sensor.${DeviceClassOf<"binary_sensor">}.${"on" | "off"}`;

export type UnwordedStates = Exclude<StateWordKey, SdkKey>;

const isSdkKey = (key: string): key is SdkKey => Object.hasOwn(english, key);

/** The SDK's own key for a state, a binary_sensor read through its class; undefined for a state the contract does not list. */
export function stateWordKey(
  kind: string,
  deviceClass: string | null | undefined,
  raw: string,
): SdkKey | undefined {
  const own = `sdk.state.${kind}.${raw}`;
  if (!isSdkKey(own)) return undefined;
  if (kind !== "binary_sensor" || !deviceClass) return own;
  const byClass = `sdk.state.binary_sensor.${deviceClass}.${raw}`;
  return isSdkKey(byClass) ? byClass : own;
}
