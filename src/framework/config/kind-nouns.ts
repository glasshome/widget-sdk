import { isKind, type Kind } from "@glasshome/widget-contract";

/** What a homeowner calls one, and several, of a kind's entities. */
const KIND_NOUNS: Partial<Record<Kind, readonly [one: string, many: string]>> = {
  light: ["Light", "Lights"],
  switch: ["Switch", "Switches"],
  cover: ["Blind or door", "Blinds and doors"],
  climate: ["Thermostat", "Thermostats"],
  sensor: ["Sensor", "Sensors"],
  binary_sensor: ["Sensor", "Sensors"],
  lock: ["Lock", "Locks"],
  fan: ["Fan", "Fans"],
  media_player: ["Speaker or TV", "Speakers and TVs"],
  camera: ["Camera", "Cameras"],
  scene: ["Scene", "Scenes"],
  button: ["Button", "Buttons"],
  weather: ["Forecast", "Forecasts"],
};

export function nounOf(domain: string, single: boolean): string | undefined {
  return isKind(domain) ? KIND_NOUNS[domain]?.[single ? 0 : 1] : undefined;
}
