import { render } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { describe, expect, it } from "vitest";
import "../../src/framework/theming/tokens.css";
import { Widget } from "../../src/framework/core/Widget";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";

function mount(size: { width: number; height: number }, body: () => JSX.Element) {
  const view = render(() => (
    <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
      <div style={{ width: `${size.width}px`, height: `${size.height}px` }}>
        <Widget>{body()}</Widget>
      </div>
    </WidgetCtx>
  ));
  const part = (cls: string) =>
    view.container.querySelector<HTMLElement>(`.glasshome-widget-${cls}`) as HTMLElement;
  return { part, grid: () => part("grid") };
}

const tile = (controls: JSX.Element) => () => (
  <>
    <Widget.Head name="Radio" />
    <Widget.Hero value="Playing" />
    {controls}
  </>
);

const TWO_ROWS = { width: 302, height: 156 };
const WIDE = { width: 620, height: 242 };

describe("parts that take a class of the widget's own", () => {
  it("puts it on the head, the hero's value and the backdrop", () => {
    const { part } = mount(WIDE, () => (
      <>
        <Widget.Backdrop class="porch-backdrop" src="data:," />
        <Widget.Head class="porch-head" name="Porch" />
        <Widget.Hero class="porch-hero" valueClass="porch-value" value="Locked" />
      </>
    ));
    expect(part("head").classList.contains("porch-head")).toBe(true);
    expect(part("reading-value").classList.contains("porch-value")).toBe(true);
    expect(part("hero").classList.contains("porch-value")).toBe(false);
    expect(part("backdrop").classList.contains("porch-backdrop")).toBe(true);
  });
});

describe("Widget.Controls keep", () => {
  it("keeps the row on a tile two rows tall, under the value", () => {
    const kept = mount(TWO_ROWS, tile(<Widget.Controls keep>go</Widget.Controls>));
    expect(getComputedStyle(kept.part("controls")).display).toBe("flex");
    expect(getComputedStyle(kept.part("controls")).gridRowStart).toBe("4");
    expect(getComputedStyle(kept.grid()).gridTemplateRows.split(" ")).toHaveLength(4);
  });

  it("leaves the row hidden there without it", () => {
    const plain = mount(TWO_ROWS, tile(<Widget.Controls>go</Widget.Controls>));
    expect(getComputedStyle(plain.part("controls")).display).toBe("none");
  });
});

describe("Widget.Controls wide", () => {
  it("puts the row under the value at the tile's full width on a wide tile", () => {
    const wide = mount(WIDE, tile(<Widget.Controls wide>go</Widget.Controls>));
    const controls = getComputedStyle(wide.part("controls"));
    expect([controls.gridRowStart, controls.gridColumnStart, controls.gridColumnEnd]).toEqual([
      "4",
      "1",
      "-1",
    ]);
    expect(getComputedStyle(wide.part("hero")).gridColumnEnd).toBe("-1");
  });

  it("leaves the row beside the value there without it", () => {
    const plain = mount(WIDE, tile(<Widget.Controls>go</Widget.Controls>));
    const controls = getComputedStyle(plain.part("controls"));
    expect([controls.gridRowStart, controls.gridColumnStart]).toEqual(["3", "2"]);
  });
});
