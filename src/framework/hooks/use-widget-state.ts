import { createMemoryWidgetState, type WidgetStateVerdict } from "@glasshome/widget-contract/state";
import { type Accessor, createMemo, createSignal, type Signal, untrack } from "solid-js";
import type { HostWidgetContext, WidgetStateStore } from "./use-widget-context";
import { REGISTRY_KEY } from "./widget-registry";

function toJson(value: unknown): string | null | undefined {
  if (value === undefined) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

function parseJson(text: string | undefined): unknown {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function createMemoryStore(): WidgetStateStore {
  const memory = createMemoryWidgetState();
  const signals = new Map<string, Signal<string | undefined>>();
  const signalFor = (key: string) => {
    let signal = signals.get(key);
    if (!signal) {
      signal = createSignal<string | undefined>(memory.snapshot()[key]);
      signals.set(key, signal);
    }
    return signal;
  };
  return {
    // Reads lag writes until flush; the plain entries answer a read right after a write.
    read: (key) => {
      signalFor(key)[0]();
      return parseJson(memory.snapshot()[key]);
    },
    write(key, value) {
      const json = toJson(value);
      if (json === undefined) return Object.freeze({ kind: "value" });
      const verdict = memory.write(key, json);
      if (verdict.kind === "ok") signalFor(key)[1](json ?? undefined);
      return verdict;
    },
  };
}

const memoryStores = new WeakMap<object, WidgetStateStore>();

const parentOf = (ctx: object) => (ctx as { [REGISTRY_KEY]?: object })[REGISTRY_KEY];

function hostContextOf(ctx: HostWidgetContext): object {
  let host: object = ctx;
  let parent = parentOf(host);
  while (parent) {
    host = parent;
    parent = parentOf(host);
  }
  return host;
}

function storeFor(ctx: HostWidgetContext): WidgetStateStore {
  if (ctx.state) return ctx.state;
  const host = hostContextOf(ctx);
  let store = memoryStores.get(host);
  if (!store) {
    store = createMemoryStore();
    memoryStores.set(host, store);
  }
  return store;
}

export type WidgetStateSetter<T> = (next: T | ((prev: T) => T)) => WidgetStateVerdict;

type Accept<T> = (stored: unknown) => T | undefined;

/** A small value this widget keeps across reloads, for this widget on this board and this person. */
export interface WidgetStateDoor {
  (
    key: string,
    fallback: string,
    accept?: Accept<string>,
  ): [Accessor<string>, WidgetStateSetter<string>];
  (
    key: string,
    fallback: number,
    accept?: Accept<number>,
  ): [Accessor<number>, WidgetStateSetter<number>];
  (
    key: string,
    fallback: boolean,
    accept?: Accept<boolean>,
  ): [Accessor<boolean>, WidgetStateSetter<boolean>];
  (
    key: string,
    fallback: readonly string[],
    accept?: Accept<readonly string[]>,
  ): [Accessor<readonly string[]>, WidgetStateSetter<readonly string[]>];
  <T>(key: string, fallback: NoInfer<T>, accept: Accept<T>): [Accessor<T>, WidgetStateSetter<T>];
}

const isStringList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function guardOf(fallback: unknown): Accept<unknown> {
  if (isStringList(fallback)) return (s) => (isStringList(s) ? s : undefined);
  const type = typeof fallback;
  if (type === "string" || type === "number" || type === "boolean")
    return (s) => (typeof s === type ? s : undefined);
  throw new TypeError(
    "widget.state needs an accept guard for a fallback that is not a string, number, boolean or list of strings",
  );
}

function readsBack(accept: Accept<unknown>, value: unknown): boolean {
  if (value === undefined) return true;
  const json = toJson(value);
  return typeof json === "string" && accept(JSON.parse(json)) !== undefined;
}

export function widgetStateDoor(ctx: HostWidgetContext): WidgetStateDoor {
  const open = (
    key: string,
    fallback: unknown,
    given?: Accept<unknown>,
  ): [Accessor<unknown>, WidgetStateSetter<unknown>] => {
    const accept = given ?? guardOf(fallback);
    const store = storeFor(ctx);
    const current = () => accept(store.read(key)) ?? fallback;
    const value = createMemo(current);
    const set: WidgetStateSetter<unknown> = (next) => {
      const resolved =
        typeof next === "function" ? (next as (prev: unknown) => unknown)(untrack(current)) : next;
      if (!readsBack(accept, resolved)) return Object.freeze({ kind: "value" });
      return store.write(key, resolved);
    };
    return [value, set];
  };
  return open as WidgetStateDoor;
}
