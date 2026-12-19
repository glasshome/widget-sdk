import type { DeviceClassOf, Kind, StateOf } from "@glasshome/widget-contract";
import type { SdkKey } from "../../locales/compiled/en";

type Words<K extends Kind> =
  string extends StateOf<K> ? null : { readonly [S in StateOf<K> & string]: SdkKey };

/** The SDK catalog key of every state the contract lists, per kind; a kind with no list is null. */
export const STATE_KEYS: { readonly [K in Kind]: Words<K> } = {
  alarm_control_panel: {
    disarmed: "sdk.state.alarm_control_panel.disarmed",
    armed_home: "sdk.state.alarm_control_panel.armed_home",
    armed_away: "sdk.state.alarm_control_panel.armed_away",
    armed_night: "sdk.state.alarm_control_panel.armed_night",
    armed_vacation: "sdk.state.alarm_control_panel.armed_vacation",
    armed_custom_bypass: "sdk.state.alarm_control_panel.armed_custom_bypass",
    pending: "sdk.state.alarm_control_panel.pending",
    arming: "sdk.state.alarm_control_panel.arming",
    disarming: "sdk.state.alarm_control_panel.disarming",
    triggered: "sdk.state.alarm_control_panel.triggered",
  },
  binary_sensor: {
    on: "sdk.state.binary_sensor.on",
    off: "sdk.state.binary_sensor.off",
  },
  button: null,
  calendar: {
    on: "sdk.state.calendar.on",
    off: "sdk.state.calendar.off",
  },
  camera: {
    idle: "sdk.state.camera.idle",
    recording: "sdk.state.camera.recording",
    streaming: "sdk.state.camera.streaming",
  },
  climate: {
    off: "sdk.state.climate.off",
    heat: "sdk.state.climate.heat",
    cool: "sdk.state.climate.cool",
    heat_cool: "sdk.state.climate.heat_cool",
    auto: "sdk.state.climate.auto",
    dry: "sdk.state.climate.dry",
    fan_only: "sdk.state.climate.fan_only",
  },
  cover: {
    open: "sdk.state.cover.open",
    closed: "sdk.state.cover.closed",
    opening: "sdk.state.cover.opening",
    closing: "sdk.state.cover.closing",
  },
  fan: {
    on: "sdk.state.fan.on",
    off: "sdk.state.fan.off",
  },
  humidifier: {
    on: "sdk.state.humidifier.on",
    off: "sdk.state.humidifier.off",
  },
  light: {
    on: "sdk.state.light.on",
    off: "sdk.state.light.off",
  },
  lock: {
    locked: "sdk.state.lock.locked",
    unlocked: "sdk.state.lock.unlocked",
    locking: "sdk.state.lock.locking",
    unlocking: "sdk.state.lock.unlocking",
    opening: "sdk.state.lock.opening",
    open: "sdk.state.lock.open",
    jammed: "sdk.state.lock.jammed",
  },
  media_player: {
    off: "sdk.state.media_player.off",
    on: "sdk.state.media_player.on",
    idle: "sdk.state.media_player.idle",
    playing: "sdk.state.media_player.playing",
    paused: "sdk.state.media_player.paused",
    standby: "sdk.state.media_player.standby",
    buffering: "sdk.state.media_player.buffering",
  },
  number: null,
  remote: {
    on: "sdk.state.remote.on",
    off: "sdk.state.remote.off",
  },
  scene: null,
  select: null,
  sensor: null,
  siren: {
    on: "sdk.state.siren.on",
    off: "sdk.state.siren.off",
  },
  sun: {
    above_horizon: "sdk.state.sun.above_horizon",
    below_horizon: "sdk.state.sun.below_horizon",
  },
  switch: {
    on: "sdk.state.switch.on",
    off: "sdk.state.switch.off",
  },
  vacuum: {
    cleaning: "sdk.state.vacuum.cleaning",
    docked: "sdk.state.vacuum.docked",
    idle: "sdk.state.vacuum.idle",
    paused: "sdk.state.vacuum.paused",
    returning: "sdk.state.vacuum.returning",
    error: "sdk.state.vacuum.error",
  },
  valve: {
    open: "sdk.state.valve.open",
    closed: "sdk.state.valve.closed",
    opening: "sdk.state.valve.opening",
    closing: "sdk.state.valve.closing",
  },
  water_heater: null,
  weather: {
    "clear-night": "sdk.state.weather.clear-night",
    cloudy: "sdk.state.weather.cloudy",
    exceptional: "sdk.state.weather.exceptional",
    fog: "sdk.state.weather.fog",
    hail: "sdk.state.weather.hail",
    lightning: "sdk.state.weather.lightning",
    "lightning-rainy": "sdk.state.weather.lightning-rainy",
    partlycloudy: "sdk.state.weather.partlycloudy",
    pouring: "sdk.state.weather.pouring",
    rainy: "sdk.state.weather.rainy",
    snowy: "sdk.state.weather.snowy",
    "snowy-rainy": "sdk.state.weather.snowy-rainy",
    sunny: "sdk.state.weather.sunny",
    windy: "sdk.state.weather.windy",
    "windy-variant": "sdk.state.weather.windy-variant",
  },
};

