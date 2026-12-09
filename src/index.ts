// Core widget API

export { defineWidget } from "./define-widget";
// Home Assistant data & service hooks (host-provided sync-layer instance)
export * from "./data";
// Framework (widget composition API)
// Re-exports framework components, hooks, design tokens, theming, and types
export * from "./framework";
// Host UI primitives (re-exported from @glasshome/ui/solid, gated by sdkVersion)
export * from "./ui";
// What a widget material reads
export type { MaterialTerms } from "@glasshome/ui/tokens";
export type { BundledCatalog } from "@glasshome/widget-contract/i18n-format";
export type { Kind } from "@glasshome/widget-contract";
export type {
  CheckIssue,
  GridSize,
  MigrateStep,
  WidgetDefinition,
  WidgetExample,
  WidgetManifest,
  WidgetProps,
} from "./types";
