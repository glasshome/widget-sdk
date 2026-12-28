/** The keyboard shows where it stands on a colour of a choice, the picked one too. */
import { render } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../../src/framework/theming/tokens.css";
import { Widget } from "../../src/framework/core/Widget";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { commandHost } from "./harness/command-host";

const COLOURS = ["#c33", "#3c3", "#33c"];

/** The drawn pixel `out` px above the top of `el`, at its middle. */
async function above(el: Element, out: number): Promise<number[]> {
  const shot = new Image();
  shot.src = `data:image/png;base64,${await page.screenshot({ element: document.body, save: false })}`;
  await shot.decode();
  const canvas = document.createElement("canvas");
  canvas.width = shot.width;
  canvas.height = shot.height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no 2d canvas");
  pen.drawImage(shot, 0, 0);
  const frame = document.body.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const scale = shot.width / frame.width;
  const x = Math.round((box.x + box.width / 2 - frame.x) * scale);
  const y = Math.round((box.y - out - frame.y) * scale);
  return [...pen.getImageData(x, y, 1, 1).data];
}

const apart = (a: number[], b: number[]) =>
  Math.max(...a.map((value, i) => Math.abs(value - (b[i] ?? value))));

afterEach(() => document.documentElement.classList.remove("dark"));

describe.each(["dark", "light"])("in %s", (mode) => {
  it.each([
    ["the picked colour", COLOURS[1]],
    ["the first colour while none is picked", undefined],
  ])("Tab rings %s", async (_, value) => {
    document.documentElement.classList.toggle("dark", mode === "dark");
    const { ctx } = commandHost();
    const { container } = render(() => (
      <WidgetCtx value={ctx}>
        <div class="bg-background p-8">
          <Widget.Choice
            label="Presets"
            options={COLOURS.map((c) => ({ value: c, label: c, swatch: c }))}
            value={value}
            onChange={() => {}}
          />
        </div>
      </WidgetCtx>
    ));
    const colour = container.querySelector(`[role="radio"][aria-label="${value ?? COLOURS[0]}"]`);
    if (!colour) throw new Error("no colour to pick");
    const before = await above(colour, 1);
    await userEvent.tab();
    expect(document.activeElement).toBe(colour);
    await Promise.all(document.getAnimations().map((a) => a.finished));
    expect(apart(before, await above(colour, 1))).toBeGreaterThan(8);
  });
});
