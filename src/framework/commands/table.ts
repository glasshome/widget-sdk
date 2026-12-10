import { rawEntityView } from "@glasshome/sync-layer/guest";
import { COMMANDS, type Command } from "@glasshome/widget-contract";
import { type SdkKey } from "../../locales/compiled/en";
import { sdkI18n } from "../i18n/sdk-text";
import type { EntityView } from "../types";

export type ControlRow = {
  face: "pill" | "stepper" | "choice" | "action" | null;
  sheet: "switch" | "slider" | "band" | "kelvin" | "disc" | "play" | "choice" | "action";
};

const PILL = { face: "pill", sheet: "switch" } as const;
const STEPPER = { face: "stepper", sheet: "slider" } as const;
const CHOICE = { face: "choice", sheet: "choice" } as const;
const ACTION = { face: "action", sheet: "action" } as const;

/** How each command word draws on a widget's face and in its sheet. */
export const CONTROLS = {
  power: PILL,
  locked: PILL,
  open: PILL,
  muted: PILL,
  shuffle: PILL,
  oscillating: PILL,
  position: STEPPER,
  tilt: STEPPER,
  level: STEPPER,
  volume: STEPPER,
  // A seek reads nothing back, so no control can show where the track is: authors pass the position.
  seek: null,
  value: STEPPER,
  source: CHOICE,
  repeat: CHOICE,
  soundMode: CHOICE,
  effect: CHOICE,
  mode: CHOICE,
  preset: CHOICE,
  fanMode: CHOICE,
  direction: CHOICE,
  option: CHOICE,
  stop: ACTION,
  next: ACTION,
  previous: ACTION,
  press: ACTION,
  setpoint: { face: "stepper", sheet: "band" },
  colorTemp: { face: "stepper", sheet: "kelvin" },
  color: { face: null, sheet: "disc" },
  playing: { face: "action", sheet: "play" },
  arm: null,
} as const satisfies Readonly<Record<Command, ControlRow | null>>;

type Read = (e: EntityView) => unknown;

const none: Read = () => undefined;
// A light or fan that is off reads level 0, so a slide to 0 settles when it turns off.
const level: Read = (e) => (e.on ? e.level : 0);

/** What each command word reads of the entity it runs on. */
export const REPORTED = {
  power: (e) => e.on,
  locked: (e) => e.locked,
  open: (e) => e.open,
  stop: none,
  position: (e) => e.position,
  tilt: (e) => e.tilt,
  level,
  volume: (e) => e.volume,
  muted: (e) => e.muted,
  playing: (e) => e.playing,
  next: none,
  previous: none,
  seek: none,
  source: (e) => e.source,
  shuffle: (e) => e.shuffle,
  repeat: (e) => e.repeat,
  soundMode: (e) => e.soundMode,
  setpoint: (e) => e.setpoint,
  value: (e) => e.value,
  color: (e) => e.color,
  colorTemp: (e) => e.colorTemp,
  effect: (e) => e.effect,
  mode: (e) => e.mode,
  preset: (e) => e.preset,
  fanMode: (e) => e.fanMode,
  oscillating: (e) => e.oscillating,
  direction: (e) => e.direction,
  arm: none,
  option: (e) => e.option,
  press: none,
} as const satisfies Readonly<Record<Command, Read>>;

