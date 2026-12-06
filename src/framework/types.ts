/** Core type definitions for the Widget Framework. */

import { type JSX } from "@solidjs/web";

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

/** Look applied to the widget shell: inline style, utility classes and CSS custom properties. */
export interface WidgetStyles {
  container?: JSX.CSSProperties;
  class?: string;
  cssVars?: Record<`--widget-${string}` | `--glass-${string}`, string | number>;
}

/** A custom shell look; only `styles` is applied. */
export interface WidgetVariantConfig {
  id: string;
  name: string;
  description?: string;
  styles?: WidgetStyles;
}

export type { EntityView } from "@glasshome/sync-layer";
