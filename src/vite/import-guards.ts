import { relative } from "node:path";
import {
  isHostProvidedModule,
  surfaceViolations,
  WIDGET_SURFACE_V2,
} from "@glasshome/widget-contract/widget-surface";
import { intersects, validRange } from "semver";
import type { Plugin } from "vite";
import { deprecations, formatDeprecation } from "../deprecations";
import { normalizePath } from "./normalize-path";

const GUEST_MODULES: ReadonlySet<string> = new Set(Object.keys(WIDGET_SURFACE_V2.modules));

/**
 * Modules the host serves to widgets; widgets must not bundle these. SDK 2 plus the SDK 1
 * list stay external so the guest surface guard names a module SDK 2 no longer serves
 * instead of bundling a second copy. Exact match only: a specifier the
 * host does not serve (e.g. "@glasshome/ui/tokens") must be bundled.
 */
export function isWidgetExternal(id: string): boolean {
  return isHostProvidedModule(id, 2) || isHostProvidedModule(id, 1) || GUEST_MODULES.has(id);
}

/** Fails the build when a bundle imports a module or name the SDK 2 guest does not serve. */
export function guestSurfaceGuard(): Plugin {
  return {
    name: "glasshome-widget:guest-surface",
    apply: "build",
    generateBundle(_options, bundle) {
      const problems = Object.values(bundle).flatMap((chunk) =>
        chunk.type === "chunk"
          ? surfaceViolations(chunk.code, WIDGET_SURFACE_V2).map((p) => `${chunk.fileName}: ${p}`)
          : [],
      );
      if (problems.length > 0) {
        throw new Error(
          `The SDK 2 widget engine does not serve these imports:\n  ${problems.join("\n  ")}`,
        );
      }
    },
  };
}

const WIDGET_SOURCE_RE = /\.(ts|tsx|js|jsx)$/;

const SYNC_LAYER_IMPORT_RE = /from\s+["']@glasshome\/sync-layer(\/[^"']*)?["']/;

/**
 * True when a widget source file imports `@glasshome/sync-layer` directly.
 * Same file filters as `isDirectUiImportSource`: node_modules is the SDK's own
 * business, and non-script assets are not scanned.
 */
export function isDirectSyncLayerImportSource(id: string, code: string): boolean {
  const file = normalizePath(id).split("?")[0] ?? "";
  if (file.includes("/node_modules/")) return false;
  if (!WIDGET_SOURCE_RE.test(file)) return false;
  return SYNC_LAYER_IMPORT_RE.test(code);
}

