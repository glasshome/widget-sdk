import { getEntityView } from "@glasshome/sync-layer/guest";
import {
  type Command,
  COMMANDS,
  ENTITY_ID_PATTERN,
  isKind,
  type Kind,
  KIND_ALIASES,
  type KindsOf,
  serviceCallFailure,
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
  onSettled,
  TimeoutError,
  until,
  untrack,
  useContext,
} from "solid-js";
import { arrived, near, REPORTED, settlesOnAccept, within } from "../commands/table";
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

type CommandRun<V> = [V] extends [undefined] ? () => Promise<void> : (value: V) => Promise<void>;

export type EntityCommand<V, C extends Command = Command> = {
  command: C;
  /** A held drag, else the value sent until the entity reports it, else what the entity reports. */
  value: Accessor<V | undefined>;
  /** A word with no value runs bare; every other word takes the value it sets. */
  run: CommandRun<V>;
  busy: Accessor<boolean>;
  dragging: Accessor<boolean>;
  /** True for a moment after a word with no value ran; given an id, after it ran on that entity. */
  done: (key?: string) => boolean;
};

const holds = new WeakMap<object, (value: unknown) => void>();
const sendsHeld = new WeakMap<object, (value: unknown) => Promise<void>>();
const views = new WeakMap<object, () => EntityView | undefined>();
const allViews = new WeakMap<object, () => readonly EntityView[]>();

/** Shows a value while a finger is still moving; nothing is sent until `run`. */
export function holdCommand<V>(command: EntityCommand<V>, value: V): void {
  holds.get(command)?.(value);
}

/** Sends a value while a finger still holds the command: it stays dragging until `run` ends the drag. */
export function sendHeld<V>(command: EntityCommand<V>, value: V): Promise<void> {
  return sendsHeld.get(command)?.(value) ?? Promise.resolve();
}

/** Every target of a command the home reports. */
export const commandViews = <V>(command: EntityCommand<V>): readonly EntityView[] =>
  allViews.get(command)?.() ?? [];

/** The first target of a command as the home reports it now. */
export const commandView = <V>(command: EntityCommand<V>): EntityView | undefined =>
  views.get(command)?.();

const asArray = (t: CommandTarget): readonly (EntityView | string)[] =>
  t === undefined
    ? []
    : typeof t === "string" || !Array.isArray(t)
      ? [t as EntityView | string]
      : t;

const idOf = (item: EntityView | string) => (typeof item === "string" ? item : item.id);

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
    const id = idOf(item);
    const kind = kindOf(id, viewOf(item));
    if (kind === undefined || !takes.includes(kind)) return undefined;
    const held = groups.get(kind);
    if (held) held.push(id);
    else groups.set(kind, [id]);
  }
  return groups;
}

// A command's own refusal of a word is `refused`; the door's unsupported answer is a failed call.
function failureOf(cause: unknown): string {
  if (cause instanceof TimeoutError) return "timeout";
  const kind = serviceCallFailure((cause as { kind?: unknown } | null)?.kind);
  return kind === "unsupported" ? "failed" : kind;
}

/** The target a group's arrival is judged on: the first whose reading differs from the value sent. */
function judgeOf(
  command: Command,
  items: readonly (EntityView | string)[],
  value: unknown,
): EntityView | string | undefined {
  const moves = items.find((item) => {
    const view = viewOf(item);
    return view !== undefined && !near(REPORTED[command](view), value, 0);
  });
  return moves ?? items[0];
}

/** The judged target as the home reports it now. */
const liveView = (item: EntityView | string | undefined): EntityView | undefined =>
  item === undefined
    ? undefined
    : ((getEntityView(idOf(item)) as EntityView | undefined) ?? viewOf(item));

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
  const every = createMemo(() =>
    asArray(target()).flatMap((item) => {
      const view = viewOf(item);
      return view ? [view] : [];
    }),
  );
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
    judged: EntityView | string | undefined,
  ) {
    setSent(() => value);
    setBusy(true);
    const judge = () => liveView(judged);
    const start = judge();
    const before = start ? REPORTED[command](start) : undefined;
    const answers: unknown[] = yield Promise.all(
      [...groups].map(([kind, entityIds]) => door({ kind, command, entityIds, value })),
    );
    const deadline = deadlineOf(answers);
    if (settlesOnAccept(command) || deadline === undefined) return;
    try {
      yield until(
        () => {
          const e = judge();
          return e === undefined || arrived(command, e, value, before);
        },
        { timeout: deadline },
      );
    } catch (error) {
      // A device that rounds or ignores a nudge reports no change; within tolerance is an answer.
      const e = judge();
      if (error instanceof TimeoutError && e !== undefined && within(command, e, value)) return;
      throw error;
    }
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
    const registry = widgetRegistry(ctx);
    if (registry) {
      onSettled(() => {
        return registry.addPress(() => done());
      });
    }
  }

  const runAs = async (value: V | undefined, midDrag: boolean): Promise<void> => {
    // An action holds the writes its caller made in the same tick, so the drag ends before it starts.
    if (!midDrag) setDragging(false);
    flush();
    const mine = drags;
    const items = asArray(untrack(target));
    if (items.length === 0) return;
    const groups = byKind(command, items);
    const door = ctx.runCommand;
    if (!groups || !door) {
      if (mine === drags) setHeld(undefined);
      throw serviceCallError("refused");
    }
    try {
      await send(door, value, groups, judgeOf(command, items, value));
      if (COMMANDS[command].value === "none") markDone(items.map(idOf));
    } catch (cause) {
      throw serviceCallError(failureOf(cause), cause);
    } finally {
      if (mine === drags) setHeld(undefined);
    }
  };

  const result: EntityCommand<V, C> = {
    command,
    value: () => {
      const h = held();
      return h ? h.value : sent();
    },
    busy,
    dragging,
    done,
    run: ((value?: V) => runAs(value, false)) as CommandRun<V>,
  };

  const removeReading = widgetRegistry(ctx)?.addCommand(() => ({
    command,
    value: result.value(),
    busy: busy(),
  }));
  if (removeReading) onCleanup(removeReading);
  views.set(result, first);
  allViews.set(result, every);
  sendsHeld.set(result, (value) => runAs(value as V, true));
  holds.set(result, (value) => {
    drags++;
    setHeld({ value: value as V });
    setDragging(true);
  });
  return result;
}
