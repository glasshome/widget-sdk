import { getEntityView } from "@glasshome/sync-layer";
import {
  type Command,
  COMMANDS,
  ENTITY_ID_PATTERN,
  isKind,
  type Kind,
  KIND_ALIASES,
  type KindsOf,
  type ValueOf,
} from "@glasshome/widget-contract";
import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import {
  type Accessor,
  action,
  createMemo,
  createOptimistic,
  createSignal,
  flush,
  onCleanup,
  TimeoutError,
  until,
  untrack,
  useContext,
} from "solid-js";
import { arrived, REPORTED, settlesOnAccept } from "../commands/table";
import { serviceCallError } from "../commands/service-call-error";
import type { EntityView } from "../types";
import { WidgetCtx } from "./use-widget-context";
import { widgetRegistry } from "./widget-registry";

const DONE_MS = 1_600;

export type CommandTarget =
  | EntityView
  | readonly EntityView[]
  | string
  | readonly string[]
  | undefined;

type ViewKind<V> = V extends { kind: infer K } ? (K extends Kind ? K : Kind) : Kind;
type TargetKind<T> = [T] extends [string | readonly string[]]
  ? Kind
  : T extends readonly (infer V)[]
    ? ViewKind<V>
    : ViewKind<T>;
type EveryKindTakes<K extends Kind> = {
  [C in Command]: [K] extends [KindsOf<C>] ? C : never;
}[Command];

/** The words a target takes: those every kind in it takes, or any word when its kinds are unknown. */
export type CommandFor<T> = [Kind] extends [TargetKind<NonNullable<T>>]
  ? Command
  : EveryKindTakes<TargetKind<NonNullable<T>>>;

export type EntityCommand<V, C extends Command = Command> = {
  command: C;
  /** A held drag, else the value sent until the entity reports it, else what the entity reports. */
  value: Accessor<V | undefined>;
  run: (value?: V) => Promise<void>;
  busy: Accessor<boolean>;
  dragging: Accessor<boolean>;
  /** True for a moment after a word with no value ran; given an id, after it ran on that entity. */
  done: (key?: string) => boolean;
};

const holds = new WeakMap<object, (value: unknown) => void>();

/** Shows a value while a finger is still moving; nothing is sent until `run`. */
export function holdCommand<V>(command: EntityCommand<V>, value: V): void {
  holds.get(command)?.(value);
}

const asArray = (t: CommandTarget): readonly (EntityView | string)[] =>
  t === undefined
    ? []
    : typeof t === "string" || !Array.isArray(t)
      ? [t as EntityView | string]
      : t;

const viewOf = (item: EntityView | string | undefined): EntityView | undefined =>
  typeof item === "string" ? (getEntityView(item) as EntityView | undefined) : item;

function kindOf(id: string, view: EntityView | undefined): Kind | undefined {
  if (view) return isKind(view.kind) ? view.kind : undefined;
  const prefix = ENTITY_ID_PATTERN.exec(id)?.groups?.prefix;
  if (prefix === undefined) return undefined;
  if (Object.hasOwn(KIND_ALIASES, prefix)) return KIND_ALIASES[prefix];
  return isKind(prefix) ? prefix : undefined;
}

/** One group per kind in target order; undefined when an id has no kind or its kind lacks the word. */
function byKind(
  command: Command,
  items: readonly (EntityView | string)[],
): Map<Kind, string[]> | undefined {
  const takes: readonly Kind[] = COMMANDS[command].kinds;
  const groups = new Map<Kind, string[]>();
  for (const item of items) {
    const id = typeof item === "string" ? item : item.id;
    const kind = kindOf(id, viewOf(item));
    if (kind === undefined || !takes.includes(kind)) return undefined;
    const held = groups.get(kind);
    if (held) held.push(id);
    else groups.set(kind, [id]);
  }
  return groups;
}

const RUN_KINDS: ReadonlySet<string> = new Set(["refused", "timeout", "declined"]);

