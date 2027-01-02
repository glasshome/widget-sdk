import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { useFakeTime } from "@glasshome/ui/testing";
import { Widget } from "../../src/framework/core/Widget";
import { warmSheets } from "../../src/framework/dialogs/warm-dialogs";
import {
  type HostWidgetContext,
  useWidget,
  type WidgetHandle,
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

type OpenerCtx = ReturnType<typeof newCtx>;

function mount(ctx: OpenerCtx) {
  let dialog: WidgetHandle | undefined;
  const view = render(() => (
    <WidgetCtx value={ctx}>
      {(() => {
        dialog = useWidget();
        return (
          <Widget sheet={() => <p>sheet</p>} tap={() => dialog?.openSheet()}>
            Tile
          </Widget>
        );
      })()}
    </WidgetCtx>
  ));
  if (!dialog) throw new Error("hook did not run");
  return { dialog, open: () => ctx.opener?.("controls"), unmount: view.unmount };
}

// test-change-ok: R-60 lets openSheet open only from a press, so these cases open through the host's opener
// test-change-ok: R-55 folds useWidgetDialog into useWidget; two cases that needed a hook with no shell or a raw setShowDialog leave
describe("openSheet and the warm set", () => {
  it("openSheet touches the widget's context", async () => {
    const ctx = newCtx();
    mount(ctx);
    expect(warmSheets.has(ctx)).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Tile" }));
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("the host's opener touches it", () => {
    const ctx = newCtx();
    mount(ctx);
    ctx.opener?.("edit");
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("closing does not drop it", () => {
    const ctx = newCtx();
    const { dialog, open } = mount(ctx);
    open();
    dialog.closeSheet();
    expect(warmSheets.has(ctx)).toBe(true);
  });

  it("opening again while open does not move it to most recent", () => {
    const [a, b, c, d] = [newCtx(), newCtx(), newCtx(), newCtx()];
    const first = mount(a);
    const second = mount(b);
    first.open();
    second.open();
    first.open();
    mount(c).open();
    mount(d).open();
    expect([a, b, c, d].map((ctx) => warmSheets.has(ctx))).toEqual([false, true, true, true]);
  });

  it("reopening after a close counts again", () => {
    const [a, b, c, d] = [newCtx(), newCtx(), newCtx(), newCtx()];
    const first = mount(a);
    first.open();
    mount(b).open();
    first.dialog.closeSheet();
    first.open();
    mount(c).open();
    mount(d).open();
    expect([a, b, c, d].map((ctx) => warmSheets.has(ctx))).toEqual([true, false, true, true]);
  });

  it("unmounting the widget drops its context", () => {
    const ctx = newCtx();
    const { open, unmount } = mount(ctx);
    open();
    unmount();
    expect(warmSheets.has(ctx)).toBe(false);
  });
});

function SheetBody(props: { name: string }) {
  return <p data-sheet={props.name}>shown</p>;
}

function mountSheet(name: string) {
  const ctx = newCtx();
  let dialog: WidgetHandle | undefined;
  const view = render(() => (
    <WidgetCtx value={ctx}>
      {(() => {
        dialog = useWidget();
        return (
          <Widget sheet={() => <SheetBody name={name} />}>
            <Widget.Head name={name} />
          </Widget>
        );
      })()}
    </WidgetCtx>
  ));
  if (!dialog) throw new Error("hook did not run");
  return { ctx, dialog, open: () => ctx.opener?.("controls"), unmount: view.unmount };
}

const bodyTurn = async () => {
  await Promise.resolve();
  flush();
};

const sheetOf = (name: string) => document.querySelector<HTMLElement>(`[data-sheet="${name}"]`);

const layerOf = (name: string) =>
  sheetOf(name)?.closest('[data-slot="dialog-content"]')?.parentElement ?? null;

const NO_EDIT = "No edit options available";

describe("a warm sheet", () => {
  it("keeps its layer across a close", async () => {
    const a = mountSheet("a");
    a.open();
    flush();
    await bodyTurn();
    const layer = layerOf("a");
    expect(layer).not.toBeNull();
    a.dialog.closeSheet();
    flush();
    await expect.poll(() => layer?.hasAttribute("data-dormant")).toBe(true);
    expect(layer?.isConnected).toBe(true);
    a.open();
    flush();
    await bodyTurn();
    expect(layerOf("a")).toBe(layer);
    await expect.poll(() => layer?.hasAttribute("data-dormant")).toBe(false);
  });

  it("a fourth widget's open evicts the least recent, and that layer unmounts", async () => {
    const widgets = ["a", "b", "c", "d"].map(mountSheet);
    const kept: (Element | null)[] = [];
    for (const [index, widget] of widgets.slice(0, 3).entries()) {
      widget.open();
      flush();
      await bodyTurn();
      kept[index] = layerOf(["a", "b", "c"][index] ?? "");
      widget.dialog.closeSheet();
      flush();
      await expect.poll(() => kept[index]?.hasAttribute("data-dormant")).toBe(true);
    }
    expect(kept.map((node) => node?.isConnected)).toEqual([true, true, true]);
    widgets[3]?.open();
    flush();
    await expect.poll(() => kept.map((node) => node?.isConnected)).toEqual([false, true, true]);
  });

  it("edit-mode settings never keep", async () => {
    const a = mountSheet("a");
    a.ctx.opener?.("edit");
    flush();
    expect(screen.queryByText(NO_EDIT)).not.toBeNull();
    a.dialog.closeSheet();
    flush();
    expect(warmSheets.has(a.ctx)).toBe(true);
    await expect.poll(() => screen.queryByText(NO_EDIT)).toBeNull();
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull();
  });

  it("a widget unmounted while its sheet is dormant takes the layer with it", async () => {
    const a = mountSheet("a");
    a.open();
    flush();
    await bodyTurn();
    const layer = layerOf("a");
    a.dialog.closeSheet();
    flush();
    await expect.poll(() => layer?.hasAttribute("data-dormant")).toBe(true);
    expect(layer?.isConnected).toBe(true);
    a.unmount();
    expect(layer?.isConnected).toBe(false);
    expect(warmSheets.has(a.ctx)).toBe(false);
  });

  it("keeps its content through the exit and drops it once the panel is gone", async () => {
    useFakeTime({ toFake: ["setTimeout", "clearTimeout"] });
    const a = mountSheet("a");
    a.open();
    flush();
    await bodyTurn();
    expect(sheetOf("a")).not.toBeNull();
    a.dialog.closeSheet();
    flush();
    await vi.advanceTimersByTimeAsync(499);
    expect(sheetOf("a")).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    flush();
    expect(sheetOf("a")).toBeNull();
    a.open();
    flush();
    await bodyTurn();
    expect(sheetOf("a")).not.toBeNull();
  });
});
