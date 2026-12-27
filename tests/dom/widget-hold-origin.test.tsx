import { HOLD_GRACE_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { Cell } from "./harness/cell";
import { mouseOn } from "./harness/press";

describe("a hold's fill", () => {
  it("grows from where the press landed and reaches the farthest corner", async () => {
    useFakeTime({ toFake: ["setTimeout", "clearTimeout"] });
    function Tile() {
      return (
        <Widget hold={() => {}}>
          <span>Lamp</span>
        </Widget>
      );
    }
    const view = render(() => (
      <Cell>
        <Tile />
      </Cell>
    ));
    const shell = view.container.querySelector<HTMLElement>(".glasshome-widget");
    const flood = view.container.querySelector<HTMLElement>(".glasshome-widget-hold-flood");
    if (!shell || !flood) throw new Error("no widget shell");

    // Observers are called in the order they were made, so the widget's size reads have run when this one does.
    const sized = new Promise<void>((done) => {
      const after = new ResizeObserver(() => {
        after.disconnect();
        done();
      });
      after.observe(shell);
    });
    await mouseOn("down", shell, { x: 0.25, y: 0.75 });
    // Made after the press's own locator, so its entry lands after the widget has read the press box.
    const located = new Promise<void>((done) => {
      const after = new IntersectionObserver(() => {
        after.disconnect();
        done();
      });
      after.observe(shell);
    });
    await sized;
    await located;
    await vi.advanceTimersByTimeAsync(HOLD_GRACE_MS + 1);

    expect(flood.hasAttribute("data-hold")).toBe(true);
    for (const growing of flood.getAnimations()) growing.finish();
    const box = shell.getBoundingClientRect();
    const fill = flood.getBoundingClientRect();
    const x = fill.left + fill.width / 2 - box.left;
    const y = fill.top + fill.height / 2 - box.top;
    expect(x).toBeCloseTo(302 * 0.25, 0);
    expect(y).toBeCloseTo(242 * 0.75, 0);
    expect(fill.width / 2).toBeCloseTo(Math.hypot(302 - x, y), 0);
    await mouseOn("up", shell, { x: 0.25, y: 0.75 });
  });
});
