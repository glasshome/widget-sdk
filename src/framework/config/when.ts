import { type ConditionProblem, parseShowCondition, settingShown } from "@glasshome/ui/solid";
import { z, type ZodType } from "zod";
import {
  type Field,
  groupShape,
  type Infer,
  type SettingsShape,
  type WhensOf,
  zodOf,
} from "./field";

type Scalar = string | number | boolean;
type Range = { readonly min?: number; readonly max?: number };

/** A `when` option as a field states it, before the shape around it is known. */
export type WhenInput =
  | { readonly key: string; readonly eq: Scalar }
  | { readonly key: string; readonly oneOf: readonly Scalar[] }
  | { readonly key: string; readonly range: Range }
  | { readonly not: WhenInput }
  | { readonly all: readonly WhenInput[] }
  | { readonly any: readonly WhenInput[] };

type Leaves<C, Prefix extends string = ""> = C extends readonly unknown[]
  ? never
  : C extends object
    ? {
        [K in keyof C & string]-?: NonNullable<C[K]> extends Scalar
          ? [`${Prefix}${K}`, NonNullable<C[K]>]
          : NonNullable<C[K]> extends readonly unknown[]
            ? never
            : Leaves<NonNullable<C[K]>, `${Prefix}${K}.`>;
      }[keyof C & string]
    : never;

type Test<L> = L extends [infer P, infer V]
  ?
      | { readonly key: P; readonly eq: V }
      | { readonly key: P; readonly oneOf: readonly V[] }
      | (V extends number ? { readonly key: P; readonly range: Range } : never)
  : never;

type Condition<C> =
  | Test<Leaves<C>>
  | { readonly not: Condition<C> }
  | { readonly all: readonly Condition<C>[] }
  | { readonly any: readonly Condition<C>[] };

type Unmet<S extends SettingsShape> = Exclude<WhensOf<S>, Condition<Infer<S>>>;

/** Refuses a shape whose conditions read a setting it does not have, or a value that setting cannot hold. */
export type WhenCheck<S extends SettingsShape> = [Unmet<S>] extends [never]
  ? unknown
  : { readonly "when reads a setting this shape lacks, or a value it cannot hold": Unmet<S> };

type Node = {
  type?: unknown;
  enum?: readonly unknown[];
  formType?: string;
  properties?: Record<string, Node>;
  items?: Node;
  oneOf?: readonly Node[];
  when?: WhenInput;
};

type Setting = { path: string; when?: WhenInput; parent?: string; node: Node };

const isGroup = (node: Node) =>
  node.type === "object" && node.properties !== undefined && node.formType === undefined;

function carriesWhen(node: Node): boolean {
  if (node.when !== undefined) return true;
  const below = [...Object.values(node.properties ?? {}), ...(node.oneOf ?? [])];
  if (node.items) below.push(node.items);
  return below.some(carriesWhen);
}

function settingsOf(node: Node, out: Map<string, Setting>, parent?: string): void {
  for (const [key, sub] of Object.entries(node.properties ?? {})) {
    const path = parent === undefined ? key : `${parent}.${key}`;
    out.set(path, { path, when: sub.when, parent, node: sub });
    if (isGroup(sub)) settingsOf(sub, out, path);
    else if (carriesWhen({ ...sub, when: undefined }))
      throw new Error(
        `settings: a field inside "${path}" states when; only settings outside field.list and field.variants can`,
      );
  }
}

function leavesOf(when: WhenInput): Extract<WhenInput, { key: string }>[] {
  if ("not" in when) return leavesOf(when.not);
  if ("all" in when) return when.all.flatMap(leavesOf);
  if ("any" in when) return when.any.flatMap(leavesOf);
  return [when];
}

const scalarType = (node: Node) =>
  node.type === "integer" ? "number" : typeof node.type === "string" ? node.type : undefined;

