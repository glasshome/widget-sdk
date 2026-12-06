/**
 * Entity Aggregation Utilities
 *
 * Generic entity aggregation patterns for multi-entity widgets.
 * These utilities aggregate state across multiple entities to produce
 * a single representative state for the group.
 */

import { sdkI18n } from "../i18n/sdk-text";
import type { EntityView } from "../types";

/**
 * Sensor group calculation modes
 */
export type SensorGroupType =
  | "min"
  | "max"
  | "mean"
  | "median"
  | "sum"
  | "last"
  | "range"
  | "product"
  | "std_dev";

/**
 * Light/switch/binary-sensor group aggregation result
 */
export interface LightGroupResult {
  /** Is this a group or single entity */
  isGroup: boolean;
  /** Collective state */
  state: string;
  /** Is on */
  isOn: boolean;
  /** Is unavailable */
  isUnavailable: boolean;
  /** Average brightness (0-255) */
  brightness: number;
  /** Brightness percentage (0-100) */
  brightnessPercent: number;
  /** RGB color for display */
  color: string;
  /** Number of entities on */
  onCount: number;
  /** Total entities */
  totalCount: number;
  /** Human readable description */
  description: string;
}

/**
 * Sensor group aggregation result
 */
export interface SensorGroupResult {
  /** Is this a group or single entity */
  isGroup: boolean;
  /** Collective state/value */
  state: string;
  /** Numeric value (if applicable) */
  numericValue: number | null;
  /** Is unavailable */
  isUnavailable: boolean;
  /** Unit of measurement */
  unit?: string;
  /** Human readable description */
  description: string;
  /** All member values (for debugging/display) */
  memberValues?: Array<{ entityId: string; value: string | number; friendly_name?: string }>;
}

// On/off-only lights report brightness null while on: full output.
function onBrightness(entity: EntityView): number {
  return entity.level === undefined ? 255 : Math.round((entity.level / 100) * 255);
}

/** The state word a group counts: the reading, or why there is none. */
const stateWord = (entity: EntityView): string =>
  entity.state ?? (entity.reach === "offline" ? "unavailable" : "unknown");

interface GroupTally {
  onCount: number;
  offCount: number;
  unknownCount: number;
  unavailableCount: number;
  totalBrightness: number;
  brightnessCount: number;
  colors: [number, number, number][];
}

function tallyGroup(entities: readonly EntityView[]): GroupTally {
  const tally: GroupTally = {
    onCount: 0,
    offCount: 0,
    unknownCount: 0,
    unavailableCount: 0,
    totalBrightness: 0,
    brightnessCount: 0,
    colors: [],
  };
  for (const entity of entities) {
    const word = stateWord(entity);
    if (word === "on") {
      tally.onCount++;
      tally.totalBrightness += onBrightness(entity);
      tally.brightnessCount++;
      if (entity.color) tally.colors.push(hsColorToRgb(entity.color.h, entity.color.s));
    } else if (word === "off") tally.offCount++;
    else if (word === "unknown") tally.unknownCount++;
    else if (word === "unavailable") tally.unavailableCount++;
  }
  return tally;
}

function groupState(
  t: GroupTally,
  total: number,
  allEntitiesMode: boolean,
): { state: string; isOn: boolean } {
  if (t.unavailableCount === total) return { state: "unavailable", isOn: false };
  if (allEntitiesMode) {
    if (t.unknownCount > 0 || t.unavailableCount > 0) return { state: "unknown", isOn: false };
    return t.offCount > 0 ? { state: "off", isOn: false } : { state: "on", isOn: true };
  }
  if (t.unknownCount + t.unavailableCount === total) return { state: "unknown", isOn: false };
  return t.onCount > 0 ? { state: "on", isOn: true } : { state: "off", isOn: false };
}

