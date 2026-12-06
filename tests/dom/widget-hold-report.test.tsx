import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { HOLD_MS } from "@glasshome/ui";
import { render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Cell } from "./harness/cell";
import { mouseOn } from "./harness/press";
import { Widget } from "../../src/framework/core/Widget";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { PanelRow } from "../../src/framework/panel/panel";
import { useFakeTime } from "@glasshome/ui/testing";

function hostCtx() {
  const reports: boolean[] = [];
  let held = 0;
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    onHoldable: (holds) => reports.push(holds),
    onHeld: () => held++,
  };
  return { ctx, reports, held: () => held };
}

function HoldTile() {
  return (
    <Cell>
      <Widget hold={() => {}}>
        <Widget>Lamp</Widget>
      </Widget>
    </Cell>
  );
}

function TapTile() {
  return <Widget tap={() => {}}>Clock</Widget>;
}

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

describe("the host hears about holds", () => {
  it("a widget with a hold reports it can be held, and false once it unmounts", () => {
    const host = hostCtx();
    const { unmount } = render(() => (
      <WidgetCtx value={host.ctx}>
        <HoldTile />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1)).toBe(true);
    unmount();
    expect(host.reports.at(-1)).toBe(false);
  });

  it("a <Widget> nested inside a holding widget does not overwrite its report", () => {
    const host = hostCtx();
    render(() => (
      <WidgetCtx value={host.ctx}>
        <HoldTile />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1)).toBe(true);
  });

  // test-change-ok: R-50 a hold with no sheet opens the settings, so every widget can be held
  it("a widget that only taps reports it can be held, since a hold opens its settings", () => {
    const host = hostCtx();
    render(() => (
      <WidgetCtx value={host.ctx}>
        <TapTile />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1)).toBe(true);
  });

  it("an empty widget reports it cannot be held, though holding opens its settings", () => {
    const host = hostCtx();
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Widget emptyState={{ title: "No light entity", message: "Hold to configure" }} />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1)).toBe(false);
  });

  it("a fired hold is announced, a short press is not", async () => {
    useFakeTime();
    const host = hostCtx();
    render(() => (
      <WidgetCtx value={host.ctx}>
        <HoldTile />
      </WidgetCtx>
    ));
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(100);
    await mouseOn("up", shell());
    expect(host.held()).toBe(0);

    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    expect(host.held()).toBe(1);
    await mouseOn("up", shell());
  });

  it("the context-menu key is a hold too", async () => {
    const host = hostCtx();
    render(() => (
      <WidgetCtx value={host.ctx}>
        <HoldTile />
      </WidgetCtx>
    ));
    shell().focus();
    await userEvent.keyboard("{ContextMenu}");
    expect(host.held()).toBe(1);
  });

  it("a held panel row is announced", async () => {
    useFakeTime();
    const host = hostCtx();
    let opened = 0;
    const view = render(() => (
      <WidgetCtx value={host.ctx}>
        <PanelRow icon="lucide:lamp" name="Hallway" on={false} onHold={() => opened++} />
      </WidgetCtx>
    ));
    await mouseOn("down", view.getByText("Hallway"));
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    expect({ opened, held: host.held() }).toEqual({ opened: 1, held: 1 });
    await mouseOn("up", view.getByText("Hallway"));
  });
});
