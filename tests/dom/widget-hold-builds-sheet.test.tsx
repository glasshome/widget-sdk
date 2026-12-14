import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { HOLD_GRACE_MS, HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { warmSheets } from "../../src/framework/dialogs/warm-dialogs";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Cell } from "./harness/cell";
import { mouseOn } from "./harness/press";

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

function mountLamp() {
  render(() => (
    <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
      <Cell>
        <Widget sheet={() => <p data-sheet="">Brightness</p>}>Lamp</Widget>
      </Cell>
    </WidgetCtx>
  ));
}

describe("a hold that opens the sheet", () => {
  it("builds the sheet while it fills, and the open shows those nodes", async () => {
    useFakeTime();
    mountLamp();
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_GRACE_MS + 1);
    const built = document.querySelector("[data-sheet]");
    expect(built).not.toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", shell());
    expect(screen.getByRole("dialog").contains(built)).toBe(true);
  });

  it("shows the fill before it builds the sheet", async () => {
    useFakeTime();
    mountLamp();
    let sheetAtFill: boolean | undefined;
    const watch = new MutationObserver(() => {
      if (
        sheetAtFill === undefined &&
        document.querySelector(".glasshome-widget-hold-flood[data-hold]")
      )
        sheetAtFill = document.querySelector("[data-sheet]") !== null;
    });
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ["data-hold"],
    });
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_GRACE_MS + 1);
    watch.disconnect();
    expect(sheetAtFill).toBe(false);
    expect(document.querySelector("[data-sheet]")).not.toBeNull();
  });

  it("a hold let go before it fires leaves no sheet built", async () => {
    useFakeTime();
    mountLamp();
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_GRACE_MS + 1);
    await mouseOn("up", shell());
    expect(document.querySelector("[data-sheet]")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a hold let go before it fires leaves the warm sheets as they were", async () => {
    useFakeTime();
    const ctx = { ...STANDALONE_HOST, updateConfig: () => {} };
    render(() => (
      <WidgetCtx value={ctx}>
        <Cell>
          <Widget sheet={() => <p data-sheet="">Brightness</p>}>Lamp</Widget>
        </Cell>
      </WidgetCtx>
    ));
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_GRACE_MS + 1);
    expect(document.querySelector("[data-sheet]")).not.toBeNull();
    await mouseOn("up", shell());
    expect(warmSheets.has(ctx)).toBe(false);
  });
});