/** A binary_sensor reads its on and off words by device class; no class reads the plain words. */
export const BINARY_SENSOR_CLASS_KEYS: {
  readonly [C in DeviceClassOf<"binary_sensor">]: readonly [on: SdkKey, off: SdkKey];
} = {
  door: ["sdk.state.binary_sensor.door.on", "sdk.state.binary_sensor.door.off"],
  window: ["sdk.state.binary_sensor.window.on", "sdk.state.binary_sensor.window.off"],
  garage_door: [
    "sdk.state.binary_sensor.garage_door.on",
    "sdk.state.binary_sensor.garage_door.off",
  ],
  opening: ["sdk.state.binary_sensor.opening.on", "sdk.state.binary_sensor.opening.off"],
  lock: ["sdk.state.binary_sensor.lock.on", "sdk.state.binary_sensor.lock.off"],
  motion: ["sdk.state.binary_sensor.motion.on", "sdk.state.binary_sensor.motion.off"],
  occupancy: ["sdk.state.binary_sensor.occupancy.on", "sdk.state.binary_sensor.occupancy.off"],
  presence: ["sdk.state.binary_sensor.presence.on", "sdk.state.binary_sensor.presence.off"],
  smoke: ["sdk.state.binary_sensor.smoke.on", "sdk.state.binary_sensor.smoke.off"],
  gas: ["sdk.state.binary_sensor.gas.on", "sdk.state.binary_sensor.gas.off"],
  moisture: ["sdk.state.binary_sensor.moisture.on", "sdk.state.binary_sensor.moisture.off"],
  vibration: ["sdk.state.binary_sensor.vibration.on", "sdk.state.binary_sensor.vibration.off"],
  connectivity: [
    "sdk.state.binary_sensor.connectivity.on",
    "sdk.state.binary_sensor.connectivity.off",
  ],
  battery: ["sdk.state.binary_sensor.battery.on", "sdk.state.binary_sensor.battery.off"],
  plug: ["sdk.state.binary_sensor.plug.on", "sdk.state.binary_sensor.plug.off"],
  problem: ["sdk.state.binary_sensor.problem.on", "sdk.state.binary_sensor.problem.off"],
  safety: ["sdk.state.binary_sensor.safety.on", "sdk.state.binary_sensor.safety.off"],
  tamper: ["sdk.state.binary_sensor.tamper.on", "sdk.state.binary_sensor.tamper.off"],
  sound: ["sdk.state.binary_sensor.sound.on", "sdk.state.binary_sensor.sound.off"],
  heat: ["sdk.state.binary_sensor.heat.on", "sdk.state.binary_sensor.heat.off"],
  cold: ["sdk.state.binary_sensor.cold.on", "sdk.state.binary_sensor.cold.off"],
  light: ["sdk.state.binary_sensor.light.on", "sdk.state.binary_sensor.light.off"],
  running: ["sdk.state.binary_sensor.running.on", "sdk.state.binary_sensor.running.off"],
  update: ["sdk.state.binary_sensor.update.on", "sdk.state.binary_sensor.update.off"],
  battery_charging: [
    "sdk.state.binary_sensor.battery_charging.on",
    "sdk.state.binary_sensor.battery_charging.off",
  ],
  carbon_monoxide: [
    "sdk.state.binary_sensor.carbon_monoxide.on",
    "sdk.state.binary_sensor.carbon_monoxide.off",
  ],
  moving: ["sdk.state.binary_sensor.moving.on", "sdk.state.binary_sensor.moving.off"],
  power: ["sdk.state.binary_sensor.power.on", "sdk.state.binary_sensor.power.off"],
};
