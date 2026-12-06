// Core widget API

export { defineWidget } from "./define-widget";
// Home Assistant data & service hooks (host-provided sync-layer instance)
export * from "./data";
// Framework (widget composition API)
// Re-exports framework components, hooks, design tokens, theming, and types
export * from "./framework";
// Camera video, rendered by the host in a sealed widget
export { type CameraSource, type WebRtcSignal } from "./media/camera-source";
export { CameraStream, type CameraStreamProps } from "@glasshome/widget-sdk/media/camera-stream";
// Shared chart helpers
export { monotoneCubicPath } from "./shared/spline";
// Host UI primitives (re-exported from @glasshome/ui/solid, gated by sdkVersion)
export * from "./ui";
// What a widget material reads
export type { MaterialTerms } from "@glasshome/ui/tokens";
export type { BundledCatalog } from "@glasshome/widget-contract/i18n-format";
// v1.0 Types (original SDK API)
export type { GridSize, WidgetDefinition, WidgetExample, WidgetManifest } from "./types";
// Advanced escape hatch: raw zod, deduped via the external SDK vendor chunk.
// Prefer the SDK config API; only reach for `z` for refinements/unions it can't express.
export { z } from "zod";