function assertTest(owner: string, test: Extract<WhenInput, { key: string }>, target?: Setting) {
  const type = target ? scalarType(target.node) : undefined;
  if (!target || isGroup(target.node) || !["string", "number", "boolean"].includes(type ?? "")) {
    throw new Error(`settings: "${owner}" shows when "${test.key}", which names no setting`);
  }
  const values = "eq" in test ? [test.eq] : "oneOf" in test ? test.oneOf : [];
  const never = values.find(
    (v) => typeof v !== type || (target.node.enum !== undefined && !target.node.enum.includes(v)),
  );
  if (never !== undefined) {
    throw new Error(
      `settings: "${owner}" shows when "${test.key}" is ${JSON.stringify(never)}, which it never holds`,
    );
  }
  if ("range" in test && type !== "number") {
    throw new Error(`settings: "${owner}" tests a range on "${test.key}", which holds no number`);
  }
}

const UNREADABLE: Record<ConditionProblem, string> = {
  "not-a-condition": "states a when that is no condition object",
  operator: "states a when node without exactly one of eq, oneOf, range, not, all, any",
  key: 'states a when key that is empty, starts with ".", or holds "[" or "/"',
  value: "states a when value of the wrong form (a scalar, a non-empty list, or a min/max range)",
  "too-deep": "states a when nested deeper than 16 levels",
  "too-large": "states a when of more than 256 nodes",
};

function assertNoLoop(settings: Map<string, Setting>): void {
  const done = new Set<string>();
  const visit = (path: string, trail: readonly string[]): void => {
    if (done.has(path)) return;
    if (trail.includes(path)) {
      const loop = [...trail.slice(trail.indexOf(path)), path].map((p) => `"${p}"`).join(", ");
      throw new Error(`settings: conditions wait on each other in a loop: ${loop}`);
    }
    const setting = settings.get(path);
    const next = [
      ...(setting?.parent ? [setting.parent] : []),
      ...(setting?.when ? leavesOf(setting.when).map((test) => test.key) : []),
    ];
    for (const key of next) visit(key, [...trail, path]);
    done.add(path);
  };
  for (const path of settings.keys()) visit(path, []);
}

/** The settings a form schema lets a condition name, checked; throws naming the first condition that cannot hold. */
export function conditionedSettings(schema: object): string[] {
  const settings = new Map<string, Setting>();
  settingsOf(schema as Node, settings);
  for (const { path, when } of settings.values()) {
    if (when === undefined) continue;
    const parsed = parseShowCondition(when);
    if (!parsed.ok) throw new Error(`settings: "${path}" ${UNREADABLE[parsed.problem]}`);
    for (const test of leavesOf(when)) assertTest(path, test, settings.get(test.key));
  }
  assertNoLoop(settings);
  return [...settings.values()].filter((s) => s.when !== undefined).map((s) => s.path);
}

/** The conditioned settings a config hides. */
export function hiddenSettings(
  schema: object,
  conditioned: readonly string[],
  config: unknown,
): string[] {
  return conditioned.filter((path) => !settingShown(schema, config, path.split(".")));
}

/** A parser that keeps a hidden setting's stored value whatever it holds, and checks the rest. */
export function parserFor(
  shape: SettingsShape,
  hidden: readonly string[],
  prefix = "",
): z.ZodObject {
  const out: Record<string, ZodType> = {};
  for (const [key, f] of Object.entries(shape)) {
    const path = prefix + key;
    const inner = groupShape(f);
    if (hidden.includes(path)) out[key] = zodOf(f).catch((ctx: z.core.$ZodCatchCtx) => ctx.value);
    else if (inner && hidden.some((h) => h.startsWith(`${path}.`)))
      out[key] = parserFor(inner, hidden, `${path}.`).default(defaultsOf(f));
    else out[key] = zodOf(f);
  }
  return z.object(out);
}

function defaultsOf(f: Field<unknown, boolean, unknown>): Record<string, unknown> {
  const parsed = zodOf(f).safeParse(undefined);
  return parsed.success ? (parsed.data as Record<string, unknown>) : {};
}

/** The config with every hidden setting removed, as `check` reads it. */
export function withoutHidden(config: object, hidden: readonly string[]): Record<string, unknown> {
  const out = structuredClone(config) as Record<string, unknown>;
  for (const path of hidden) {
    const segments = path.split(".");
    const last = segments.pop();
    let at: unknown = out;
    for (const segment of segments)
      at =
        typeof at === "object" && at !== null
          ? (at as Record<string, unknown>)[segment]
          : undefined;
    if (last !== undefined && typeof at === "object" && at !== null)
      delete (at as Record<string, unknown>)[last];
  }
  return out;
}