const HOST_IMPORT_RE = /(?:from|import)\s*\(?\s*["']@glasshome\/widget-sdk\/host(?:\/[^"']*)?["']/;

/** True when a widget source file imports `@glasshome/widget-sdk/host`, which only dash and the realm read. */
export function isHostImportSource(id: string, code: string): boolean {
  const file = normalizePath(id).split("?")[0] ?? "";
  if (file.includes("/node_modules/")) return false;
  if (!WIDGET_SOURCE_RE.test(file)) return false;
  return HOST_IMPORT_RE.test(code);
}

/** Fails the build when a widget imports `@glasshome/widget-sdk/host`; the sealed engine serves no such module. */
export function hostImportGuard(): Plugin {
  return {
    name: "glasshome-widget:host-import-guard",
    apply: "build",
    enforce: "pre",
    transform(code: string, id: string) {
      if (isHostImportSource(id, code)) {
        throw new Error(
          `Widgets must not import "@glasshome/widget-sdk/host" ` +
            `(imported by ${normalizePath(relative(process.cwd(), id.split("?")[0] ?? id))}). ` +
            `That subpath belongs to the app that mounts widgets; a widget reads its host through ` +
            `"@glasshome/widget-sdk" (e.g. useWidgetContext).`,
        );
      }
      return null;
    },
  };
}

/**
 * Fails the build when a widget imports @glasshome/sync-layer directly.
 * The single store instance lives in the host; bundling a second copy would
 * silently disconnect the widget from live state. Widgets must use the
 * hooks re-exported by @glasshome/widget-sdk (capability-routed by the host).
 *
 * Detection is a `transform` source scan, not `resolveId`. Rollup consults
 * `rollupOptions.external` before plugin `resolveId` hooks, so an externalized
 * specifier never reaches them: under Vite 8 this guard threw on nothing at all
 * and a seeded direct import built clean. A hard-error contract enforcing
 * nothing is worse than no contract, because the green build is read as proof.
 */
export function syncLayerImportGuard(): Plugin {
  return {
    name: "glasshome-widget:sync-layer-guard",
    apply: "build",
    enforce: "pre",
    transform(code: string, id: string) {
      if (isDirectSyncLayerImportSource(id, code)) {
        throw new Error(
          `Widgets must not import "@glasshome/sync-layer" directly ` +
            `(imported by ${normalizePath(relative(process.cwd(), id.split("?")[0] ?? id))}). ` +
            `Import the equivalent hook from "@glasshome/widget-sdk" instead ` +
            `(e.g. useEntity, useEntities, useEntityCommand).`,
        );
      }
      return null;
    },
  };
}

/**
 * True when a widget source file imports `@glasshome/ui` directly. The regex is
 * the registry's `sourcePattern` for `direct-ui-import`, so the build warning and
 * the widget-cli lint can never disagree on what counts as a direct import.
 * node_modules is excluded: dependencies and the SDK's own generated entries in
 * BUILD_CACHE_DIR (the theme `@import`) are the SDK's business, not the widget's.
 */
export function isDirectUiImportSource(id: string, code: string): boolean {
  const file = normalizePath(id).split("?")[0] ?? "";
  if (file.includes("/node_modules/")) return false;
  if (!WIDGET_SOURCE_RE.test(file)) return false;
  const entry = deprecations.find((d) => d.id === "direct-ui-import");
  if (!entry?.sourcePattern) return false;
  return new RegExp(entry.sourcePattern).test(code);
}

/**
 * Reports widget source that imports @glasshome/ui directly. Detection scans
 * module source in `transform` because externalized specifiers never reach
 * `resolveId` (rollup consults `external` for the bare id first).
 *
 * `warned` carries the files already reported across every build in one run, so
 * a module shared by N widgets is named once and not once per bundle it lands in.
 */
export function createUiImportTracker(warned: Set<string> = new Set()) {
  const offenders = new Set<string>();
  return {
    scan(id: string, code: string): void {
      if (isDirectUiImportSource(id, code)) {
        offenders.add(normalizePath(relative(process.cwd(), id.split("?")[0] ?? id)));
      }
    },
    /** Offending files this run has not reported yet; marks them reported. */
    take(): string[] {
      const fresh = [...offenders].filter((f) => !warned.has(f));
      for (const f of fresh) warned.add(f);
      return fresh;
    },
  };
}

/** True when the manifest's sdkVersion admits no SDK below 2.0.0, where direct ui imports end. */
function refusesDirectUi(sdkRange: string | undefined): boolean {
  if (!sdkRange || validRange(sdkRange) === null) return false;
  return !intersects(sdkRange, "<2.0.0", { includePrerelease: true });
}

/** Fails a widget whose sdkVersion admits only SDK 2 or later; warns one that still admits SDK 1. */
export function uiImportGuard(warned?: Set<string>, sdkRange?: string): Plugin {
  const tracker = createUiImportTracker(warned);
  const refuses = refusesDirectUi(sdkRange);
  return {
    name: "glasshome-widget:ui-import-guard",
    apply: "build",
    enforce: "pre",
    transform(code: string, id: string) {
      if (refuses && isDirectUiImportSource(id, code)) {
        throw new Error(
          `Widgets on SDK 2 must not import "@glasshome/ui" directly ` +
            `(imported by ${normalizePath(relative(process.cwd(), id.split("?")[0] ?? id))}). ` +
            `Import the same export from "@glasshome/widget-sdk" instead.`,
        );
      }
      tracker.scan(id, code);
      return null;
    },
    buildEnd() {
      const fresh = tracker.take();
      if (fresh.length === 0) return;
      const entry = deprecations.find((d) => d.id === "direct-ui-import");
      const notice = entry
        ? formatDeprecation(entry)
        : '[@glasshome/widget-sdk] Direct @glasshome/ui imports are deprecated; import the same export from "@glasshome/widget-sdk".';
      const files = fresh.map((f) => `    ${f}`).join("\n");
      console.warn(`${notice}\n  Direct @glasshome/ui import(s) in:\n${files}`);
    },
  };
}
