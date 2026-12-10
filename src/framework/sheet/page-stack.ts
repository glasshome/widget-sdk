import { type Accessor, createSignal } from "solid-js";
import { type JSX } from "@solidjs/web";
import type { EntityCommand } from "../hooks/use-entity-command";

/** One button in a page's footer: the last of a page's actions is its primary. */
export interface SheetAction {
  label: string;
  /** A function, or a command with no value: the footer stays busy until it settles, and the page closes when it resolves. */
  run: (() => unknown) | EntityCommand<undefined>;
  /** `danger` for an action that deletes or discards: drawn red when it is the last action, the primary. */
  tone?: "danger";
}

/** One page of the widget's sheet. With no `view` it is a confirm: a title, a line and two or more actions. */
export interface SheetPage {
  title: string;
  line?: string;
  size?: "sm" | "md" | "full";
  actions?: readonly SheetAction[];
  view?: () => JSX.Element;
}

/** A page `openSheet` named, or the widget's own `sheet` view, narrowed to one entity when `focus` names it. */
export type SheetEntry = { page: SheetPage } | { own: true; focus?: string };
export type PageEntry = Extract<SheetEntry, { page: SheetPage }>;

export interface PageStack {
  entries: Accessor<readonly SheetEntry[]>;
  /** The entries as last written, for a decision taken before the next flush. */
  current: () => readonly SheetEntry[];
  root: (entry: SheetEntry) => void;
  push: (entry: SheetEntry) => void;
  /** Takes `entry` off the stack; false when it was the last one, which stays for the closing sheet to show. */
  pop: (entry: SheetEntry) => boolean;
}

export function createPageStack(): PageStack {
  const [entries, setEntries] = createSignal<readonly SheetEntry[]>([]);
  // Reads lag writes until flush, so each write starts from the last write.
  let written: readonly SheetEntry[] = [];
  const write = (next: readonly SheetEntry[]) => {
    written = next;
    setEntries(next);
  };
  return {
    entries,
    current: () => written,
    root: (entry) => write([entry]),
    push: (entry) => write([...written, entry]),
    pop: (entry) => {
      if (!written.includes(entry)) return true;
      if (written.length === 1) return false;
      write(written.filter((e) => e !== entry));
      return true;
    },
  };
}

export const isConfirm = (entry: SheetEntry | undefined): boolean =>
  !!entry && "page" in entry && entry.page.view === undefined;
