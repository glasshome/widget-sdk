import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../src/framework/theming/tokens.css";
import { Sheet } from "../../src/framework/sheet/sheet";
import { mouseOn } from "./harness/press";

/** Presses at `from` of the row's width and lets go at `to`, once the row has finished its press feedback. */
async function press(el: HTMLElement, from: number, to = from) {
  await mouseOn("down", el, { x: from, y: 0.5 });
  await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
  if (to !== from) await mouseOn("move", el, { x: to, y: 0.5 });
  await mouseOn("up", el, { x: to, y: 0.5 });
}

describe("Sheet.Row", () => {
  it("taps once on a short press", async () => {
    const onTap = vi.fn();
    render(() => <Sheet.Row icon="mdi:lightbulb" name="Ceiling" tap={onTap} />);

    await press(screen.getByRole("button", { name: /Ceiling/ }), 0.25);

    expect(onTap).toHaveBeenCalledOnce();
  });

  it("sets the level from where a drag across it ends, and does not tap", async () => {
    const onTap = vi.fn();
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(() => (
      <Sheet.Row
        icon="mdi:lightbulb"
        name="Ceiling"
        active
        tap={onTap}
        slide={{ value: 10, onChange, onCommit }}
      />
    ));

    await press(screen.getByRole("button", { name: /Ceiling/ }), 0.1, 0.75);

    // The drag moves the value by the share of the row it crosses, from where the value began.
    const [last] = onChange.mock.lastCall ?? [];
    expect(Math.abs(last - 75)).toBeLessThanOrEqual(1);
    expect(onCommit).toHaveBeenCalledWith(last);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("snaps a drag to the slide's step", async () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(() => (
      <Sheet.Row
        icon="mdi:thermostat"
        name="Thermostat"
        active
        slide={{ value: 20, min: 10, max: 30, step: 0.5, onChange, onCommit }}
      />
    ));

    await press(screen.getByRole("slider", { name: "Thermostat" }), 0.5, 0.774);

    expect(onChange.mock.calls.every(([v]) => Number.isInteger(v * 2))).toBe(true);
    expect(onCommit).toHaveBeenCalledWith(25.5);
  });

  it("moves one step per arrow key and names its value", async () => {
    const onCommit = vi.fn();
    render(() => (
      <Sheet.Row
        icon="mdi:thermostat"
        name="Thermostat"
        state="Heat · 21°"
        active
        slide={{
          value: 21,
          min: 7,
          max: 35,
          step: 0.5,
          label: "Target",
          onChange: () => {},
          onCommit,
        }}
      />
    ));
    const slider = screen.getByRole("slider", { name: "Thermostat, Target" });

    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");

    expect(onCommit).toHaveBeenCalledWith(21.5);
    expect(slider.getAttribute("aria-valuenow")).toBe("21");
    expect(slider.getAttribute("aria-valuetext")).toBe("Heat · 21°");
  });

  it("is not a button when there is nothing to press", () => {
    render(() => <Sheet.Row icon="mdi:battery" name="Door lock" active fill={40} />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Door lock")).toBeTruthy();
  });

  it("keeps a sideways finger only on a row that slides", () => {
    render(() => (
      <>
        <Sheet.Row icon="mdi:lightbulb" name="Tap" active tap={() => {}} />
        <Sheet.Row icon="mdi:battery" name="Read" active fill={40} />
        <Sheet.Row
          icon="mdi:lightbulb"
          name="Dim"
          active
          slide={{ value: 10, onChange: () => {} }}
        />
        <Sheet.Row
          icon="mdi:lightbulb"
          name="Both"
          active
          tap={() => {}}
          slide={{ value: 10, onChange: () => {} }}
        />
      </>
    ));
    const action = (name: string) => {
      const row = screen.getByText(name).closest(".glasshome-sheet-row");
      return row ? getComputedStyle(row).touchAction : undefined;
    };

    expect(["Tap", "Read", "Dim", "Both"].map(action)).toEqual([
      "manipulation",
      "auto",
      "pan-y",
      "pan-y",
    ]);
  });
});
