import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { useEntityCommand } from "../../src/framework/hooks/use-entity-command";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Cell } from "./harness/cell";
import { commandHost } from "./harness/command-host";
import { mouseOn, touchOn } from "./harness/press";

const HOLD_MS = 600;

function mount() {
  const host = commandHost();
  const steppers: (((notches: number) => void) | null)[] = [];
  const ctx: HostWidgetContext = {
    ...host.ctx,
    registerStepper: (step) => steppers.push(step),
  };
  return {
    ...host,
    ctx,
    wheel: (n: number) => steppers.at(-1)?.(n),
    stepper: () => steppers.at(-1) ?? null,
  };
}

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

async function drag(
  el: Element,
  { from, to, steps, msPerStep }: { from: number; to: number; steps: number; msPerStep: number },
) {
  await touchOn("touchStart", el, [{ x: from, y: 0.5 }]);
  for (let i = 1; i <= steps; i++) {
    await touchOn("touchMove", el, [{ x: from + ((to - from) * i) / steps, y: 0.5 }]);
    await vi.advanceTimersByTimeAsync(msPerStep);
  }
}
const release = (el: Element) => touchOn("touchEnd", el, []);
const fillValue = () =>
  document
    .querySelector<HTMLElement>(".glasshome-widget-slider-fill")
    ?.style.getPropertyValue("--widget-fill-value");

function Slid(props: {
  id: string;
  command: "level" | "setpoint" | "position";
  width: number;
  ctx: HostWidgetContext;
}) {
  function Tile() {
    const command = useEntityCommand(() => props.id, props.command as "level");
    return (
      <Widget slide={command as never}>
        <Widget.Head name="Slid" />
      </Widget>
    );
  }
  return (
    <WidgetCtx value={props.ctx}>
      <div style={{ width: `${props.width}px`, height: "242px" }}>
        <Tile />
      </div>
    </WidgetCtx>
  );
}

describe("a slide given as a command", () => {
  it("sends at most once per pace while held, runs once on release, and draws its fill", async () => {
    useFakeTime();
    const host = mount();
    host.report("light.a", { level: 20 });
    render(() => <Slid id="light.a" command="level" width={302} ctx={host.ctx} />);
    await drag(shell(), { from: 0.2, to: 0.6, steps: 10, msPerStep: 50 });
    expect(host.route.mock.calls.length).toBeLessThanOrEqual(2);

    await release(shell());
    expect(host.route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "level", value: 60 }),
    );
    flush();
    expect(fillValue()).toBe("60");
  });

  it("keeps the fill dragging through a send it makes mid-drag", async () => {
    useFakeTime();
    const host = mount();
    host.report("light.a", { level: 20 });
    render(() => <Slid id="light.a" command="level" width={302} ctx={host.ctx} />);
    await touchOn("touchStart", shell(), [{ x: 0.2, y: 0.5 }]);
    await touchOn("touchMove", shell(), [{ x: 0.4, y: 0.5 }]);
    await vi.advanceTimersByTimeAsync(50);
    expect(host.route).toHaveBeenCalledTimes(1);
    const fill = () => document.querySelector(".glasshome-widget-slider-fill");
    expect(fill()?.classList.contains("duration-0")).toBe(true);
    await release(shell());
    flush();
    expect(fill()?.classList.contains("duration-0")).toBe(false);
  });

  it("reads its bounds from the entity's range and stops at the end", async () => {
    useFakeTime();
    const host = mount();
    render(() => <Slid id="climate.hall" command="setpoint" width={302} ctx={host.ctx} />);
    await drag(shell(), { from: 0.5, to: 1.2, steps: 4, msPerStep: 50 });
    await release(shell());
    expect(host.route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "setpoint", value: 30 }),
    );
  });

  it("shifts both ends of a band by the same step", async () => {
    useFakeTime();
    const host = mount();
    // Wide enough that one 0.5 step of the 23 degree range clears the 10 px tap slop.
    render(() => <Slid id="climate.band" command="setpoint" width={560} ctx={host.ctx} />);
    const oneStep = 0.5 / 23;
    await drag(shell(), { from: 0.4, to: 0.4 + oneStep, steps: 1, msPerStep: 50 });
    await release(shell());
    expect(host.route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "setpoint", value: { low: 19.5, high: 23.5 } }),
    );
  });

  it("leaves the scroll wheel off a cover", () => {
    const cover = mount();
    render(() => <Slid id="cover.gate" command="position" width={302} ctx={cover.ctx} />);
    expect(cover.stepper()).toBeNull();
    expect(cover.route).not.toHaveBeenCalledWith(expect.objectContaining({ command: "position" }));
  });

  it("steps a light a twentieth of its range per notch and sends after a pause", async () => {
    useFakeTime();
    const light = mount();
    light.report("light.a", { level: 20 });
    render(() => <Slid id="light.a" command="level" width={302} ctx={light.ctx} />);
    light.wheel(1);
    await vi.advanceTimersByTimeAsync(400);
    expect(light.route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "level", value: 25 }),
    );
  });

  it("draws no fill with slideFill false", () => {
    const host = mount();
    function Tile() {
      const command = useEntityCommand(() => "light.a", "level");
      return <Widget slide={command} slideFill={false} />;
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Cell>
          <Tile />
        </Cell>
      </WidgetCtx>
    ));
    expect(document.querySelector(".glasshome-widget-slider-fill")).toBeNull();
  });

  it("steps a thermostat one range step per notch", async () => {
    useFakeTime();
    const host = mount();
    render(() => <Slid id="climate.hall" command="setpoint" width={302} ctx={host.ctx} />);
    host.wheel(1);
    await vi.advanceTimersByTimeAsync(400);
    expect(host.route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "setpoint", value: 21.5 }),
    );
  });

  it("fires no gesture while its entity reads nothing", async () => {
    useFakeTime();
    const host = mount();
    render(() => <Slid id="light.missing" command="level" width={302} ctx={host.ctx} />);
    await drag(shell(), { from: 0.2, to: 0.6, steps: 4, msPerStep: 50 });
    await release(shell());
    expect(host.route).not.toHaveBeenCalled();
  });
});

