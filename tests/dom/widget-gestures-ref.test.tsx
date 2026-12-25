import { HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { createSignal, flush, Show } from "solid-js";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Widget } from "../../src/framework/core/Widget";
import { useWidgetGestures } from "../../src/framework/gestures/use-widget-gestures";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Cell } from "./harness/cell";
import { commandHost } from "./harness/command-host";
import { mouseOn, touchOn } from "./harness/press";

describe("useWidgetGestures", () => {
  it("returns one ref that arms its root and stops with its owner", async () => {
    useFakeTime();
    const tap = vi.fn();
    const hold = vi.fn();
    const { unmount } = render(() => {
      const g = useWidgetGestures(() => ({ tap, hold }));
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
      const g = useWidgetGestures(() => ({ hold }));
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

  it("moves its slide one step per arrow key, committing the first and then where a run rests", async () => {
    useFakeTime();
    const moved = vi.fn();
    const committed = vi.fn();
    render(() => {
      const [value, setValue] = createSignal(20);
      const g = useWidgetGestures(() => ({
        slide: {
          value: value(),
          onChange: (to) => {
            moved(to);
            setValue(to);
          },
          onCommit: committed,
          range: { min: 0, max: 60, step: 5 },
        },
      }));
      return (
        <Cell>
          <div ref={g} data-testid="root" style={{ width: "100px", height: "20px" }} />
        </Cell>
      );
    });
    const root = screen.getByTestId("root");
    // The line's own arrows: a field inside it keeps the ones typed there.
    expect(root.dataset.claim).toBe("self:ArrowLeft self:ArrowRight self:ArrowUp self:ArrowDown");
    root.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowUp}{ArrowLeft}{ArrowDown}{ArrowDown}");
    expect(moved.mock.calls.map(([to]) => to)).toEqual([25, 30, 25, 20, 15]);
    expect(committed.mock.calls).toEqual([[25]]);
    await vi.advanceTimersByTimeAsync(400);
    expect(committed.mock.calls).toEqual([[25], [15]]);
  });

  it("without a hold of its own opens the widget's sheet", async () => {
    useFakeTime();
    const host = commandHost();
    function Line() {
      const g = useWidgetGestures(() => ({ slide: { value: 20, onChange: () => {} } }));
      return <div ref={g} role="slider" data-testid="root" style={{ height: "20px" }} />;
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Cell>
          <Widget sheet={() => <p>Everything else</p>}>
            <Line />
          </Widget>
        </Cell>
      </WidgetCtx>
    ));
    const root = screen.getByTestId("root");
    await touchOn("touchStart", root, [{ x: 0.5, y: 0.5 }]);
    await vi.advanceTimersByTimeAsync(HOLD_MS + 1);
    await touchOn("touchEnd", root, []);
    expect(screen.getByText("Everything else")).toBeTruthy();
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

describe("arrow keys on a slide of the widget's own", () => {
  /** A focused line from 0 to 100 in steps of 5, which shows a new value at once, or only once the home reports it. */
  function mountLine(shows: "at once" | "once reported" = "at once") {
    useFakeTime();
    const committed = vi.fn();
    const [value, setValue] = createSignal(20);
    const [there, setThere] = createSignal(true);
    function Line() {
      const g = useWidgetGestures(() => ({
        slide: {
          value: value(),
          onChange: (to) => {
            if (shows === "at once") setValue(to);
          },
          onCommit: committed,
          range: { min: 0, max: 100, step: 5 },
        },
      }));
      return <div ref={g} data-testid="line" style={{ width: "200px", height: "20px" }} />;
    }
    render(() => (
      <Cell>
        <Show when={there()}>
          <Line />
        </Show>
      </Cell>
    ));
    const line = screen.getByTestId("line");
    line.focus();
    const sent = () => committed.mock.calls.map(([to]) => to);
    const leave = () => {
      setThere(false);
      flush();
    };
    return { line, sent, leave };
  }

  it("send where a run of them stopped when the line leaves first", async () => {
    const { sent, leave } = mountLine();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(sent()).toEqual([25]);
    leave();
    expect(sent()).toEqual([25, 35]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sent()).toEqual([25, 35]);
  });

  it("step from where a drag ended, and send before it what still waited", async () => {
    const { line, sent } = mountLine();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await mouseOn("move", line, { x: 0.3, y: 0.5 });
    await mouseOn("down", line, { x: 0.3, y: 0.5 });
    await mouseOn("move", line, { x: 0.5, y: 0.5 });
    await mouseOn("up", line, { x: 0.5, y: 0.5 });
    expect(sent()).toEqual([25, 30, 50]);
    await userEvent.keyboard("{ArrowRight}");
    expect(sent()).toEqual([25, 30, 50, 55]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sent()).toEqual([25, 30, 50, 55]);
  });

  it("send a step taken back while the line still shows the old value", async () => {
    const { sent } = mountLine("once reported");
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    expect(sent()).toEqual([25]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sent()).toEqual([25, 20]);
  });
});

describe("an element's own tabindex", () => {
  it("stays while the gestures have nothing to answer", () => {
    const [tap, setTap] = createSignal<() => void>();
    function Item() {
      const g = useWidgetGestures(() => ({ tap: tap() }));
      return <div ref={g} tabindex="-1" data-testid="item" />;
    }
    render(() => <Item />);
    const item = screen.getByTestId("item");
    expect(item.getAttribute("tabindex")).toBe("-1");
    setTap(() => () => {});
    flush();
    expect(item.getAttribute("tabindex")).toBe("0");
    setTap(undefined);
    flush();
    expect(item.hasAttribute("tabindex")).toBe(false);
  });
});
