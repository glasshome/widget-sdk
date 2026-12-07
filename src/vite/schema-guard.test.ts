import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runSchemaGuard } from "./index";
import { inProcessIntrospector } from "./in-process-introspector";

// Fixture bundles live inside the repo so their `import "zod"` resolves
// against this package's node_modules.
const tmpDir = mkdtempSync(join(import.meta.dir, ".schema-guard-test-"));

afterAll(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

let fixtureCount = 0;

describe("settings conditions", () => {
  function guard(when: unknown) {
    const name = `when-${fixtureCount++}`;
    const outFile = join(tmpDir, `${name}.js`);
    const schema = {
      type: "object",
      properties: { s: { type: "boolean" }, a: { type: "string", when } },
    };
    writeFileSync(
      outFile,
      `export default { manifest: { name: "${name}" }, schema: ${JSON.stringify(schema)}, validate: () => ({ ok: true }) };\n`,
    );
    return runSchemaGuard({
      introspect: inProcessIntrospector,
      outFile,
      widgetName: name,
    });
  }

  test("a when the SDK cannot read fails the build, naming the setting", async () => {
    await expect(guard({ key: "s", empty: true })).rejects.toThrow(
      'settings: "a" states a when node without exactly one of eq, oneOf, range, not, all, any',
    );
    await expect(guard({ key: "nope", eq: true })).rejects.toThrow(
      'settings: "a" shows when "nope", which names no setting',
    );
  });

  test("a readable when builds", async () => {
    await expect(guard({ key: "s", eq: true })).resolves.toBeUndefined();
  });
});