describe("a slide given as a plain value", () => {
  it("draws no fill with slideFill false and calls onChange then onCommit", async () => {
    useFakeTime();
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(() => (
      <Cell>
        <Widget slide={{ value: 10, onChange, onCommit }} slideFill={false} />
      </Cell>
    ));
    expect(document.querySelector(".glasshome-widget-slider-fill")).toBeNull();
    await drag(shell(), { from: 0.2, to: 0.6, steps: 4, msPerStep: 50 });
    await release(shell());
    expect(onChange).toHaveBeenCalled();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(50);
  });

  it("draws its fill from the value by default", () => {
    render(() => (
      <Cell>
        <Widget slide={{ value: 10, onChange: () => {}, range: { min: 0, max: 20 } }} />
      </Cell>
    ));
    expect(fillValue()).toBe("50");
  });
});

describe("hold and tap props", () => {
  // test-change-ok: R-55 the dialog state read goes with useWidgetDialog; the closed sheet is observed in the DOM
  it("a hold prop replaces the hold that opens the sheet", async () => {
    useFakeTime();
    const host = commandHost();
    const hold = vi.fn();
    function Tile() {
      return (
        <Widget hold={hold} sheet={() => <p>sheet</p>}>
          Lamp
        </Widget>
      );
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Cell>
          <Tile />
        </Cell>
      </WidgetCtx>
    ));
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", shell());
    expect(hold).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("withholds tap, hold and slide while the empty state shows", async () => {
    useFakeTime();
    const tap = vi.fn();
    const hold = vi.fn();
    const onChange = vi.fn();
    render(() => (
      <Cell>
        <Widget
          tap={tap}
          hold={hold}
          slide={{ value: 0, onChange }}
          empty={{ title: "Nothing here" }}
        />
      </Cell>
    ));
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", shell());
    await drag(shell(), { from: 0.2, to: 0.6, steps: 4, msPerStep: 50 });
    await release(shell());
    expect([tap, hold, onChange].map((fn) => fn.mock.calls.length)).toEqual([0, 0, 0]);
    expect(screen.getByText("Nothing here")).toBeTruthy();
  });

  it("takes only the main mouse button for a tap", async () => {
    useFakeTime();
    const tap = vi.fn();
    render(() => (
      <Cell>
        <Widget tap={tap}>
          <span>Lamp</span>
        </Widget>
      </Cell>
    ));
    await mouseOn("rightClick", shell());
    expect(tap).not.toHaveBeenCalled();
    await mouseOn("click", shell());
    expect(tap).toHaveBeenCalledTimes(1);
  });

  it("no longer takes a gestures prop", () => {
    // @ts-expect-error gestures left <Widget>
    const attempt = () => <Widget gestures={() => {}} />;
    expect(attempt).toBeTypeOf("function");
  });
});
