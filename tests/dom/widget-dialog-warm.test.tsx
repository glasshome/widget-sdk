import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { useFakeTime } from "@glasshome/ui/testing";
import { Widget } from "../../src/framework/core/Widget";
import { warmSheets } from "../../src/framework/dialogs/warm-dialogs";
import {
  type HostWidgetContext,
  useWidgetDialog,
  type WidgetDialogReturn,
  WidgetCtx,
} from "../../src/framework/hooks";

const newCtx = (): HostWidgetContext & { opener?: (tab?: string) => void } => {
  const ctx: HostWidgetContext & { opener?: (tab?: string) => void } = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    registerDialogOpener: (open) => {
      ctx.opener = open ?? undefined;
    },
  };
  return ctx;
};

function mount(ctx: HostWidgetContext) {
  let dialog: WidgetDialogReturn | undefined;
  const view = render(() => (
    <WidgetCtx value={ctx}>
      {(() => {
        dialog = useWidgetDialog();
        return <Widget sheet={() => <p>sheet</p>}>Tile</Widget>;
      })()}
    </WidgetCtx>
  ));
  if (!dialog) throw new Error("hook did not run");
  return { dialog, unmount: view.unmount };
}

describe("useWidgetDialog and the warm set", () => {
  it("openDialog touches the widget's context", () => {
    const ctx = newCtx();
    const { dialog } = mount(ctx);
    expect(warmSheets.has(ctx)).toBe(false);
    dialog.openDialog();
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("the host's opener touches it", () => {
    const ctx = newCtx();
    mount(ctx);
    ctx.opener?.("edit");
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("onOpenChange(true) touches it", () => {
    const ctx = newCtx();
    const { dialog } = mount(ctx);
    dialog.setShowDialog(true);
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("closing does not drop it", () => {
    const ctx = newCtx();
    const { dialog } = mount(ctx);
    dialog.openDialog();
    dialog.closeDialog();
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("opening again while open does not move it to most recent", () => {
    const [a, b, c, d] = [newCtx(), newCtx(), newCtx(), newCtx()];
    const first = mount(a);
    const second = mount(b);
    first.dialog.openDialog();
    second.dialog.openDialog();
    first.dialog.openDialog();
    first.dialog.setShowDialog(true);
    mount(c).dialog.openDialog();
    mount(d).dialog.openDialog();
    expect([a, b, c, d].map((ctx) => warmSheets.has(ctx))).toEqual([false, true, true, true]);
  });

  it("reopening after a close counts again", () => {
    const [a, b, c, d] = [newCtx(), newCtx(), newCtx(), newCtx()];
    const first = mount(a);
    first.dialog.openDialog();
    mount(b).dialog.openDialog();
    first.dialog.closeDialog();
    first.dialog.openDialog();
    mount(c).dialog.openDialog();
    mount(d).dialog.openDialog();
    expect([a, b, c, d].map((ctx) => warmSheets.has(ctx))).toEqual([true, false, true, true]);
  });

  it("unmounting a widget that never rendered a WidgetDialog drops its context", () => {
    const ctx = newCtx();
    let dialog: WidgetDialogReturn | undefined;
    const view = render(() => (
      <WidgetCtx value={ctx}>
        {(() => {
          dialog = useWidgetDialog();
          return <p>no dialog</p>;
        })()}
      </WidgetCtx>
    ));
    dialog?.openDialog();
    expect(warmSheets.has(ctx)).toBe(true);
    view.unmount();
    expect(warmSheets.has(ctx)).toBe(false);
  });

  it("unmounting the widget drops its context", () => {
    const ctx = newCtx();
    const { dialog, unmount } = mount(ctx);
    dialog.openDialog();
    unmount();
    expect(warmSheets.has(ctx)).toBe(false);
  });
});

function SheetBody(props: { name: string }) {
  return <p data-sheet={props.name}>shown</p>;
}

function mountSheet(name: string) {
  const ctx = newCtx();
  let dialog: WidgetDialogReturn | undefined;
  const view = render(() => (
    <WidgetCtx value={ctx}>
      {(() => {
        dialog = useWidgetDialog();
        return (
          <Widget sheet={() => <SheetBody name={name} />}>
            <Widget.Head name={name} />
          </Widget>
        );
      })()}
    </WidgetCtx>
  ));
  if (!dialog) throw new Error("hook did not run");
  return { ctx, dialog, unmount: view.unmount };
}

const sheetOf = (name: string) => document.querySelector<HTMLElement>(`[data-sheet="${name}"]`);

const layerOf = (name: string) =>
  sheetOf(name)?.closest('[data-slot="dialog-content"]')?.parentElement ?? null;

const NO_EDIT = "No edit options available";

describe("a warm sheet", () => {
  it("keeps its layer across a close", async () => {
    const a = mountSheet("a");
    a.dialog.openDialog();
    flush();
    const layer = layerOf("a");
    expect(layer).not.toBeNull();
    a.dialog.closeDialog();
    flush();
    await waitFor(() => expect(layer?.hasAttribute("data-dormant")).toBe(true));
    expect(layer?.isConnected).toBe(true);
    a.dialog.openDialog();
    flush();
    expect(layerOf("a")).toBe(layer);
    await waitFor(() => expect(layer?.hasAttribute("data-dormant")).toBe(false));
  });

  it("a fourth widget's open evicts the least recent, and that layer unmounts", async () => {
    const widgets = ["a", "b", "c", "d"].map(mountSheet);
    const kept: (Element | null)[] = [];
    for (const [index, widget] of widgets.slice(0, 3).entries()) {
      widget.dialog.openDialog();
      flush();
      kept[index] = layerOf(["a", "b", "c"][index] ?? "");
      widget.dialog.closeDialog();
      flush();
      await waitFor(() => expect(kept[index]?.hasAttribute("data-dormant")).toBe(true));
    }
    expect(kept.map((node) => node?.isConnected)).toEqual([true, true, true]);
    widgets[3]?.dialog.openDialog();
    flush();
    await waitFor(() => expect(kept.map((node) => node?.isConnected)).toEqual([false, true, true]));
  });

  it("edit-mode settings never keep", async () => {
    const a = mountSheet("a");
    a.dialog.openDialog("edit");
    flush();
    expect(screen.queryByText(NO_EDIT)).not.toBeNull();
    a.dialog.closeDialog();
    flush();
    expect(warmSheets.has(a.ctx)).toBe(true);
    await waitFor(() => expect(screen.queryByText(NO_EDIT)).toBeNull());
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull();
  });

  it("a widget unmounted while its sheet is dormant takes the layer with it", async () => {
    const a = mountSheet("a");
    a.dialog.openDialog();
    flush();
    const layer = layerOf("a");
    a.dialog.closeDialog();
    flush();
    await waitFor(() => expect(layer?.hasAttribute("data-dormant")).toBe(true));
    expect(layer?.isConnected).toBe(true);
    a.unmount();
    expect(layer?.isConnected).toBe(false);
    expect(warmSheets.has(a.ctx)).toBe(false);
  });

  it("keeps its content through the exit and drops it once the panel is gone", async () => {
    useFakeTime({ toFake: ["setTimeout", "clearTimeout"] });
    const a = mountSheet("a");
    a.dialog.openDialog();
    flush();
    expect(sheetOf("a")).not.toBeNull();
    a.dialog.closeDialog();
    flush();
    await vi.advanceTimersByTimeAsync(499);
    expect(sheetOf("a")).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    flush();
    expect(sheetOf("a")).toBeNull();
    a.dialog.openDialog();
    flush();
    expect(sheetOf("a")).not.toBeNull();
  });
});
