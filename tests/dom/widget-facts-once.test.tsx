import { setState } from "@glasshome/sync-layer/guest";
import { render } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import { defineWidget } from "../../src/define-widget";
import { readDefinition } from "../../src/host";
import { field } from "../../src/framework/config";
import type { SettingsShape } from "../../src/framework/config/field";
import { Widget } from "../../src/framework/core/Widget";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Cell } from "./harness/cell";

const NOW = "2026-12-06T00:00:00.000Z";

function seed(state: string, id = "light.porch") {
  setState((s) => {
    s.entities[id] = {
      entity_id: id,
      state,
      attributes: {},
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
  });
  flush();
}

afterEach(() => {
  setState((s) => {
    delete s.entities["light.porch"];
    delete s.entities["scene.evening"];
  });
  flush();
});

function mount(
  body: () => JSX.Element,
  config: { lamp: readonly [string] } = { lamp: ["light.porch"] },
  settings: SettingsShape = { lamp: field.entity("light") },
) {
  const definition = readDefinition(
    defineWidget({
      manifest: {
        icon: "mdi:coach-lamp",
        minSize: { w: 1, h: 1 },
        maxSize: { w: 4, h: 4 },
      },
      settings,
      component: body,
    }),
  );
  const Component = definition.component;
  const view = render(() => (
    <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
      <Cell>
        <Component config={config} />
      </Cell>
    </WidgetCtx>
  ));
  const shell = view.container.querySelector<HTMLElement>(".glasshome-widget") as HTMLElement;
  return { shell, view };
}

const columnOf = (shell: HTMLElement) =>
  shell.querySelector<HTMLElement>(
    ".glasshome-widget-grid:not(:has(> [data-part]))",
  ) as HTMLElement;
const gridOf = (shell: HTMLElement) =>
  shell.querySelector<HTMLElement>(".glasshome-widget-grid") as HTMLElement;

describe("each widget fact is said once", () => {
  it("the Head draws the manifest icon, one glyph, and reports active on the tappable shell", () => {
    seed("on");
    const { shell } = mount(() => (
      <Widget tap={() => {}}>
        <Widget.Head name="Porch" />
        <Widget.Hero value="40" />
      </Widget>
    ));
    const head = shell.querySelector(".glasshome-widget-head") as HTMLElement;
    expect(head.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("mdi:coach-lamp");
    expect(shell.querySelectorAll(".glasshome-widget-glyph")).toHaveLength(1);
    expect(shell.getAttribute("aria-pressed")).toBe("true");
    expect(gridOf(shell).contains(shell.querySelector(".glasshome-widget-hero"))).toBe(true);
  });

  it("an off entity leaves the shell unpressed, and a Head active only colours the icon", () => {
    seed("off");
    const off = mount(() => (
      <Widget tap={() => {}}>
        <Widget.Head name="Porch" />
      </Widget>
    ));
    expect(off.shell.getAttribute("aria-pressed")).toBe("false");
    const own = mount(() => (
      <Widget tap={() => {}}>
        <Widget.Head name="Porch" active />
      </Widget>
    ));
    expect(own.shell.getAttribute("aria-pressed")).toBe("false");
    const cycling = mount(
      () => (
        <Widget tap={() => {}}>
          <Widget.Head name="Balance" active />
        </Widget>
      ),
      { lamp: ["light.porch"] },
      {},
    );
    expect(cycling.shell.hasAttribute("aria-pressed")).toBe(false);
  });

  it("a tap is a button, and only a toggle reports pressed", () => {
    seed("scened", "scene.evening");
    const scene = mount(
      () => (
        <Widget tap={() => {}}>
          <Widget.Head name="Evening" />
        </Widget>
      ),
      { lamp: ["scene.evening"] },
      { lamp: field.entity("scene") },
    );
    expect(scene.shell.getAttribute("role")).toBe("button");
    expect(scene.shell.hasAttribute("aria-pressed")).toBe(false);
    seed("on");
    const lamp = mount(() => (
      <Widget tap={() => {}}>
        <Widget.Head name="Porch" />
      </Widget>
    ));
    expect(lamp.shell.getAttribute("aria-pressed")).toBe("true");
    const plain = mount(() => (
      <Widget>
        <Widget.Head name="Porch" />
      </Widget>
    ));
    expect(plain.shell.hasAttribute("role")).toBe(false);
  });

  it("the slide fill reaches the shell's edges", () => {
    seed("on");
    const { shell } = mount(() => (
      <Widget>
        <Widget.SliderFill value={50} />
        <Widget.Head name="Porch" />
      </Widget>
    ));
    const fill = shell.querySelector(".glasshome-widget-slider-fill") as HTMLElement;
    const a = fill.getBoundingClientRect();
    const b = shell.getBoundingClientRect();
    expect([a.left, a.width]).toEqual([b.left + shell.clientLeft, shell.clientWidth]);
  });

  it("other children sit in a padded column", () => {
    seed("on");
    const { shell } = mount(() => (
      <Widget>
        <p>note</p>
      </Widget>
    ));
    expect(columnOf(shell).textContent).toBe("note");
    expect(getComputedStyle(columnOf(shell)).flexDirection).toBe("column");
  });

  it("tone takes a CSS colour, and the Head takes an eyebrow", () => {
    seed("on");
    const colour = mount(() => (
      <Widget tone="#ff8800">
        <Widget.Head />
      </Widget>
    ));
    expect(getComputedStyle(colour.shell).getPropertyValue("--widget-tone").trim()).toBe("#ff8800");
    const named = mount(() => (
      <Widget tone="warning">
        <Widget.Head name="Porch" eyebrow="Upstairs" />
      </Widget>
    ));
    expect(named.shell.style.getPropertyValue("--widget-tone")).toBe("var(--tone-warning)");
    expect(named.shell.querySelector(".glasshome-widget-eyebrow")?.textContent).toBe("Upstairs");
  });

  it("Content, Glyph and the tile prop are gone", () => {
    expectTypeOf<typeof Widget>().not.toHaveProperty("Content");
    expectTypeOf<typeof Widget>().not.toHaveProperty("Glyph");
    type Props = Parameters<typeof Widget>[0];
    expectTypeOf<Props>().not.toHaveProperty("tile");
    expectTypeOf<Props>().not.toHaveProperty("color");
  });
});
