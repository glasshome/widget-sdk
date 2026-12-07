import { setState } from "@glasshome/sync-layer/guest";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { type JSX } from "@solidjs/web";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../src/framework/theming/tokens.css";
import { Widget } from "../../src/framework/core/Widget";
import { useEntityCommand } from "../../src/framework/hooks/use-entity-command";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Sheet } from "../../src/framework/sheet/sheet";
import { commandHost } from "./harness/command-host";

function mount(view: () => JSX.Element) {
  const host = commandHost();
  host.report("light.a", { level: 40 });
  setState((s) => {
    const hall = s.entities["climate.hall"];
    if (hall) hall.attributes.current_temperature = 19.5;
  });
  flush();
  const shown = render(() => <WidgetCtx value={host.ctx}>{view()}</WidgetCtx>);
  return { ...host, ...shown };
}

const shownSlide = () => {
  const el = document.querySelector<HTMLElement>('[data-slot="carousel-item"][data-selected]');
  if (!el) throw new Error("no slide is shown");
  return el;
};

describe("Widget.Control over a command", () => {
  it("draws a boolean word as a pressed pill", () => {
    mount(() => (
      <Widget.Control command={useEntityCommand(() => "light.a", "power")} label="Lamp" />
    ));
    expect(screen.getByRole("button", { name: "Lamp" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("steps a setpoint by the entity's own step and sends it", async () => {
    useFakeTime();
    const { route } = mount(() => (
      <Widget.Control command={useEntityCommand(() => "climate.hall", "setpoint")} label="Target" />
    ));
    await userEvent.click(screen.getByRole("button", { name: "Increase Target" }));
    expect(route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "setpoint", value: 21.5 }),
    );
  });

  it("sends a burst of steps at the pace, the last value last, and a held step at unmount", async () => {
    useFakeTime();
    const { route, unmount } = mount(() => (
      <Widget.Control command={useEntityCommand(() => "climate.hall", "setpoint")} label="Target" />
    ));
    const up = screen.getByRole("button", { name: "Increase Target" });
    for (let i = 0; i < 4; i++) await userEvent.click(up);
    expect(route).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(400);
    expect(route).toHaveBeenCalledTimes(2);
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 23 }));
    await userEvent.click(up);
    await userEvent.click(up);
    unmount();
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 24 }));
  });

  it("shifts both ends of a band by one step", async () => {
    useFakeTime();
    const { route } = mount(() => (
      <Widget.Control command={useEntityCommand(() => "climate.band", "setpoint")} label="Range" />
    ));
    await userEvent.click(screen.getByRole("button", { name: "Decrease Range" }));
    expect(route).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: { low: 18.5, high: 22.5 } }),
    );
  });
});

describe("Sheet.Control over a command", () => {
  it("draws a band as two thumbs at its ends, toned heat and cool", () => {
    mount(() => (
      <Sheet.Control
        command={useEntityCommand(() => "climate.band", "setpoint")}
        label="Comfort range"
      />
    ));
    const thumbs = screen.getAllByRole("slider");
    expect(thumbs.map((s) => s.getAttribute("aria-valuenow"))).toEqual(["19", "23"]);
    expect(thumbs[0]?.style.background).toContain("--tone-danger");
    expect(thumbs[1]?.style.background).toContain("--tone-info");
  });

  it("marks the current reading on a single setpoint", () => {
    mount(() => (
      <Sheet.Control command={useEntityCommand(() => "climate.hall", "setpoint")} label="Target" />
    ));
    expect(screen.getByRole("slider", { name: "Target" }).getAttribute("aria-valuenow")).toBe("21");
    expect(document.querySelectorAll('[data-slot="slider-marker"]')).toHaveLength(1);
  });

  it("draws a level as a slider at the entity's level", () => {
    mount(() => (
      <Sheet.Control command={useEntityCommand(() => "light.a", "level")} label="Brightness" />
    ));
    expect(screen.getByRole("slider", { name: "Brightness" }).getAttribute("aria-valuenow")).toBe(
      "40",
    );
  });

  it("draws a boolean word as a switch", () => {
    mount(() => (
      <Sheet.Control command={useEntityCommand(() => "light.a", "power")} label="Lamp" />
    ));
    expect(screen.getByRole("switch", { name: "Lamp" }).getAttribute("aria-checked")).toBe("true");
  });

  it("sends a key step at once", async () => {
    useFakeTime();
    const { route } = mount(() => (
      <Sheet.Control command={useEntityCommand(() => "light.a", "level")} label="Brightness" />
    ));
    screen.getByRole("slider", { name: "Brightness" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "level", value: 41 }),
    );
  });

  it("refuses a word with no row and a face for a word with none", () => {
    function Refused() {
      const arm = useEntityCommand(() => "alarm_control_panel.home", "arm");
      const color = useEntityCommand(() => "light.a", "color");
      return (
        <>
          {/* @ts-expect-error arm has no row */}
          <Sheet.Control command={arm} />
          {/* @ts-expect-error color has no face form */}
          <Widget.Control command={color} />
        </>
      );
    }
    expect(Refused).toBeTypeOf("function");
    expectTypeOf<typeof Widget>().not.toHaveProperty("Stepper");
  });
});

describe("the plain forms", () => {
  it("commits a key step on a ranged value", async () => {
    const commit = vi.fn();
    mount(() => (
      <Sheet.Control
        label="Count"
        value={3}
        range={{ min: 0, max: 10 }}
        onChange={() => {}}
        onCommit={commit}
      />
    ));
    screen.getByRole("slider", { name: "Count" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(commit).toHaveBeenCalledWith(4);
  });

  it("draws options as a pick-one", async () => {
    const picked = vi.fn();
    mount(() => (
      <Widget.Control
        label="Speed"
        value="low"
        options={[
          { value: "low", label: "Low" },
          { value: "high", label: "High" },
        ]}
        onChange={picked}
      />
    ));
    expect(screen.getByRole("radio", { name: "Low" }).getAttribute("aria-checked")).toBe("true");
    await userEvent.click(screen.getByRole("radio", { name: "High" }));
    expect(picked).toHaveBeenCalledWith("high");
  });
});

describe("Widget.Choice with swatches", () => {
  it("keeps eight swatches a row of radios", () => {
    const colours = ["#f00", "#0f0", "#00f", "#ff0", "#0ff", "#f0f", "#fff", "#000"];
    mount(() => (
      <Widget.Choice
        label="Presets"
        options={colours.map((c) => ({ value: c, label: c, swatch: c }))}
        onChange={() => {}}
      />
    ));
    expect(screen.getAllByRole("radio")).toHaveLength(8);
  });
});

describe("Widget.Meter, Widget.Input and Widget.Slides", () => {
  it("reads a meter", () => {
    mount(() => <Widget.Meter value={40} label="Battery" />);
    expect(screen.getByRole("meter", { name: "Battery" }).getAttribute("aria-valuenow")).toBe("40");
  });

  it("labels an input of its type", () => {
    mount(() => <Widget.Input type="date" label="Start" value="2026-12-05" onChange={() => {}} />);
    expect(screen.getByLabelText("Start").getAttribute("type")).toBe("date");
  });

  it("advances on the clock while visible, with a tab per slide", async () => {
    useFakeTime();
    mount(() => (
      <Widget.Slides items={["a", "b", "c"]} autoplay={5_000} dots>
        {(item) => <p>{item}</p>}
      </Widget.Slides>
    ));
    expect(shownSlide().textContent).toBe("a");
    await vi.advanceTimersByTimeAsync(5_000);
    await expect.poll(() => shownSlide().textContent).toBe("b");
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });
});
