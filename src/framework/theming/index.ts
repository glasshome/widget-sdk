/**
 * Widget Theming
 *
 * Tone type and token injection.
 */

export const TONES = ["success", "warning", "danger", "info", "neutral", "accent"] as const;
export type Tone = (typeof TONES)[number];
export { injectTokens } from "./tokens";
