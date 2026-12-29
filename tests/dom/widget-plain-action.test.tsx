import { render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { Cell } from "./harness/cell";
import { mouseOn } from "./harness/press";

const styleOf = (label: string) => getComputedStyle(screen.getByLabelText(label));
const CLEAR = "rgba(0, 0, 0, 0)";

describe("a plain Widget.Action", () => {
  it("draws only its icon until it is pressed", async () => {
    function Player() {
      const [muted, setMuted] = createSignal(false);
      return (
        <Widget>
          <Widget.Head name="Speaker" />
          <Widget.Controls>
            <Widget.Action
              plain
              icon="mdi:volume-high"
              aria-label="Mute"
              active={muted()}
              run={() => setMuted((m) => !m)}
            />
            <Widget.Action icon="mdi:play" aria-label="Play" run={() => {}} />
          </Widget.Controls>
        </Widget>
      );
    }
    render(() => (
      <Cell>
        <Player />
      </Cell>
    ));
    expect(styleOf("Mute").backgroundColor).toBe(CLEAR);
    expect(styleOf("Mute").borderTopWidth).toBe("0px");
    expect(styleOf("Mute").boxShadow).not.toMatch(/inset/);
    expect(styleOf("Play").borderTopWidth).not.toBe("0px");

    await mouseOn("click", screen.getByLabelText("Mute"));
    expect(screen.getByLabelText("Mute").getAttribute("aria-pressed")).toBe("true");
    await expect.poll(() => styleOf("Mute").backgroundColor).not.toBe(CLEAR);
  });

  it("stands apart from its neighbours in a row of controls", () => {
    function Player() {
      return (
        <Widget>
          <Widget.Controls>
            <Widget.Action plain icon="mdi:skip-previous" aria-label="Previous" run={() => {}} />
            <Widget.Action plain icon="mdi:skip-next" aria-label="Next" run={() => {}} />
          </Widget.Controls>
        </Widget>
      );
    }
    render(() => (
      <Cell>
        <Player />
      </Cell>
    ));
    const [previous, next] = ["Previous", "Next"].map((l) =>
      screen.getByLabelText(l).getBoundingClientRect(),
    );
    expect((next?.left ?? 0) - (previous?.right ?? 0)).toBeGreaterThan(0);
    expect(styleOf("Next").borderTopLeftRadius).not.toBe("0px");
  });
});
