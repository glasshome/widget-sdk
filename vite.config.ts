import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";

export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: {
        index: "src/index.ts",
        "testing/index": "src/testing/index.ts",
        "testing/tools": "src/testing/tools.ts",
        deprecations: "src/deprecations.ts",
        "media/camera-source": "src/media/camera-source.ts",
        "media/camera-stream": "src/media/camera-stream.tsx",
        "framework/form-schema-writer": "src/framework/form-schema-writer.ts",
        "framework/theming/tokens": "src/framework/theming/tokens.ts",
        "hass/index": "src/hass/index.ts",
        "host/index": "src/host/index.ts",
      },
      formats: ["es"],
    },
    rollupOptions: {
      // The camera code, the form schema writer and the tokens each stay in their own file, which a sealed engine swaps.
      preserveEntrySignatures: "allow-extension",
      output: {
        manualChunks: (id) =>
          id.endsWith("/src/framework/i18n/sdk-text.ts") ? "sdk-text" : undefined,
      },
      external: [
        "solid-js",
        "@solidjs/web",
        "vite",
        "node:child_process",
        "node:crypto",
        "node:fs",
        "node:module",
        "node:path",
        "node:url",
        // This package, by its own name. `src/host/instantiate-widget.ts`
        // self-references so `WidgetCtx` keeps a single address across every
        // build shape; inlining it here would defeat that and restore the
        // duplicate-context bug (finding 45).
        "@glasshome/widget-sdk",
        // Peer/workspace dependencies -- not bundled
        "@glasshome/sync-layer",
        "@glasshome/sync-layer/guest",
        "@glasshome/sync-layer/solid",
        "@glasshome/ui",
        "@glasshome/ui/solid",
        "@glasshome/widget-contract",
        "@glasshome/widget-contract/sdk-floor",
        "@solid-primitives/resize-observer",
        "clsx",
        "hls.js",
        "tailwind-merge",
        "zod",
      ],
    },
  },
});