function averageColor(colors: [number, number, number][], brightness: number): string {
  const channel = (i: 0 | 1 | 2) =>
    Math.round(
      Math.round(colors.reduce((sum, c) => sum + c[i], 0) / colors.length) * (brightness / 255),
    );
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

function groupDescription(
  text: ReturnType<typeof sdkI18n>["text"],
  onCount: number,
  offCount: number,
  total: number,
): string {
  if (onCount === total) return text("sdk.aggregate.all-on");
  if (offCount === total) return text("sdk.aggregate.all-off");
  if (onCount > 0) return text("sdk.aggregate.some-on", { on: onCount, total });
  return text("sdk.binary.off");
}

/**
 * Calculate light/switch/binary-sensor group state and properties
 *
 * Works for any binary state entities (lights, switches, binary sensors)
 * Aggregates on/off state, brightness (if applicable), and color.
 */
export function calculateLightGroup(
  entities: readonly EntityView[],
  allEntitiesMode = false,
): LightGroupResult {
  const { text } = sdkI18n();
  const first = entities[0];
  if (!first) {
    return {
      isGroup: false,
      state: "unknown",
      isOn: false,
      isUnavailable: true,
      brightness: 0,
      brightnessPercent: 0,
      color: "rgb(100, 100, 100)",
      onCount: 0,
      totalCount: 0,
      description: text("sdk.aggregate.no-entities"),
    };
  }

  const isGroup = entities.length > 1;

  if (!isGroup) {
    const entity = first;
    const isOn = entity.state === "on";
    const brightness = isOn ? onBrightness(entity) : 0;
    const brightnessPercent = Math.round((brightness / 255) * 100);

    return {
      isGroup: false,
      state: stateWord(entity),
      isOn,
      isUnavailable: stateWord(entity) === "unavailable",
      brightness,
      brightnessPercent,
      color: getLightColor(entity),
      onCount: isOn ? 1 : 0,
      totalCount: 1,
      description: isOn ? text("sdk.binary.on") : text("sdk.binary.off"),
    };
  }

  const tally = tallyGroup(entities);
  const totalCount = entities.length;
  const { state, isOn } = groupState(tally, totalCount, allEntitiesMode);
  const brightness =
    tally.brightnessCount > 0 ? Math.round(tally.totalBrightness / tally.brightnessCount) : 0;
  const brightnessPercent = Math.round((brightness / 255) * 100);
  const color =
    tally.colors.length > 0 ? averageColor(tally.colors, brightness) : getLightColor(first);
  const { onCount } = tally;
  const description = groupDescription(text, onCount, tally.offCount, totalCount);

  return {
    isGroup,
    state,
    isOn,
    isUnavailable: state === "unavailable",
    brightness,
    brightnessPercent,
    color,
    onCount,
    totalCount,
    description,
  };
}

/**
 * Calculate sensor group state and value
 *
 * Aggregates numeric sensor values using various calculation modes.
 */
export function calculateSensorGroup(
  entities: readonly EntityView[],
  groupType: SensorGroupType = "mean",
  ignoreNonNumeric = true,
): SensorGroupResult {
  const { text, formatNumber } = sdkI18n();
  const oneDecimal = (n: number) =>
    formatNumber(n, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
      useGrouping: false,
      signDisplay: "negative",
    });
  const first = entities[0];
  if (!first) {
    return {
      isGroup: false,
      state: "unknown",
      numericValue: null,
      isUnavailable: true,
      description: text("sdk.aggregate.no-entities"),
    };
  }

  const isGroup = entities.length > 1;

  if (!isGroup) {
    const entity = first;
    const numericValue = Number.parseFloat(entity.state ?? "");

    // Format individual sensor values to prevent overflow
    let formattedState = stateWord(entity);
    if (!Number.isNaN(numericValue)) {
      formattedState = Number.isInteger(numericValue)
        ? numericValue.toString()
        : oneDecimal(numericValue);
    }

    return {
      isGroup: false,
      state: formattedState,
      numericValue: Number.isNaN(numericValue) ? null : numericValue,
      isUnavailable: stateWord(entity) === "unavailable",
      unit: entity.unitOfMeasurement ?? undefined,
      description: formattedState,
    };
  }

  // Extract numeric values
  const numericValues: number[] = [];
  const memberValues: Array<{ entityId: string; value: string | number; friendly_name?: string }> =
    [];
  let unavailableCount = 0;
  let unit: string | undefined;

  for (const entity of entities) {
    if (!unit && entity.unitOfMeasurement) {
      unit = entity.unitOfMeasurement;
    }

    if (stateWord(entity) === "unavailable") {
      unavailableCount++;
      memberValues.push({
        entityId: entity.id,
        value: "unavailable",
        friendly_name: entity.friendlyName,
      });
      continue;
    }

    const numValue = Number.parseFloat(entity.state ?? "");
    if (!isNaN(numValue)) {
      numericValues.push(numValue);
      memberValues.push({
        entityId: entity.id,
        value: numValue,
        friendly_name: entity.friendlyName,
      });
    } else if (!ignoreNonNumeric) {
      // Non-numeric state when not ignoring
      memberValues.push({
        entityId: entity.id,
        value: stateWord(entity),
        friendly_name: entity.friendlyName,
      });
    }
  }

  // Check if unavailable
  const allUnavailable = unavailableCount === entities.length;
  const lastValue = numericValues.at(-1);

  if (allUnavailable || lastValue === undefined) {
    return {
      isGroup,
      state: allUnavailable ? "unavailable" : "unknown",
      numericValue: null,
      isUnavailable: allUnavailable,
      unit,
      description: allUnavailable
        ? text("sdk.state.unavailable")
        : text("sdk.aggregate.no-numbers"),
      memberValues,
    };
  }

  // Calculate based on group type
  let calculatedValue: number;
  let description: string;

  switch (groupType) {
    case "min":
      calculatedValue = Math.min(...numericValues);
      description = text("sdk.aggregate.minimum");
      break;
    case "max":
      calculatedValue = Math.max(...numericValues);
      description = text("sdk.aggregate.maximum");
      break;
    case "mean":
      calculatedValue = numericValues.reduce((sum, v) => sum + v, 0) / numericValues.length;
      description = text("sdk.aggregate.average");
      break;
    case "median": {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const upper = sorted[mid] ?? lastValue;
      calculatedValue = sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? upper) + upper) / 2 : upper;
      description = text("sdk.aggregate.median");
      break;
    }
    case "sum":
      calculatedValue = numericValues.reduce((sum, v) => sum + v, 0);
      description = text("sdk.aggregate.sum");
      break;
    case "last":
      calculatedValue = lastValue;
      description = text("sdk.aggregate.latest");
      break;
    case "range":
      calculatedValue = Math.max(...numericValues) - Math.min(...numericValues);
      description = text("sdk.aggregate.range");
      break;
    case "product":
      calculatedValue = numericValues.reduce((prod, v) => prod * v, 1);
      description = text("sdk.aggregate.product");
      break;
    case "std_dev": {
      const mean = numericValues.reduce((sum, v) => sum + v, 0) / numericValues.length;
      const variance =
        numericValues.reduce((sum, v) => sum + (v - mean) ** 2, 0) / numericValues.length;
      calculatedValue = Math.sqrt(variance);
      description = text("sdk.aggregate.std-dev");
      break;
    }
    default:
      calculatedValue = numericValues.reduce((sum, v) => sum + v, 0) / numericValues.length;
      description = text("sdk.aggregate.average");
  }

  // Format the value for display - limit to 1 decimal place to prevent overflow
  const formattedValue = Number.isInteger(calculatedValue)
    ? calculatedValue.toString()
    : oneDecimal(calculatedValue);

  return {
    isGroup,
    state: formattedValue,
    numericValue: calculatedValue,
    isUnavailable: false,
    unit,
    description: text("sdk.aggregate.of-count", { description, count: numericValues.length }),
    memberValues,
  };
}