function failureOf(cause: unknown): string {
  if (cause instanceof TimeoutError) return "timeout";
  const kind = (cause as { kind?: unknown } | null)?.kind;
  return typeof kind === "string" && RUN_KINDS.has(kind) ? kind : "failed";
}

function deadlineOf(answers: readonly unknown[]): number | undefined {
  let deadline: number | undefined;
  for (const answer of answers) {
    const ms = (answer as { deadlineMs?: unknown } | null)?.deadlineMs;
    if (typeof ms === "number" && ms > 0) deadline = Math.max(deadline ?? 0, ms);
  }
  return deadline;
}

/** One command word on one or more entities: the sent value shows at once and holds until the entity reports it, within the word's tolerance, or the home's deadline passes. */
export function useEntityCommand<T extends CommandTarget, C extends CommandFor<T>>(
  target: Accessor<T>,
  command: C,
): EntityCommand<ValueOf<C>, C> {
  type V = ValueOf<C>;
  const ctx = useContext(WidgetCtx);
  if (!ctx) throw new Error("useEntityCommand must be used within a Widget component");
  const first = createMemo(() => viewOf(asArray(target())[0]));
  const reported = (): V | undefined => {
    const e = first();
    return e ? (REPORTED[command](e) as V | undefined) : undefined;
  };
  const [sent, setSent] = createOptimistic<V | undefined>(reported);
  const [busy, setBusy] = createOptimistic(false);
  const [held, setHeld] = createSignal<{ value: V }>();
  const [dragging, setDragging] = createSignal(false);
  const [ran, setRan] = createSignal<ReadonlySet<string>>();
  let drags = 0;
  let timer: TimerHandle | undefined;
  onCleanup(() => systemClock.clearTimeout(timer));

  const send = action(function* (
    door: NonNullable<typeof ctx.runCommand>,
    value: V | undefined,
    groups: Map<Kind, string[]>,
  ) {
    setSent(() => value);
    setBusy(true);
    const before = reported();
    const answers: unknown[] = yield Promise.all(
      [...groups].map(([kind, entityIds]) => door({ kind, command, entityIds, value })),
    );
    const deadline = deadlineOf(answers);
    if (settlesOnAccept(command) || deadline === undefined) return;
    yield until(
      () => {
        const e = first();
        return e === undefined || arrived(command, e, value, before);
      },
      { timeout: deadline },
    );
  });

  const done = (key?: string) => {
    const keys = ran();
    return keys !== undefined && (key === undefined || keys.has(key));
  };
  const markDone = (keys: readonly string[]) => {
    setRan(new Set(keys));
    systemClock.clearTimeout(timer);
    timer = systemClock.setTimeout(() => setRan(undefined), DONE_MS);
  };
  if (command === "press") {
    const remove = widgetRegistry(ctx)?.addPress(() => done());
    if (remove) onCleanup(remove);
  }

  const result: EntityCommand<V, C> = {
    command,
    value: () => {
      const h = held();
      return h ? h.value : sent();
    },
    busy,
    dragging,
    done,
    run: async (value) => {
      // An action holds the writes its caller made in the same tick, so the drag ends before it starts.
      setDragging(false);
      flush();
      const mine = drags;
      const items = asArray(untrack(target));
      const groups = byKind(command, items);
      const door = ctx.runCommand;
      if (!groups || !door) {
        if (mine === drags) setHeld(undefined);
        throw serviceCallError("refused");
      }
      try {
        await send(door, value, groups);
        if (COMMANDS[command].value === "none")
          markDone(items.map((item) => (typeof item === "string" ? item : item.id)));
      } catch (cause) {
        throw serviceCallError(failureOf(cause), cause);
      } finally {
        if (mine === drags) setHeld(undefined);
      }
    },
  };
  holds.set(result, (value) => {
    drags++;
    setHeld({ value: value as V });
    setDragging(true);
  });
  return result;
}