/** The state a device passes through on its way to the value sent; reaching it settles the command. */
const TRANSIT: {
  readonly [C in Command]?: (sent: unknown, before: unknown) => string | undefined;
} = {
  open: (sent) => (sent ? "opening" : "closing"),
  locked: (sent) => (sent ? "locking" : "unlocking"),
  position: (sent, before) => {
    if (typeof sent !== "number" || typeof before !== "number" || sent === before) return;
    return sent > before ? "opening" : "closing";
  },
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function near(reported: unknown, sent: unknown, tolerance: number): boolean {
  if (typeof sent === "number")
    return typeof reported === "number" && Math.abs(reported - sent) <= tolerance;
  if (isRecord(sent))
    return (
      isRecord(reported) &&
      Object.keys(sent).every((key) => near(reported[key], sent[key], tolerance))
    );
  return Object.is(reported, sent);
}

/** Whether a word settles once the door accepts it: it has no field to wait on. */
export const settlesOnAccept = (command: Command): boolean => COMMANDS[command].tolerance === null;

/** Whether the entity reports a value within the word's tolerance of the value sent. */
export const within = (command: Command, e: EntityView, sent: unknown): boolean =>
  near(REPORTED[command](e), sent, COMMANDS[command].tolerance ?? 0);

/** Whether the entity reports the value sent, within the word's tolerance, or is on its way to it. */
export function arrived(command: Command, e: EntityView, sent: unknown, before: unknown): boolean {
  const reported = REPORTED[command](e);
  // A reading already within tolerance before the send confirms nothing until it changes.
  const confirms = !near(reported, before, 0) || near(before, sent, 0);
  if (confirms && within(command, e, sent)) return true;
  const transit = TRANSIT[command]?.(sent, before);
  return transit !== undefined && e.state === transit;
}

/** What a sheet row shows of an entity, and the words its tap and slide run. */
export interface PanelRowMeaning {
  icon: string | ((e: EntityView) => string);
  tone: string | ((e: EntityView) => string);
  state: (e: EntityView) => string;
  /** A boolean word toggles; a word with no value presses. */
  tap?: Command;
  /** A ranged word the row's slide sets, within the entity's own range. */
  slide?: Command;
  /** False when the row says nothing per entity, so a group of them has nothing to list. */
  listed?: false;
}

const pct = (n: unknown) => (typeof n === "number" ? Math.round(n) : undefined);
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ");

/** Home Assistant's word for the entity's state in the member's language, else the state title-cased. */
function stateWord(e: EntityView): string {
  const word = sdkI18n().translateState(e);
  return e.state !== null && word === e.state ? titleCase(e.state) : word;
}

const onOff = (e: EntityView) =>
  sdkI18n().text(e.state === "on" ? "sdk.binary.on" : "sdk.binary.off");

const percentWhenOn = (read: (e: EntityView) => unknown) => (e: EntityView) => {
  const { text } = sdkI18n();
  if (e.state !== "on") return text("sdk.binary.off");
  const p = pct(read(e));
  return p === undefined ? text("sdk.binary.on") : text("sdk.panel.percent", { level: p });
};

const openedTo = (e: EntityView) => {
  const p = pct(e.position);
  const word = stateWord(e);
  return p !== undefined && e.state === "open"
    ? sdkI18n().text("sdk.panel.state-level", { state: word, level: p })
    : word;
};

const heatingTo = (e: EntityView) => {
  const { text } = sdkI18n();
  if (e.state === "off") return text("sdk.binary.off");
  const t = e.setpoint;
  return typeof t === "number"
    ? text("sdk.panel.state-temperature", { state: stateWord(e), temperature: t })
    : stateWord(e);
};

const BINARY_WORDS: Record<string, [SdkKey, SdkKey]> = {
  door: ["sdk.binary.open", "sdk.binary.closed"],
  window: ["sdk.binary.open", "sdk.binary.closed"],
  garage_door: ["sdk.binary.open", "sdk.binary.closed"],
  opening: ["sdk.binary.open", "sdk.binary.closed"],
  motion: ["sdk.binary.detected", "sdk.binary.clear"],
  occupancy: ["sdk.binary.detected", "sdk.binary.clear"],
  presence: ["sdk.binary.home", "sdk.binary.away"],
  moisture: ["sdk.binary.wet", "sdk.binary.dry"],
  smoke: ["sdk.binary.smoke", "sdk.binary.clear"],
  lock: ["sdk.binary.unlocked", "sdk.binary.locked"],
  battery: ["sdk.binary.low", "sdk.binary.normal"],
  connectivity: ["sdk.binary.connected", "sdk.binary.disconnected"],
};

/** A button's state is when it was last pressed. */
function pressedAt(e: EntityView): string {
  const { formatDate, text } = sdkI18n();
  const t = Date.parse(e.state ?? "");
  if (Number.isNaN(t)) return text("sdk.panel.never-pressed");
  return formatDate(t, { hour: "2-digit", minute: "2-digit" });
}

/** "20:15" for a change today, "Nov 20, 20:15" for an earlier one. */
function changedAt(e: EntityView): string | undefined {
  const { formatDate } = sdkI18n();
  const changed = e.lastChanged;
  if (Number.isNaN(changed.getTime())) return undefined;
  const time = formatDate(changed, { hour: "2-digit", minute: "2-digit" });
  if (changed.toDateString() === new Date().toDateString()) return time;
  return `${formatDate(changed, { month: "short", day: "numeric" })}, ${time}`;
}

const BINARY_ICONS: Record<string, [string, string]> = {
  motion: ["mdi:motion-sensor", "mdi:motion-sensor-off"],
  door: ["mdi:door-open", "mdi:door-closed"],
  window: ["mdi:window-open", "mdi:window-closed"],
  garage_door: ["mdi:garage-open", "mdi:garage"],
  opening: ["mdi:square-outline", "mdi:square"],
  occupancy: ["mdi:home-account", "mdi:home-outline"],
  presence: ["mdi:home", "mdi:home-outline"],
  moisture: ["mdi:water-alert", "mdi:water-off"],
  smoke: ["mdi:smoke-detector-alert", "mdi:smoke-detector"],
  battery: ["mdi:battery-alert", "mdi:battery"],
  connectivity: ["mdi:check-network-outline", "mdi:close-network-outline"],
  lock: ["mdi:lock-open", "mdi:lock"],
  problem: ["mdi:alert-circle", "mdi:check-circle"],
};

const SENSOR_ICONS: Record<string, string> = {
  temperature: "mdi:thermometer",
  humidity: "mdi:water-percent",
  pressure: "mdi:gauge",
  power: "mdi:flash",
  energy: "mdi:lightning-bolt",
  voltage: "mdi:sine-wave",
  current: "mdi:current-ac",
  battery: "mdi:battery",
  illuminance: "mdi:brightness-5",
  signal_strength: "mdi:wifi",
  carbon_dioxide: "mdi:molecule-co2",
  carbon_monoxide: "mdi:molecule-co",
  pm25: "mdi:air-filter",
  pm10: "mdi:air-filter",
  duration: "mdi:timer",
  distance: "mdi:ruler",
  speed: "mdi:speedometer",
  weight: "mdi:scale",
  monetary: "mdi:cash",
};

const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/** A number in the member's format with its unit; any other reading as its state word. */
function readingOf(e: EntityView): string {
  const n = e.state !== null && DECIMAL.test(e.state) ? Number(e.state) : Number.NaN;
  if (Number.isNaN(n)) return stateWord(e);
  const value = sdkI18n().formatNumber(n, { maximumFractionDigits: 2 });
  return e.unitOfMeasurement ? `${value} ${e.unitOfMeasurement}` : value;
}

const TOGGLE_ICON = "mdi:toggle-switch-variant";
const BUTTON_ICON = "mdi:gesture-tap-button";

/** One row per home domain word, which names the row; a helper or script runs its kind's words. */
export const PANEL_ROWS: Readonly<Record<string, PanelRowMeaning>> = {
  light: {
    icon: "mdi:lightbulb",
    tone: (e) => (e.color ? `hsl(${e.color.h} ${e.color.s}% 50%)` : "var(--tone-warning)"),
    state: percentWhenOn((e) => e.level ?? 100),
    tap: "power",
    slide: "level",
  },
  switch: { icon: TOGGLE_ICON, tone: "var(--tone-info)", state: onOff, tap: "power" },
  input_boolean: { icon: TOGGLE_ICON, tone: "var(--tone-info)", state: onOff, tap: "power" },
  fan: {
    icon: "mdi:fan",
    tone: "var(--tone-success)",
    state: percentWhenOn((e) => e.level),
    tap: "power",
    slide: "level",
  },
  cover: {
    icon: "mdi:blinds",
    tone: "var(--tone-info)",
    state: openedTo,
    tap: "open",
    slide: "position",
  },
  valve: {
    icon: "mdi:valve",
    tone: "var(--tone-info)",
    state: openedTo,
    tap: "open",
    slide: "position",
  },
  lock: {
    icon: (e) => (e.state === "locked" ? "mdi:lock" : "mdi:lock-open-variant"),
    tone: "var(--tone-success)",
    state: stateWord,
    tap: "locked",
  },
  // No tap: a tap that turns the heating off is a trap. Power lives in the thermostat's modes.
  climate: {
    icon: "mdi:thermostat",
    tone: "var(--tone-danger)",
    state: heatingTo,
    slide: "setpoint",
  },
  water_heater: {
    icon: "mdi:water-boiler",
    tone: "var(--tone-danger)",
    state: heatingTo,
    slide: "setpoint",
  },
  humidifier: {
    icon: "mdi:air-humidifier",
    tone: "var(--tone-info)",
    state: percentWhenOn((e) => e.setpoint),
    tap: "power",
    slide: "setpoint",
  },
  media_player: {
    icon: "mdi:speaker",
    tone: "var(--tone-accent)",
    state: (e) =>
      e.media?.title !== undefined && e.state !== "off" ? e.media.title : stateWord(e),
    tap: "playing",
    slide: "volume",
  },
  binary_sensor: {
    icon: (e) => {
      const icons = BINARY_ICONS[e.deviceClass ?? ""];
      if (icons) return e.state === "on" ? icons[0] : icons[1];
      return e.state === "on" ? "mdi:checkbox-marked-circle" : "mdi:checkbox-blank-circle-outline";
    },
    tone: "var(--tone-info)",
    state: (e) => {
      const words = BINARY_WORDS[e.deviceClass ?? ""] ?? ["sdk.binary.on", "sdk.binary.off"];
      const word = sdkI18n().text(e.state === "on" ? words[0] : words[1]);
      const when = changedAt(e);
      return when ? `${word} · ${when}` : word;
    },
  },
  sensor: {
    icon: (e) => SENSOR_ICONS[e.deviceClass ?? ""] ?? "mdi:eye",
    tone: "var(--tone-info)",
    state: readingOf,
  },
  button: { icon: BUTTON_ICON, tone: "var(--tone-accent)", state: pressedAt, tap: "press" },
  input_button: { icon: BUTTON_ICON, tone: "var(--tone-accent)", state: pressedAt },
  scene: {
    icon: "mdi:palette",
    tone: "var(--tone-accent)",
    state: () => sdkI18n().text("sdk.panel.tap-to-run"),
    tap: "press",
    listed: false,
  },
  script: {
    icon: "mdi:script-text",
    tone: "var(--tone-accent)",
    state: (e) => sdkI18n().text(e.state === "on" ? "sdk.panel.running" : "sdk.panel.tap-to-run"),
    tap: "press",
  },
};

const FALLBACK_ROW: PanelRowMeaning = {
  icon: "mdi:circle-medium",
  tone: "var(--tone-neutral)",
  state: stateWord,
};

/** The home's own domain word, which names a row. */
const domainOf = (e: EntityView): string => rawEntityView(e)?.domain ?? e.kind;

export const rowOf = (e: EntityView): PanelRowMeaning => {
  const domain = domainOf(e);
  return (Object.hasOwn(PANEL_ROWS, domain) && PANEL_ROWS[domain]) || FALLBACK_ROW;
};

/** Whether a group of these entities has rows worth listing: two or more, and some row says something per entity. */
export const listsAsGroup = (views: readonly EntityView[]): boolean =>
  views.length >= 2 && views.some((e) => rowOf(e).listed !== false);
