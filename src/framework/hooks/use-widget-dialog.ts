/**
 * Widget Dialog Hook
 *
 * Open/closed and active-tab state of a widget's dialog, which `<Widget>` draws
 * from its `sheet` prop. The state is one per host context, so a widget that
 * calls this hook and the `<Widget>` it renders share it. Registers an
 * imperative opener on the host context so the host can open the dialog on a
 * chosen tab (e.g. dashboard edit mode opening "edit" directly).
 */

import { createSignal, onCleanup, useContext } from "solid-js";
import { warmSheets } from "../dialogs/warm-dialogs";
import { WidgetCtx } from "./use-widget-context";
import { hostContextOf } from "./widget-registry";

/** Each widget's dialog opener, keyed by its host context, so `Widget` can open settings from an empty tile. */
export const dialogOpeners = new WeakMap<object, (tab?: string) => void>();

export interface WidgetDialogReturn {
  /** Current dialog open state accessor */
  showDialog: () => boolean;
  /** Set dialog state directly */
  setShowDialog: (open: boolean) => void;
  /** Open the dialog, optionally landing on a specific tab */
  openDialog: (tab?: string) => void;
  /** Close the dialog */
  closeDialog: () => void;
  /** Current active tab accessor */
  activeTab: () => string;
  /** Set active tab */
  setActiveTab: (tab: string) => void;
}

function createDialogState(ctx: object | null, defaultTab: string): WidgetDialogReturn {
  const [showDialog, setOpen] = createSignal(false);
  const [activeTab, setActiveTab] = createSignal(defaultTab);

  // Reads lag writes until flush, so an open right after a close compares against the last write.
  let opened = false;
  const setShowDialog = (open: boolean) => {
    if (open && ctx && !opened) warmSheets.touch(ctx);
    opened = open;
    setOpen(open);
  };

  const openDialog = (tab?: string) => {
    setActiveTab(tab ?? defaultTab);
    setShowDialog(true);
  };

  return {
    showDialog,
    setShowDialog,
    openDialog,
    closeDialog: () => setShowDialog(false),
    activeTab,
    setActiveTab,
  };
}

const states = new WeakMap<object, WidgetDialogReturn>();

/**
 * Hook for managing widget dialog state
 *
 * @param defaultTab - Tab the dialog lands on when no explicit tab is
 *   requested (default: "controls")
 * @returns Dialog state and control functions
 */
export function useWidgetDialog(defaultTab = "controls"): WidgetDialogReturn {
  const ctx = useContext(WidgetCtx);
  const key = ctx ? hostContextOf(ctx) : null;
  let state = key ? states.get(key) : undefined;
  if (!state) {
    state = createDialogState(key, defaultTab);
    if (key) states.set(key, state);
  }
  const { openDialog } = state;

  // Host RPC: let the host (dashboard) open this dialog imperatively.
  ctx?.registerDialogOpener?.(openDialog);
  if (key) dialogOpeners.set(key, openDialog);
  onCleanup(() => {
    ctx?.registerDialogOpener?.(null);
    if (key && dialogOpeners.get(key) === openDialog) dialogOpeners.delete(key);
    if (key) warmSheets.drop(key);
  });

  return state;
}
