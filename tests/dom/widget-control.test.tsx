import { setState } from "@glasshome/sync-layer/guest";
import { useFakeTime } from "@glasshome/ui/testing";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { type JSX } from "@solidjs/web";
import { describe, expect, expectTypeOf, it, onTestFinished, vi } from "vitest";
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
    fireEvent.click(screen.getByRole("button", { name: "Increase Target" }));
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
    // A browser-mode click runs the fake clock while it waits; fireEvent leaves it still.
    for (let i = 0; i < 4; i++) fireEvent.click(up);
    expect(route).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(400);
    expect(route).toHaveBeenCalledTimes(2);
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 23 }));
    fireEvent.click(up);
    fireEvent.click(up);
    unmount();
    // test-change-ok Solid 2.0.5 forbids an action in disposal, so the unmount send leaves it on a microtask
    await Promise.resolve();
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 24 }));
  });

  it("shifts both ends of a band by one step", async () => {
    useFakeTime();
    const { route } = mount(() => (
      <Widget.Control command={useEntityCommand(() => "climate.band", "setpoint")} label="Range" />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Decrease Range" }));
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

  it("names a word's contract options in the SDK's words", () => {
    mount(() => (
      <Sheet.Control
        command={useEntityCommand(() => "media_player.den", "repeat")}
        label="Repeat"
      />
    ));
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("aria-label"))).toEqual([
      "Off",
      "Repeat all",
      "Repeat one",
    ]);
  });

  it("refuses a word with no row and a face for a word with none", () => {
    function Refused() {
      const arm = useEntityCommand(() => "alarm_control_panel.home", "arm");
      const color = useEntityCommand(() => "light.a", "color");
      const seek = useEntityCommand(() => "media_player.den", "seek");
      return (
        <>
          {/* @ts-expect-error arm has no row */}
          <Sheet.Control command={arm} />
          {/* @ts-expect-error color has no face form */}
          <Widget.Control command={color} />
          {/* @ts-expect-error seek reads nothing back */}
          <Sheet.Control command={seek} />
        </>
      );
    }
    expect(Refused).toBeTypeOf("function");
    expectTypeOf<typeof Widget>().not.toHaveProperty("Stepper");
  });
});

describe("a ranged control over a group", () => {
  function lamps(first: number) {
    const lamp = (id: string, min: number, max: number, kelvin: number) => ({
      entity_id: id,
      state: "on",
      attributes: {
        supported_color_modes: ["color_temp"],
        color_mode: "color_temp",
        min_color_temp_kelvin: min,
        max_color_temp_kelvin: max,
        color_temp_kelvin: kelvin,
      },
      last_changed: "2026-12-06T00:00:00.000Z",
      last_updated: "2026-12-06T00:00:00.000Z",
      context: { id: "c", parent_id: null, user_id: null },
    });
    setState((s) => {
      s.entities["light.narrow"] = lamp("light.narrow", 2200, 4000, first);
      s.entities["light.wide"] = lamp("light.wide", 2000, 6535, 3000);
    });
    flush();
    onTestFinished(() => {
      setState((s) => {
        delete s.entities["light.narrow"];
        delete s.entities["light.wide"];
      });
      flush();
    });
  }
  const bar = () => screen.getByRole("slider", { name: "White" });
  const both = () => useEntityCommand(() => ["light.narrow", "light.wide"], "colorTemp");

  it("spans every lamp's range, so the first lamp's narrow one never caps it", () => {
    lamps(3000);
    mount(() => <Sheet.Control command={both()} label="White" />);
    expect([bar().getAttribute("aria-valuemin"), bar().getAttribute("aria-valuemax")]).toEqual([
      "2000",
      "6535",
    ]);
  });

  it("drives past the first lamp's warm end", async () => {
    lamps(2200);
    const { route } = mount(() => <Sheet.Control command={both()} label="White" />);
    bar().focus();
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 2000 }));
  });

  it("drives past the first lamp's cool end", async () => {
    lamps(4000);
    const { route } = mount(() => <Sheet.Control command={both()} label="White" />);
    bar().focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 4500 }));
  });

  it("starts the bar at a soft white when no lamp reports a temperature", () => {
    mount(() => (
      <Sheet.Control command={useEntityCommand(() => "light.b", "colorTemp")} label="White" />
    ));
    expect(bar().getAttribute("aria-valuenow")).toBe("2700");
  });
});

describe("a ranged control over thermostats with different ranges", () => {
  it("offers only what every thermostat takes", async () => {
    setState((s) => {
      s.entities["climate.small"] = {
        entity_id: "climate.small",
        state: "heat",
        attributes: { temperature: 21, min_temp: 10, max_temp: 25, target_temp_step: 0.5 },
        last_changed: "2026-12-06T00:00:00.000Z",
        last_updated: "2026-12-06T00:00:00.000Z",
        context: { id: "c", parent_id: null, user_id: null },
      };
    });
    flush();
    onTestFinished(() => {
      setState((s) => {
        delete s.entities["climate.small"];
      });
      flush();
    });
    const { route } = mount(() => (
      <Sheet.Control
        command={useEntityCommand(() => ["climate.hall", "climate.small"], "setpoint")}
        label="Target"
      />
    ));
    const slider = screen.getByRole("slider", { name: "Target" });
    expect([slider.getAttribute("aria-valuemin"), slider.getAttribute("aria-valuemax")]).toEqual([
      "10",
      "25",
    ]);
    slider.focus();
    await userEvent.keyboard("{End}");
    expect(route).toHaveBeenLastCalledWith(expect.objectContaining({ value: 25 }));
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

describe("Widget.Action's check", () => {
  const confirmed = (name: string) =>
    screen.getByRole("button", { name }).hasAttribute("data-confirmed");

  it("never shows for a plain function", async () => {
    useFakeTime();
    mount(() => <Widget.Action icon="mdi:chevron-right" aria-label="More" run={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(confirmed("More")).toBe(false);
  });

  it("shows once a returned promise resolves, and not when it rejects", async () => {
    useFakeTime();
    mount(() => (
      <>
        <Widget.Action icon="mdi:play" aria-label="Go" run={async () => {}} />
        <Widget.Action
          icon="mdi:play"
          aria-label="Fail"
          run={() => Promise.reject(new Error("no"))}
        />
      </>
    ));
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    fireEvent.click(screen.getByRole("button", { name: "Fail" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(confirmed("Go")).toBe(true);
    expect(confirmed("Fail")).toBe(false);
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

  it("keeps its turn time when the items are rebuilt with the same count", async () => {
    useFakeTime();
    const [items, setItems] = createSignal(["a", "b", "c"]);
    mount(() => (
      <Widget.Slides items={items()} autoplay={5_000}>
        {(item) => <p>{item}</p>}
      </Widget.Slides>
    ));
    await vi.advanceTimersByTimeAsync(3_000);
    setItems(["a", "b", "c"]);
    flush();
    await vi.advanceTimersByTimeAsync(2_000);
    flush();
    expect(shownSlide().textContent).toBe("b");
  });
});
