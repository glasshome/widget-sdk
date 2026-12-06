import { HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { useWidgetGestures } from "../../src/framework/gestures/use-widget-gestures";
import { Cell } from "./harness/cell";
import { touchOn } from "./harness/press";

describe("useWidgetGestures", () => {
  it("returns one ref that arms its root and stops with its owner", async () => {
    useFakeTime();
    const tap = vi.fn();
    const hold = vi.fn();
    const { unmount } = render(() => {
      const g = useWidgetGestures(() => ({ tap, hold: { action: hold } }));
      expectTypeOf(g).toEqualTypeOf<(el: HTMLElement) => void>();
      return (
        <Cell>
          <div ref={g} data-testid="root" style={{ width: "100px", height: "100px" }} />
        </Cell>
      );
    });
    const root = screen.getByTestId("root");
    expect(root.getAttribute("tabindex")).toBe("0");
    expect(root.dataset.claim).toBe("self:Enter self:Space self:ContextMenu press:contextmenu");
    expect(root.style.touchAction).toBe("manipulation");

    root.focus();
    await userEvent.keyboard("{Enter}");
    expect(tap).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{ContextMenu}");
    expect(hold).toHaveBeenCalledTimes(1);

    await touchOn("touchStart", root, [{ x: 0.5, y: 0.5 }]);
    unmount();
    await vi.advanceTimersByTimeAsync(HOLD_MS + 1_000);
    expect(hold).toHaveBeenCalledTimes(1);
    await touchOn("touchEnd", root, []);
  });

  it("arms a touch hold on its root while its owner lives", async () => {
    useFakeTime();
    const hold = vi.fn();
    render(() => {
      const g = useWidgetGestures(() => ({ hold: { action: hold } }));
      return (
        <Cell>
          <div ref={g} data-testid="root" style={{ width: "100px", height: "100px" }} />
        </Cell>
      );
    });
    const root = screen.getByTestId("root");
    await touchOn("touchStart", root, [{ x: 0.5, y: 0.5 }]);
    await vi.advanceTimersByTimeAsync(HOLD_MS + 1);
    expect(hold).toHaveBeenCalledTimes(1);
    await touchOn("touchEnd", root, []);
  });

  it("runs no handler after its owner is gone", () => {
    const tap = vi.fn();
    const { unmount } = render(() => {
      const g = useWidgetGestures(() => ({ tap }));
      return <div ref={g} data-testid="root" />;
    });
    const root = screen.getByTestId("root");
    root.focus();
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(tap).toHaveBeenCalledTimes(1);
    unmount();
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(tap).toHaveBeenCalledTimes(1);
  });

  it("a ref bound to a second element lets the first go", () => {
    const tap = vi.fn();
    let ref: ((el: HTMLElement) => void) | undefined;
    render(() => {
      ref = useWidgetGestures(() => ({ tap }));
      return null;
    });
    const first = document.createElement("div");
    const second = document.createElement("div");
    ref?.(first);
    ref?.(second);
    const enter = () => new KeyboardEvent("keydown", { key: "Enter", bubbles: true });
    first.dispatchEvent(enter());
    expect(tap).not.toHaveBeenCalled();
    second.dispatchEvent(enter());
    expect(tap).toHaveBeenCalledTimes(1);
  });
});
