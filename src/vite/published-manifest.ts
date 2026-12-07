import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { formatSchemaError, widgetManifestSchema } from "@glasshome/widget-contract";
import { deriveFloor, releasesInChangelog } from "@glasshome/widget-contract/sdk-floor";
import { buildSdkVersion } from "@glasshome/widget-contract/sdk-version";
import type { WidgetIntrospection } from "./introspect-core";

const SDK_PKG = "@glasshome/widget-sdk";

export interface InstalledSdk {
  dir: string;
  /** The version this SDK builds as. */
  version: string;
}

export function installedSdk(root: string): InstalledSdk {
  const require = createRequire(join(root, "package.json"));
  const pkgPath = require.resolve(`${SDK_PKG}/package.json`);
  const version = buildSdkVersion(JSON.parse(readFileSync(pkgPath, "utf-8")));
  if (!version) throw new Error(`[widget-sdk] ${pkgPath} declares no version to build against.`);
  return { dir: dirname(pkgPath), version };
}

const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*["'](\.\.?\/[^"']+)["']/g;

/** The bundle and every chunk it reaches by relative import, one string. */
function bundleCode(entry: string): string {
  const pending = [entry];
  const seen = new Set<string>();
  const parts: string[] = [];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const code = readFileSync(file, "utf-8");
    parts.push(code);
    for (const match of code.matchAll(RELATIVE_IMPORT)) {
      if (match[1]) pending.push(resolve(dirname(file), match[1]));
    }
  }
  return parts.join("\n");
}

/** The oldest SDK the bundle runs on, from what it imports and this SDK's export history. */
function sdkFloor(root: string, sdk: InstalledSdk, bundle: string, widgetName: string): string {
  const require = createRequire(join(root, "package.json"));
  const history = JSON.parse(readFileSync(require.resolve(`${SDK_PKG}/export-history`), "utf-8"));
  const changelog = join(sdk.dir, "CHANGELOG.md");
  const releases = existsSync(changelog)
    ? releasesInChangelog(readFileSync(changelog, "utf-8"))
    : "trusted";
  const result = deriveFloor({
    code: bundleCode(bundle),
    history,
    buildSdk: sdk.version,
    releases,
  });
  switch (result.kind) {
    case "floor":
      return result.floor;
    case "refused":
      throw new Error(
        `[widget-sdk] "${widgetName}" imports ${result.names.join(", ")} from ${SDK_PKG}, which SDK ${sdk.version} does not export.`,
      );
    case "incomplete":
      throw new Error(
        `[widget-sdk] The SDK's export history has no entry for ${result.releases.join(", ")}, so "${widgetName}" has no floor. Run scripts/backfill-export-history.ts in the SDK, then rebuild it.`,
      );
    default: {
      const never: never = result;
      return never;
    }
  }
}

/** Writes `<outDir>/<name>/manifest.json`: the definition's manifest with what the build derives. */
export function writePublishedManifest(args: {
  root: string;
  outDir: string;
  name: string;
  sdk: InstalledSdk;
  definition: WidgetIntrospection;
}): void {
  const { definition: def, name } = args;
  const floor = sdkFloor(args.root, args.sdk, join(args.outDir, `${name}.js`), name);
  const parsed = widgetManifestSchema.safeParse({
    ...def.manifest,
    sdkVersion: `^${floor}`,
    ...(def.schema && { schema: def.schema }),
    defaultConfig: { ...def.defaultConfig, configVersion: def.configVersion },
    configVersion: def.configVersion,
  });
  if (!parsed.success) {
    throw new Error(
      `[widget-sdk] "${name}" has no publishable manifest: ${formatSchemaError(parsed.error)}`,
    );
  }
  const dir = join(args.outDir, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "manifest.json"), `${JSON.stringify(parsed.data, null, 2)}\n`);
}
