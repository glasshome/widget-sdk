import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { expect, test } from "bun:test";
import { scanPackage } from "./export-names";
import {
  HASS_SURFACE,
  HOST_DEFINITION_READER,
  SDK_2_REMOVED,
  SDK_2_SURFACE,
  SDK_2_TYPES,
} from "./sdk-2-surface";

const pkgDir = resolve(import.meta.dir, "..");
const history: Record<string, string[]> = JSON.parse(
  readFileSync(resolve(pkgDir, "dist/export-history.json"), "utf-8"),
);
const sdk1 = history["1.36.1"] ?? [];
const { version } = JSON.parse(readFileSync(resolve(pkgDir, "package.json"), "utf-8")) as {
  version: string;
};
const surfaceKey = version.startsWith("2.") ? version : "2.0.0";

function declaredNames(file: string): string[] {
  const code = readFileSync(file, "utf-8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  const names: string[] = [];
  for (const [, list = ""] of code.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g))
    for (const spec of list.split(",")) {
      const name = spec
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .at(-1);
      if (name) names.push(name);
    }
  const declared =
    /export\s+(?:declare\s+)?(?:abstract\s+)?(?:const|let|var|function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g;
  for (const [, name = ""] of code.matchAll(declared)) names.push(name);
  for (const [, name = ""] of code.matchAll(/export\s+\*\s+as\s+([\w$]+)/g)) names.push(name);
  for (const [, spec = ""] of code.matchAll(/export\s+\*\s+from\s+["']([^"']+)["']/g)) {
    const base = resolve(dirname(file), spec);
    const next = [`${base}.d.ts`, `${base}/index.d.ts`].find((path) => existsSync(path));
    if (!next) throw new Error(`${file}: cannot follow export * from "${spec}"`);
    names.push(...declaredNames(next));
  }
  return names;
}

test("the SDK 2 surface is 16 names and ./hass serves 2", () => {
  expect(SDK_2_SURFACE).toHaveLength(16);
  expect(new Set(SDK_2_SURFACE).size).toBe(16);
  expect(HASS_SURFACE).toEqual(["hassField", "useHass"]);
});

test("the removed list is every SDK 1 name the surface drops", () => {
  expect(SDK_2_REMOVED).toEqual(sdk1.filter((n) => !SDK_2_SURFACE.includes(n)).sort());
  expect(SDK_2_REMOVED).toHaveLength(148);
});

test("the built entry serves exactly the SDK 2 surface", () => {
  expect([...(scanPackage(pkgDir) ?? [])].sort()).toEqual([...SDK_2_SURFACE].sort());
  expect(history[surfaceKey]).toEqual([...SDK_2_SURFACE].sort());
});

test("the built entry declares exactly the SDK 2 surface and types", () => {
  expect(declaredNames(resolve(pkgDir, "dist/index.d.ts")).sort()).toEqual(
    [...SDK_2_SURFACE, ...SDK_2_TYPES].sort(),
  );
});

test("the definition reader is on ./host and never on the author entry", () => {
  const host = declaredNames(resolve(pkgDir, "dist/host/index.d.ts"));
  const author = declaredNames(resolve(pkgDir, "dist/index.d.ts"));
  for (const name of HOST_DEFINITION_READER) {
    expect(host).toContain(name);
    expect(author).not.toContain(name);
  }
});

test("the testing entry serves readDefinition, so an author's test never imports ./host", () => {
  expect(declaredNames(resolve(pkgDir, "dist/testing/index.d.ts"))).toEqual(
    expect.arrayContaining(["readDefinition", "DefinitionFields"]),
  );
});
