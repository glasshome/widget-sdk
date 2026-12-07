import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { normalizePath } from "./normalize-path";

function newestMtime(dir: string, skip: (name: string) => boolean): number {
  if (!existsSync(dir)) return 0;
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip(entry.name)) continue;
    const path = join(dir, entry.name);
    const mtime = entry.isDirectory() ? newestMtime(path, skip) : statSync(path).mtimeMs;
    newest = Math.max(newest, mtime);
  }
  return newest;
}

const notBuildInput = (name: string) =>
  name.startsWith(".") || name === "node_modules" || name.includes(".test.");

/** A package checked out from source whose source changed after its last build. */
function staleDist(pkgDir: string): boolean {
  const src = join(pkgDir, "src");
  if (normalizePath(pkgDir).includes("/node_modules/") || !existsSync(src)) return false;
  return newestMtime(src, notBuildInput) > newestMtime(join(pkgDir, "dist"), () => false);
}

function packageDir(from: string, name: string): string | null {
  try {
    return realpathSync(dirname(createRequire(from).resolve(`${name}/package.json`)));
  } catch {
    return null;
  }
}

/**
 * The build and the definition read run the SDK's dist and its GlassHome packages' dists,
 * so a workspace source newer than its dist would publish what the stale dist derives.
 */
export function assertWorkspaceDistsFresh(root: string, sdkDir: string): void {
  const pkg = JSON.parse(readFileSync(join(sdkDir, "package.json"), "utf-8"));
  const glasshome = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }).filter((name) =>
    name.startsWith("@glasshome/"),
  );
  const fromSdk = join(sdkDir, "package.json");
  const dirs = [
    packageDir(join(root, "package.json"), pkg.name),
    ...glasshome.map((name) => packageDir(fromSdk, name)),
  ];
  const stale = dirs.filter((dir): dir is string => dir !== null && staleDist(dir));
  if (stale.length === 0) return;
  throw new Error(
    `[widget-sdk] These packages changed since their last build, and the widget build runs their dist:\n${stale
      .map((dir) => `  ${dir}`)
      .join("\n")}\n  Run \`bun run build\` in each, then build the widgets again.`,
  );
}