/** HA `hs_color` ([hue 0-360, saturation 0-100]) to RGB at full value; the
 *  caller applies brightness. HA reports hs_color for many color lights that
 *  never carry rgb_color, so light widgets must handle it too. */
function hsColorToRgb(h: number, s: number): [number, number, number] {
  const sat = s / 100;
  const c = sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = 1 - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g] = [c, x];
  else if (h < 120) [r, g] = [x, c];
  else if (h < 180) [g, b] = [c, x];
  else if (h < 240) [g, b] = [x, c];
  else if (h < 300) [r, b] = [x, c];
  else [r, b] = [c, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/**
 * Get RGB color for a light entity
 */
/** A colour temperature's white, by Tanner Helland's fit. */
function kelvinToRgb(kelvin: number): [number, number, number] {
  const temp = kelvin / 100;
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  if (temp > 66) {
    return [
      clamp(329.698727446 * (temp - 60) ** -0.1332047592),
      clamp(288.1221695283 * (temp - 60) ** -0.0755148492),
      255,
    ];
  }
  if (temp <= 19) return [255, 0, 0];
  return [
    255,
    clamp(99.4708025861 * Math.log(temp - 10) - 161.1195681661),
    clamp(138.5177312231 * Math.log(temp - 10) - 305.0447927307),
  ];
}

function getLightColor(entity: EntityView): string {
  if (entity.state !== "on") return "rgb(100, 100, 100)";
  const scale = onBrightness(entity) / 255;
  const [r, g, b] = entity.color
    ? hsColorToRgb(entity.color.h, entity.color.s)
    : entity.colorTemp
      ? kelvinToRgb(entity.colorTemp)
      : [255, 220, 180];
  return `rgb(${Math.round(r * scale)}, ${Math.round(g * scale)}, ${Math.round(b * scale)})`;
}
