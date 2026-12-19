/**
 * Widget Theming
 *
 * Tone type and token injection.
 */

const TONES = ["success", "warning", "danger", "info", "neutral", "accent"] as const;
export type Tone = (typeof TONES)[number];

/** A tone name as its CSS variable; any other colour as given. */
export const toneCss = (tone: string): string =>
  (TONES as readonly string[]).includes(tone) ? `var(--tone-${tone})` : tone;
export { injectTokens } from "./tokens";
