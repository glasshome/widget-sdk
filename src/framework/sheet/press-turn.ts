import { hostContextOf } from "../hooks/widget-registry";

interface PressTurn {
  event?: Event;
  depth: number;
}

const turns = new WeakMap<object, PressTurn>();

function turnOf(ctx: object): PressTurn {
  const key = hostContextOf(ctx);
  let turn = turns.get(key);
  if (!turn) {
    turn = { depth: 0 };
    turns.set(key, turn);
  }
  return turn;
}

const PRESS_EVENTS = ["pointerup", "click", "keydown"] as const;
const PRESS_KEYS = new Set(["Enter", " ", "ContextMenu", "F10"]);

/** Counts a press anywhere inside `el` as the widget's own for as long as its event dispatches. */
export function watchPresses(ctx: object, el: EventTarget): () => void {
  const turn = turnOf(ctx);
  const mark = (event: Event) => {
    if (!event.isTrusted) return;
    if (event.type === "keydown" && !PRESS_KEYS.has((event as KeyboardEvent).key)) return;
    turn.event = event;
  };
  for (const type of PRESS_EVENTS) el.addEventListener(type, mark, true);
  return () => {
    for (const type of PRESS_EVENTS) el.removeEventListener(type, mark, true);
  };
}

/** Runs `fn` as part of a press the SDK itself handles: a hold, or an action's `run`. */
export function withinPress<T>(ctx: object, fn: () => T): T {
  const turn = turnOf(ctx);
  turn.depth++;
  try {
    return fn();
  } finally {
    turn.depth--;
  }
}

/** A realm's own word on presses, by host context: a context the realm never made never presses. */
export interface PressAuthority {
  pressing(host: object): boolean;
  held(host: object): boolean;
}

let authority: PressAuthority | undefined;

/** A realm installs its authority once, before any widget runs; a later call changes nothing. */
export function installPressAuthority(next: PressAuthority): void {
  authority ??= next;
}

/** True while a press inside the widget is being handled; in a realm, its authority decides. */
export function pressing(ctx: object): boolean {
  const turn = turnOf(ctx);
  if (authority) {
    const host = hostContextOf(ctx);
    return authority.pressing(host) || (authority.held(host) && turn.depth > 0);
  }
  return turn.depth > 0 || (turn.event !== undefined && turn.event.eventPhase !== 0);
}

/** True when `event` is a person's press: the realm's word in a realm, the browser's outside one. */
export function vouched(ctx: object, event: Event): boolean {
  return authority ? authority.pressing(hostContextOf(ctx)) : event.isTrusted;
}
