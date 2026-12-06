import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { useFakeTime } from "@glasshome/ui/testing";
import { Widget } from "../../src/framework/core/Widget";
import { useWidgetGestures } from "../../src/framework/gestures/use-widget-gestures";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import type { GestureConfig } from "../../src/framework/types";

type Slide = NonNullable<GestureConfig["slide"]>;
type Stepper = ((notches: number) => void) | null;

function hostCtx() {
  const reports: Stepper[] = [];
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    registerStepper: (step) => reports.push(step),
  };
  const stepper = () => {
    const step = reports.at(-1);
    if (!step) throw new Error("no stepper reported");
    return step;
  };
  return { ctx, reports, stepper };
}

/** A slider whose value follows its own onChange, as a widget mid-drag does. */
function mountSlider(slide: Partial<Slide> = {}, start = 50) {
  const host = hostCtx();
  const [value, setValue] = createSignal(start);
  const sent: number[] = [];
  function Dimmer() {
    const gestures = useWidgetGestures(() => ({
      slide: {
        value: value(),
        onChange: (v) => {
          sent.push(v);
          setValue(v);
        },
        ...slide,
      },
    }));
    return (
      <Widget gestures={gestures}>
        <Widget>Lamp</Widget>
      </Widget>
    );
  }
  const view = render(() => (
    <WidgetCtx value={host.ctx}>
      <Dimmer />
    </WidgetCtx>
  ));
  return { ...host, value, setValue, sent, unmount: view.unmount };
}

describe("the scroll wheel steps a slider widget", () => {
  it("one notch moves a twentieth of the range, up raises and down lowers", () => {
    const tile = mountSlider();
    tile.stepper()(1);
    flush();
    expect(tile.value()).toBe(55);
    tile.stepper()(-2);
    flush();
    expect(tile.value()).toBe(45);
  });

  it("stops at the ends and sends nothing more there", () => {
    const tile = mountSlider({}, 98);
    tile.stepper()(1);
    flush();
    tile.stepper()(1);
    flush();
    expect(tile.value()).toBe(100);
    expect(tile.sent).toEqual([100]);
  });

  it("follows the slider's own range and its scrollWheelStep", () => {
    const tile = mountSlider({ min: 10, max: 30, scrollWheelStep: 0.5 }, 20);
    tile.stepper()(1);
    flush();
    expect(tile.value()).toBe(20.5);
    const wide = mountSlider({ min: -100, max: 100 }, 0);
    wide.stepper()(-1);
    flush();
    expect(wide.value()).toBe(-10);
  });

  it("a slow notch steps from the last target while the widget still shows the server's old value", async () => {
    useFakeTime();
    const tile = mountSlider();
    tile.stepper()(1);
    await vi.advanceTimersByTimeAsync(400);
    tile.setValue(50);
    flush();
    tile.stepper()(1);
    expect(tile.sent).toEqual([55, 60]);
  });

  it("after a pause it steps from the value the widget shows", async () => {
    useFakeTime();
    const tile = mountSlider();
    tile.stepper()(1);
    await vi.advanceTimersByTimeAsync(1500);
    tile.setValue(70);
    flush();
    tile.stepper()(1);
    expect(tile.sent).toEqual([55, 75]);
  });

  it("the stepper is withdrawn when the widget unmounts", () => {
    const tile = mountSlider();
    expect(tile.reports.at(-1)).toBeTypeOf("function");
    tile.unmount();
    expect(tile.reports.at(-1)).toBeNull();
  });
});

describe("widgets the scroll wheel leaves alone", () => {
  it("a slide with scrollWheelStep 0 reports no stepper", () => {
    const tile = mountSlider({ scrollWheelStep: 0 });
    expect(tile.reports.at(-1) ?? null).toBeNull();
  });

  it("a widget with no slide reports no stepper", () => {
    const host = hostCtx();
    function Clock() {
      const gestures = useWidgetGestures(() => ({ tap: () => {} }));
      return <Widget gestures={gestures}>Clock</Widget>;
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Clock />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1) ?? null).toBeNull();
  });

  it("an empty widget reports no stepper, though its slide is wired", () => {
    const host = hostCtx();
    function Unset() {
      const gestures = useWidgetGestures(() => ({ slide: { value: 0, onChange: () => {} } }));
      return (
        <Widget
          gestures={gestures}
          emptyState={{ title: "No light entity", message: "Hold to configure" }}
        />
      );
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Unset />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1) ?? null).toBeNull();
  });

  it("a slide that goes away withdraws the stepper", () => {
    const host = hostCtx();
    const [on, setOn] = createSignal(true);
    function Thermostat() {
      const gestures = useWidgetGestures(() => ({
        slide: on() ? { value: 50, onChange: () => {} } : undefined,
      }));
      return <Widget gestures={gestures}>Heat</Widget>;
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Thermostat />
      </WidgetCtx>
    ));
    expect(host.reports.at(-1)).toBeTypeOf("function");
    setOn(false);
    flush();
    expect(host.reports.at(-1)).toBeNull();
  });
});
