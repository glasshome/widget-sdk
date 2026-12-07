import { type Accessor, createSignal } from "solid-js";
import { warmSheets } from "../dialogs/warm-dialogs";
import { createPageStack, type SheetEntry, type SheetPage } from "../sheet/page-stack";
import { pressing } from "../sheet/press-turn";
import { hostContextOf } from "./widget-registry";

export interface SheetState {
  open: Accessor<boolean>;
  entries: Accessor<readonly SheetEntry[]>;
  /** The stack as last written, for a decision taken before the next flush. */
  current: () => readonly SheetEntry[];
  tab: Accessor<string>;
  setTab: (tab: string) => void;
  setOpen: (open: boolean) => void;
  /** Opens a tab of the dialog: the host's opener and the hold land here. */
  openTab: (tab?: string) => void;
  openSheet: (page?: SheetPage) => void;
  closeSheet: () => void;
  /** Stacks an entry over the open sheet: a page, or the widget's own view narrowed to one entity. */
  push: (entry: SheetEntry) => void;
  /** Takes an entry off the stack; the sheet closes when it was the last. */
  pop: (entry: SheetEntry) => void;
  /** An `openSheet` ran outside a press and opened nothing. */
  refused: Accessor<boolean>;
  /** `<Widget>` tells the state whether it has a `sheet` view to open. */
  hasSheet: boolean;
}

/** Each widget's dialog opener, keyed by its host context, so a hold can open settings or the sheet. */
export const dialogOpeners = new WeakMap<object, (tab?: string) => void>();

const DEFAULT_TAB = "controls";

function createSheetState(key: object): SheetState {
  const [open, setOpenSignal] = createSignal(false);
  const [tab, setTabSignal] = createSignal(DEFAULT_TAB);
  const [refused, setRefused] = createSignal(false);
  const stack = createPageStack();

  // Reads lag writes until flush, so an open right after a close compares against the last write.
  let opened = false;
  let shownTab = DEFAULT_TAB;
  const setTab = (next: string) => {
    shownTab = next;
    setTabSignal(next);
  };
  const setOpen = (next: boolean) => {
    if (next && !opened) warmSheets.touch(key);
    opened = next;
    setOpenSignal(next);
  };
  const show = (entry: SheetEntry) => {
    if (opened && shownTab === DEFAULT_TAB) stack.push(entry);
    else stack.root(entry);
    setTab(DEFAULT_TAB);
    setOpen(true);
  };

  const state: SheetState = {
    open,
    entries: stack.entries,
    current: stack.current,
    tab,
    setTab,
    setOpen,
    hasSheet: false,
    refused,
    openTab: (next) => {
      stack.root({ own: true });
      setTab(next ?? DEFAULT_TAB);
      setOpen(true);
    },
    openSheet: (next) => {
      if (!pressing(key)) {
        setRefused(true);
        return;
      }
      if (next) return show({ page: next });
      if (!state.hasSheet) return;
      stack.root({ own: true });
      setTab(DEFAULT_TAB);
      setOpen(true);
    },
    closeSheet: () => setOpen(false),
    push: (entry) => {
      if (opened) stack.push(entry);
    },
    pop: (entry) => {
      if (!stack.pop(entry)) setOpen(false);
    },
  };
  return state;
}

const states = new WeakMap<object, SheetState>();

/** The sheet state one widget's shell and handle share, keyed by its host context. */
export function sheetState(ctx: object): SheetState {
  const key = hostContextOf(ctx);
  let state = states.get(key);
  if (!state) {
    state = createSheetState(key);
    states.set(key, state);
  }
  return state;
}
