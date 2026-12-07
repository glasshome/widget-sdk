import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { HOLD_MS } from "@glasshome/ui";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Cell } from "./harness/cell";
import { mouseOn } from "./harness/press";
import { Widget } from "../../src/framework/core/Widget";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { useFakeTime } from "@glasshome/ui/testing";

function EmptyWidget() {
  return <Widget emptyState={{ title: "No light entity" }} />;
}

// test-change-ok: R-55 the dialog state read goes with useWidgetDialog; the settings view is observed in the DOM
describe("an empty tile", () => {
  it("opens the widget's settings when held", async () => {
    useFakeTime();
    const ctx = { ...STANDALONE_HOST, updateConfig: () => {} };
    render(() => (
      <WidgetCtx value={ctx}>
        <Cell>
          <EmptyWidget />
        </Cell>
      </WidgetCtx>
    ));

    const shell = document.querySelector<HTMLElement>(".glasshome-widget");
    if (!shell) throw new Error("shell did not render");
    await mouseOn("down", shell);
    await vi.advanceTimersByTimeAsync(HOLD_MS);

    expect(screen.getByRole("dialog").textContent).toContain("No edit options available");
    await mouseOn("up", shell);
  });

  it("shows the SDK's hold cue and opens the settings on a tap", async () => {
    const ctx = { ...STANDALONE_HOST, updateConfig: () => {} };
    render(() => (
      <WidgetCtx value={ctx}>
        <Cell>
          <EmptyWidget />
        </Cell>
      </WidgetCtx>
    ));

    expect(screen.getByText("Hold to configure")).toBeTruthy();
    await userEvent.click(screen.getByText("No light entity"));

    expect(screen.getByRole("dialog").textContent).toContain("No edit options available");
  });

  it("opens the widget's settings from the context-menu key", async () => {
    const ctx = { ...STANDALONE_HOST, updateConfig: () => {} };
    render(() => (
      <WidgetCtx value={ctx}>
        <Cell>
          <EmptyWidget />
        </Cell>
      </WidgetCtx>
    ));

    const shell = document.querySelector<HTMLElement>(".glasshome-widget");
    if (!shell) throw new Error("shell did not render");
    expect(shell.tabIndex).toBe(0);
    shell.focus();
    await userEvent.keyboard("{ContextMenu}");

    expect(screen.getByRole("dialog").textContent).toContain("No edit options available");
  });
});
