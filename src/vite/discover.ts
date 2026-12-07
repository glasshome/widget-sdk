import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { formatSchemaError, widgetManifestSchema } from "@glasshome/widget-contract";

interface DiscoveredWidget {
  name: string;
  entry: string;
}

/** `common` and any `_`-prefixed folder hold code the widgets share. */
const isSharedFolder = (name: string) => name === "common" || name.startsWith("_");

/** A widget is `src/<w>/index.tsx`. */
export function discoverWidgets(srcDir: string): DiscoveredWidget[] {
  if (!existsSync(srcDir)) return [];
  return readdirSync(srcDir).flatMap((dir) => {
    if (isSharedFolder(dir)) return [];
    const entry = resolve(srcDir, dir, "index.tsx");
    if (!statSync(resolve(srcDir, dir)).isDirectory() || !existsSync(entry)) return [];
    return [{ name: dir, entry }];
  });
}

/** The published manifest of every discovered widget the build has written. */
function registryEntries(srcDir: string, outDir: string): unknown[] {
  return discoverWidgets(srcDir).flatMap(({ name }) => {
    const manifestPath = join(outDir, name, "manifest.json");
    if (!existsSync(manifestPath)) return [];
    const parsed = widgetManifestSchema.safeParse(JSON.parse(readFileSync(manifestPath, "utf-8")));
    if (!parsed.success) {
      throw new Error(
        `[registry] Invalid manifest for "${name}": ${formatSchemaError(parsed.error)}`,
      );
    }
    const hasCss = existsSync(join(outDir, `${name}.css`));
    return [
      {
        ...parsed.data,
        bundleUrl: `./${name}.js`,
        ...(hasCss ? { cssUrl: `./${name}.css` } : {}),
      },
    ];
  });
}

/** Generate registry.json from the published manifests in outDir. */
export function generateRegistry(srcDir: string, outDir: string): void {
  const widgets = registryEntries(srcDir, outDir);
  const registry = {
    version: 1,
    generatedAt: new Date().toISOString(),
    baseUrl: "./",
    widgets,
  };

  if (!existsSync(outDir)) {
    mkdirSync(outDir, { recursive: true });
  }
  writeFileSync(join(outDir, "registry.json"), JSON.stringify(registry, null, 2));
  console.log(`[registry] Generated registry.json with ${widgets.length} widget(s)`);
}
