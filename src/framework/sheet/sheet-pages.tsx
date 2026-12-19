import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHead,
  Button,
  Icon,
} from "@glasshome/ui/solid";
import { createSignal, For, Show } from "solid-js";
import { type JSX } from "@solidjs/web";
import { sdkI18n } from "../i18n/sdk-text";
import type { SheetEntry, SheetAction, SheetPage } from "./page-stack";
import { vouched, withinPress } from "./press-turn";

const CHECK = "mdi:check";

const variantOf = (action: SheetAction, primary: boolean) => {
  if (!primary) return "outline";
  return action.tone === "danger" ? "destructive" : "default";
};

/** What an action needs from the sheet: the stack as last written, and a way to take its page off. */
export interface PageRunner {
  ctx: object;
  current: () => readonly SheetEntry[];
  pop: (entry: SheetEntry) => void;
}

/** A page's actions, primary last: each stays busy until its `run` settles, and a rejection keeps the page and says so. */
export function SheetActions(props: {
  entry: SheetEntry;
  actions: readonly SheetAction[];
  runner: PageRunner;
}): JSX.Element {
  const { text } = sdkI18n();
  const [running, setRunning] = createSignal<ReadonlySet<SheetAction>>(new Set());
  const [failed, setFailed] = createSignal(false);
  const press = async (action: SheetAction, event: Event) => {
    const runner = props.runner;
    const entry = props.entry;
    setFailed(false);
    setRunning((now) => new Set([...now, action]));
    let opened = false;
    try {
      const run = action.run;
      const call = () => (typeof run === "function" ? run() : run.run());
      const result = vouched(runner.ctx, event) ? withinPress(runner.ctx, call) : call();
      opened = runner.current().at(-1) !== entry;
      await result;
    } catch {
      setFailed(true);
      return;
    } finally {
      setRunning((now) => new Set([...now].filter((a) => a !== action)));
    }
    if (!opened) runner.pop(entry);
  };
  const commandOf = (action: SheetAction) =>
    typeof action.run === "function" ? undefined : action.run;
  return (
    <>
      <Show when={failed()}>
        <p
          role="alert"
          class="text-destructive order-last self-center text-sm sm:order-first sm:mr-auto"
        >
          {text("sdk.sheet.failed")}
        </p>
      </Show>
      <For each={props.actions}>
        {(action, i) => (
          <Button
            variant={variantOf(action, i() === props.actions.length - 1)}
            busy={running().has(action) || (commandOf(action)?.busy() ?? false)}
            onClick={(event) => void press(action, event)}
          >
            <Show when={commandOf(action)?.done()}>
              <Icon icon={CHECK} />
            </Show>
            {action.label}
          </Button>
        )}
      </For>
    </>
  );
}

/** A page with no view: an alert dialog over the sheet, with ConfirmDialog's head and footer. */
export function SheetConfirm(props: {
  entry: SheetEntry;
  page: SheetPage;
  avatar: JSX.Element;
  runner: PageRunner;
}): JSX.Element {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) props.runner.pop(props.entry);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHead avatar={props.avatar} title={props.page.title} line={props.page.line} />
        <AlertDialogFooter>
          <SheetActions
            entry={props.entry}
            actions={props.page.actions ?? []}
            runner={props.runner}
          />
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
