/** Core type definitions for the Widget Framework. */

/** Slide gesture configuration */
interface SlideGestureConfig {
  /** Current value */
  value: number;
  /** Value change handler */
  onChange: (value: number) => void;
  /** Minimum value (default: 0) */
  min?: number;
  /** Maximum value (default: 100) */
  max?: number;
  /** Slide orientation (default: "auto" - detects from widget orientation) */
  orientation?: "auto" | "horizontal" | "vertical";
  /** Delay before slide activates in ms (prevents scroll conflicts, default: 0) */
  activationDelay?: number;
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
