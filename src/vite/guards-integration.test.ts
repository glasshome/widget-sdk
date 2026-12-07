import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runSchemaGuard } from "./index";

const tmpDir = mkdtempSync(join(import.meta.dir, ".guards-integration-test-"));

afterAll(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

test("the default introspector reads a real bundle in a subprocess", async () => {
  const outFile = join(tmpDir, "ok.js");
  writeFileSync(
    outFile,
    `import { z } from "zod";
export default { manifest: { name: "real" }, schema: z.toJSONSchema(z.object({ title: z.string() })), configVersion: 1, validate: () => ({ ok: true }) };
`,
  );
  await expect(runSchemaGuard({ outFile, widgetName: "real" })).resolves.toBeUndefined();
});

test("a bundle that throws on import fails the build", async () => {
  const outFile = join(tmpDir, "throws.js");
  writeFileSync(outFile, `throw new Error("boom at import");\n`);
  await expect(runSchemaGuard({ outFile, widgetName: "bad" })).rejects.toThrow(
    /Could not read "bad"/,
  );
});
