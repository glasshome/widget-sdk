import { type Accessor, createSignal } from "solid-js";
import { type JSX } from "@solidjs/web";
import { warmSheets } from "../dialogs/warm-dialogs";
import { hostContextOf } from "./widget-registry";

/** One page of the widget's sheet: a title, an optional line under it, its width and its content. */
export interface SheetPage {
  title: string;
  line?: string;
  size?: "sm" | "md" | "full";
  view?: () => JSX.Element;
}

export interface SheetState {
  open: Accessor<boolean>;
  page: Accessor<SheetPage | undefined>;
  tab: Accessor<string>;
  setTab: (tab: string) => void;
  setOpen: (open: boolean) => void;
  /** Opens a tab of the dialog: the host's opener and the hold land here. */
  openTab: (tab?: string) => void;
  openSheet: (page?: SheetPage) => void;
  closeSheet: () => void;
  /** `<Widget>` tells the state whether it has a `sheet` view to open. */
  hasSheet: boolean;
}

/** Each widget's dialog opener, keyed by its host context, so a hold can open settings or the sheet. */
export const dialogOpeners = new WeakMap<object, (tab?: string) => void>();

const DEFAULT_TAB = "controls";

function createSheetState(key: object): SheetState {
  const [open, setOpenSignal] = createSignal(false);
  const [page, setPage] = createSignal<SheetPage | undefined>();
  const [tab, setTab] = createSignal(DEFAULT_TAB);

  // Reads lag writes until flush, so an open right after a close compares against the last write.
  let opened = false;
  const setOpen = (next: boolean) => {
    if (next && !opened) warmSheets.touch(key);
    opened = next;
    setOpenSignal(next);
  };

  const state: SheetState = {
    open,
    page,
    tab,
    setTab,
    setOpen,
    hasSheet: false,
    openTab: (next) => {
      setPage(undefined);
      setTab(next ?? DEFAULT_TAB);
      setOpen(true);
    },
    openSheet: (next) => {
      if (!next && !state.hasSheet) return;
      setPage(next);
      setTab(DEFAULT_TAB);
      setOpen(true);
    },
    closeSheet: () => setOpen(false),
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
