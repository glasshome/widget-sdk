import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { HOLD_MS } from "@glasshome/ui";
import { render, screen } from "@solidjs/testing-library";
import { flush, onCleanup } from "solid-js";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Cell } from "./harness/cell";
import { commandHost } from "./harness/command-host";
import { mouseOn } from "./harness/press";
import { Widget } from "../../src/framework/core/Widget";
import { useWidgetGestures } from "../../src/framework/gestures/use-widget-gestures";
import { type EntityCommand, useEntityCommand } from "../../src/framework/hooks/use-entity-command";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { useWidgetDialog } from "../../src/framework/hooks/use-widget-dialog";
import { widgetRegistry } from "../../src/framework/hooks/widget-registry";
import { useFakeTime } from "@glasshome/ui/testing";

const hostCtx = () => ({
  ...STANDALONE_HOST,
  updateConfig: () => {},
});

describe("the Widget parts", () => {
  it("are Widget.X only; Icon, Title, Status and Value are gone", () => {
    expectTypeOf<typeof Widget>().not.toHaveProperty("Icon");
    expectTypeOf<typeof Widget>().not.toHaveProperty("Title");
    expectTypeOf<typeof Widget>().not.toHaveProperty("Status");
    expectTypeOf<typeof Widget>().not.toHaveProperty("Value");
    expectTypeOf<typeof Widget>().toHaveProperty("SliderFill");
    expectTypeOf<typeof Widget>().toHaveProperty("Head");
    expectTypeOf<typeof Widget>().toHaveProperty("Chip");
    for (const gone of ["Icon", "Title", "Status", "Value"])
      expect(Object.hasOwn(Widget, gone), gone).toBe(false);
  });
});

describe("Widget.Content", () => {
  it("lays anatomy parts out as a tile and keeps the column for the original slots", () => {
    render(() => (
      <>
        <Widget>
          <Widget.Content>
            <Widget.Head name="Lamp" />
          </Widget.Content>
        </Widget>
        <Widget>
          <Widget.Content>
            <span>Lamp</span>
          </Widget.Content>
        </Widget>
      </>
    ));
    expect(document.querySelectorAll(".glasshome-widget-grid")).toHaveLength(1);
    expect(document.querySelectorAll(".glasshome-widget-content")).toHaveLength(1);
  });
});

describe("a widget whose press just ran", () => {
  it("turns the head icon and the glyph into a check for a moment", async () => {
    useFakeTime();
    const host = commandHost();
    let press: EntityCommand<undefined, "press"> | undefined;
    function Tile() {
      press = useEntityCommand(() => "scene.evening", "press");
      return (
        <Widget>
          <Widget.Content>
            <Widget.Glyph icon="mdi:palette" />
            <Widget.Head icon="mdi:palette" name="Movie Night" />
          </Widget.Content>
        </Widget>
      );
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Tile />
      </WidgetCtx>
    ));
    const icons = () =>
      [...document.querySelectorAll("[data-icon]")].map((e) => e.getAttribute("data-icon"));
    expect(icons()).not.toContain("mdi:check");
    await press?.run();
    flush();
    expect(document.querySelector(".glasshome-widget")?.hasAttribute("data-confirmed")).toBe(true);
    expect(icons().filter((i) => i === "mdi:check")).toHaveLength(2);
    expect(icons()).not.toContain("mdi:palette");
    await vi.advanceTimersByTimeAsync(1_600);
    flush();
    expect(icons()).not.toContain("mdi:check");
  });
});

describe("Widget.Action", () => {
  it("ticks after the call succeeds and not after it fails", async () => {
    useFakeTime();
    const calls: string[] = [];
    function Tile() {
      return (
        <Widget>
          <Widget.Content>
            <Widget.Head name="Blind" />
            <Widget.Controls>
              <Widget.Action
                icon="mdi:stop"
                aria-label="Stop"
                run={async () => calls.push("stop")}
              />
              <Widget.Action
                icon="mdi:play"
                aria-label="Fail"
                run={async () => {
                  throw new Error("offline");
                }}
              />
            </Widget.Controls>
          </Widget.Content>
        </Widget>
      );
    }
    render(() => (
      <Cell>
        <Tile />
      </Cell>
    ));
    const stop = screen.getByLabelText("Stop");
    const fail = screen.getByLabelText("Fail");
    await userEvent.click(stop);
    await userEvent.click(fail);
    await vi.advanceTimersByTimeAsync(0);
    expect(stop.hasAttribute("data-confirmed")).toBe(true);
    expect(fail.hasAttribute("data-confirmed")).toBe(false);
    expect(calls).toEqual(["stop"]);
  });
});

describe("a widget with a sheet", () => {
  it("holds to open it without wiring a hold, and not before it has one", async () => {
    useFakeTime();
    const ctx = hostCtx();
    let dialog: ReturnType<typeof useWidgetDialog> | undefined;
    function Tile() {
      dialog = useWidgetDialog();
      return (
        <Widget>
          <Widget.Content>
            <Widget.Head icon="mdi:fan" name="Fan" />
          </Widget.Content>
        </Widget>
      );
    }
    render(() => (
      <WidgetCtx value={ctx}>
        <Cell>
          <Tile />
        </Cell>
      </WidgetCtx>
    ));
    const shell = document.querySelector<HTMLElement>(".glasshome-widget");
    if (!shell) throw new Error("shell did not render");
    const hold = async () => {
      await mouseOn("down", shell);
      await vi.advanceTimersByTimeAsync(HOLD_MS);
      await mouseOn("up", shell);
    };

    await hold();
    expect(dialog?.showDialog()).toBe(false);

    widgetRegistry(ctx)?.setHasSheet(true);
    await hold();
    expect(dialog?.showDialog()).toBe(true);
    expect(widgetRegistry(ctx)?.icon()).toBe("mdi:fan");
  });

  it("holds to open it when the widget wires a tap and no hold", async () => {
    useFakeTime();
    const ctx = hostCtx();
    const taps: string[] = [];
    let dialog: ReturnType<typeof useWidgetDialog> | undefined;
    function Tile() {
      dialog = useWidgetDialog();
      const gestures = useWidgetGestures(() => ({ tap: () => taps.push("tap") }));
      onCleanup(gestures.dispose);
      return (
        <Widget gestures={gestures}>
          <Widget.Content>
            <Widget.Head name="Lamp" />
          </Widget.Content>
        </Widget>
      );
    }
    render(() => (
      <WidgetCtx value={ctx}>
        <Cell>
          <Tile />
        </Cell>
      </WidgetCtx>
    ));
    const shell = document.querySelector<HTMLElement>(".glasshome-widget");
    if (!shell) throw new Error("shell did not render");
    widgetRegistry(ctx)?.setHasSheet(true);
    await mouseOn("down", shell);
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", shell);
    expect(dialog?.showDialog()).toBe(true);
    expect(taps).toEqual([]);
  });
});

describe("Widget.Head's name", () => {
  it("marks designed truncation only for a name the home chose", () => {
    render(() => (
      <>
        <Widget>
          <Widget.Content>
            <Widget.Head name="Kitchen Window" homeName />
          </Widget.Content>
        </Widget>
        <Widget>
          <Widget.Content>
            <Widget.Head name="Batterien" />
          </Widget.Content>
        </Widget>
      </>
    ));
    const names = [...document.querySelectorAll<HTMLElement>(".glasshome-widget-name")];
    expect(names.map((n) => n.dataset.truncate)).toEqual(["a name the home chose", undefined]);
  });
});
