/** Core type definitions for the Widget Framework. */

/** What a widget may hand the Debug tab: anything JSON can hold. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Slide gesture configuration */
interface SlideGestureConfig {
  /** Current value */
  value: number;
  /** Value change handler */
  onChange: (value: number) => void;
  /** Called once when the press ends on a slide, with the value it ended on. */
  onCommit?: (value: number) => void;
  /** Bounds and step of the value (default: 0 to 100, step 1) */
  range?: { min: number; max: number; step?: number };
  /** Slide orientation (default: "auto" - detects from widget orientation) */
  orientation?: "auto" | "horizontal" | "vertical";
  /** How far one scroll wheel notch moves the value, in its own units (default: a twentieth of the range). 0 leaves the scroll wheel alone. */
  scrollWheelStep?: number;
}

/**
 * Hold gesture configuration
 */
interface HoldGestureConfig {
  /** Action to perform on hold */
  action: () => void;
  /** Hold delay in ms (default: 300) */
  delay?: number;
}

/**
 * Combined gesture configuration
 */
export interface GestureConfig {
  /** Simple tap handler */
  tap?: () => void;
  /** Hold gesture configuration */
  hold?: HoldGestureConfig;
  /** Slide gesture configuration */
  slide?: SlideGestureConfig;
}

export type { EntityView } from "@glasshome/sync-layer";
