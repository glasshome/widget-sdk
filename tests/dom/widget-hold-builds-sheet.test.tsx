import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { HOLD_GRACE_MS, HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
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

  it("a hold let go before it fires leaves no sheet built", async () => {
    useFakeTime();
    mountLamp();
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_GRACE_MS + 1);
    await mouseOn("up", shell());
    expect(document.querySelector("[data-sheet]")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
