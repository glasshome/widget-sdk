import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type CapabilityGrant, matchesRead } from "@glasshome/widget-contract";
import { sdkImportsOf } from "@glasshome/widget-contract/sdk-floor";
import { conditionProblems } from "../framework/config/when";
import { assertNoHostThemeVars } from "./css-guard";
import type { ExampleConfigIssue, WidgetIntrospection } from "./introspect-core";
import {
  type IntrospectResult,
  type IntrospectSession,
  introspectOnce,
} from "./introspect-session";

/** The most previews the hub renders; declaring more fails the build instead of dropping extras. */
export const MAX_EXAMPLES = 20;

/**
 * Validate `examples` at build time.
 *
 * Runs before the settings early return, because a widget can declare
 * examples without a config schema and still deserves the check.
 */
async function assertExamplesValid(examples: unknown, widgetName: string): Promise<void> {
  if (examples === undefined) return;

  let z: typeof import("zod").z;
  try {
    ({ z } = await import("zod"));
  } catch {
    return;
  }

  const tile = z.number().int().positive();
  const schema = z
    .array(
      z.object({
        config: z.record(z.string(), z.unknown()),
        size: z.object({ w: tile, h: tile }),
        label: z.string().optional(),
      }),
    )
    .max(MAX_EXAMPLES);

  const result = schema.safeParse(examples);
  if (result.success) return;

  const detail = result.error.issues
    .map((issue) => {
      const at = issue.path.length ? `[${issue.path.join("][")}]` : "";
      return `  examples${at}: ${issue.message}`;
    })
    .join("\n");
  throw new Error(
    `[widget-sdk] Invalid \`examples\` for "${widgetName}":\n${detail}\n` +
      `Each example needs a \`config\` object and a \`size\` of whole positive tiles, ` +
      `and at most ${MAX_EXAMPLES} are rendered.`,
  );
}

function assertConditionsHold(schema: object | null, widgetName: string): void {
  const problems = schema ? conditionProblems(schema) : [];
  if (problems.length === 0) return;
  throw new Error(
    `[widget-sdk] "${widgetName}" states settings conditions that cannot hold:\n${problems.map((p) => `  settings: ${p}`).join("\n")}`,
  );
}

/**
 * Fail the build when an example's config does not satisfy the widget's own
 * settings. The check happens in the introspection subprocess, which is
 * where the live schema is; this only turns its findings into an error.
 *
 * Worth failing on: such an example renders a broken or empty widget, and the
 * preview publishes anyway, so the storefront shows a picture of the widget not
 * working. A wrong preview is worse than no preview.
 */
function assertExampleConfigsValid(
  issues: ExampleConfigIssue[] | undefined,
  widgetName: string,
): void {
  if (!issues?.length) return;

  const detail = issues
    .map((issue) => {
      const name = issue.label ? `"${issue.label}"` : `#${issue.index}`;
      return [`  examples[${issue.index}] ${name}:`, ...issue.problems.map((p) => `    ${p}`)].join(
        "\n",
      );
    })
    .join("\n");
  throw new Error(
    `[widget-sdk] Example config rejected by "${widgetName}"'s own settings:\n${detail}\n` +
      "Each example's `config` must be a config the widget would actually accept, " +
      "or its preview renders empty.",
  );
}

/** `useHome()` fields that read a fixed entity on the widget's behalf, so the widget must declare that read. */
export const HOOK_READS: Record<string, string> = { daylight: "sun.sun" };

/** A member read, a quoted key, or a destructured name (`const { daylight } = home()`). */
const readsField = (code: string, field: string) =>
  new RegExp(`\\.${field}\\b|\\[["'\`]${field}["'\`]\\]|[{,]\\s*["']?${field}["']?\\s*[,}:]`).test(
    code,
  );

export function assertHookReadsDeclared(
  code: string,
  capabilities: readonly CapabilityGrant[],
  widgetName: string,
): void {
  const imports = sdkImportsOf(code);
  if (!imports.has("useHome") && !imports.has("*")) return;
  for (const [field, entityId] of Object.entries(HOOK_READS)) {
    if (!readsField(code, field)) continue;
    if (matchesRead(capabilities, entityId)) continue;
    const domain = entityId.split(".")[0];
    throw new Error(
      `[widget-sdk] "${widgetName}" reads useHome().${field}, which reads ${entityId}, but its capabilities grant no read of it.\n` +
        `  Add { "domain": "${domain}", "access": "read" } to capabilities, so the homeowner is told before installing.`,
    );
  }
}

export type Introspector = (outFile: string) => IntrospectResult | Promise<IntrospectResult>;

type GuardArgs = Parameters<typeof runSchemaGuard>[0];

async function readDefinition(args: GuardArgs) {
  const read = args.session
    ? await args.session.introspect(args.outFile)
    : await (args.introspect ?? introspectOnce)(args.outFile);
  if (!read.ok) {
    // Fatal: a warning would let an unchecked widget reach publish.
    throw new Error(
      `[widget-sdk] Could not read "${args.widgetName}" to check it: ${read.reason}\n` +
        "  Its examples and config schema could not be validated, so the build cannot continue.\n" +
        "  This usually means the bundle throws while being imported.",
    );
  }
  return read.value;
}

async function assertDefinitionValid(args: GuardArgs, def: WidgetIntrospection): Promise<void> {
  const declaredName = def.manifest?.name ?? args.widgetName;
  // Shape first, or a malformed entry reads as a schema rejection.
  await assertExamplesValid(def.manifest?.examples, declaredName);
  assertExampleConfigsValid(def.exampleConfigIssues, declaredName);
  assertConditionsHold(def.schema, declaredName);
  const capabilities = def.manifest?.capabilities ?? [];
  assertHookReadsDeclared(readFileSync(args.outFile, "utf-8"), capabilities, declaredName);
}

/** Reads a built bundle's definition and fails the build on what the definition gets wrong. */
async function checkedDefinition(args: GuardArgs): Promise<WidgetIntrospection | null> {
  if (!existsSync(args.outFile)) return null;
  const def = await readDefinition(args);
  await assertDefinitionValid(args, def);
  return def;
}

export async function runSchemaGuard(args: {
  outFile: string;
  widgetName: string;
  /** Persistent worker to reuse. Only `bun widget connect`'s watch loop passes one. */
  session?: IntrospectSession;
  /** Reads the bundle when no session is given. Defaults to one subprocess per call. */
  introspect?: Introspector;
}): Promise<void> {
  await checkedDefinition(args);
}

/** The two checks every built widget passes, host theme vars in its CSS, then its definition; returns that definition. */
export async function checkBuiltWidget(args: {
  outDir: string;
  name: string;
  session?: IntrospectSession;
}): Promise<WidgetIntrospection | null> {
  assertNoHostThemeVars(args.outDir, args.name);
  return checkedDefinition({
    outFile: join(args.outDir, `${args.name}.js`),
    widgetName: args.name,
    session: args.session,
  });
}
