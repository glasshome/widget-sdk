import { setState } from "@glasshome/sync-layer/guest";
import { useFakeTime } from "@glasshome/ui/testing";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush, Show } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "../../src/framework/theming/tokens.css";
import { Widget } from "../../src/framework/core/Widget";
import { useEntityCommand } from "../../src/framework/hooks/use-entity-command";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Sheet } from "../../src/framework/sheet/sheet";
import { Cell } from "./harness/cell";
import { commandHost } from "./harness/command-host";
import { mouseOn } from "./harness/press";

const iconOf = (el: HTMLElement) => el.querySelector("[data-icon]")?.getAttribute("data-icon");

const rowNamed = (name: string) =>
  screen.getByText(name).closest<HTMLElement>(".glasshome-sheet-row");

const rowFill = () => {
  const fill = document.querySelector<HTMLElement>(".glasshome-sheet-row-fill");
  if (!fill) throw new Error("expected a row with a fill");
  return fill;
};

/** What of an element is on its way to a new look; asking also draws the look it leaves from. */
const onTheMove = (el: Element) =>
  el.getAnimations().map((a) => (a instanceof CSSTransition ? a.transitionProperty : a.id));

describe("Sheet.Section", () => {
  it("draws a row for each entity in rows, 160 px wide cells, under its label", () => {
    const host = commandHost();
    render(() => (
      <WidgetCtx value={host.ctx}>
        <div style={{ width: "328px" }}>
          <Sheet.Section label="Lights" rows={["light.a", "light.b"]} />
        </div>
      </WidgetCtx>
    ));
    expect(screen.getByRole("heading", { name: "Lights" })).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(2);
    const cell = document.querySelector(".glasshome-sheet-row-wrap");
    expect(cell?.getBoundingClientRect().width).toBe(160);
  });

  it("takes entity views as well as ids", () => {
    const host = commandHost();
    function Views() {
      return <Sheet.Section rows={[{ id: "light.a" }, "light.b"] as never} />;
    }
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Views />
      </WidgetCtx>
    ));
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });
});

describe("an entity's row that leaves right after an arrow key", () => {
  it("still sends the level it showed", async () => {
    useFakeTime();
    const host = commandHost();
    const [open, setOpen] = createSignal(true);
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Show when={open()}>
          <Sheet.Section rows={["light.a"]} />
        </Show>
      </WidgetCtx>
    ));
    screen.getByRole("button").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(rowFill().style.getPropertyValue("--widget-fill-value")).toBe("53");
    setOpen(false);
    flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(host.route).toHaveBeenLastCalledWith(
      expect.objectContaining({ command: "level", entityIds: ["light.a"], value: 53 }),
    );
  });
});

describe("a member row's name", () => {
  it("drops the place its own area names, whatever the widget is called", () => {
    const host = commandHost();
    setState((s) => {
      const lamp = s.entities["light.a"];
      if (lamp) lamp.attributes.friendly_name = "Living Room Ceiling";
      s.areas.living = { name: "Living Room" } as never;
      s.entityRegistry["light.a"] = { entity_id: "light.a", area_id: "living" } as never;
    });
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Sheet.Section rows={["light.a"]} />
      </WidgetCtx>
    ));
    flush();
    expect(screen.getByRole("button", { name: /Ceiling/ }).textContent).not.toContain("Living");
    expect(screen.getByRole("button", { name: /Ceiling/ }).textContent).toContain("Ceiling");
    setState((s) => {
      delete s.areas.living;
      delete s.entityRegistry["light.a"];
    });
  });
});

describe("rows from several rooms", () => {
  it("keep the room in their names, since it tells them apart", () => {
    const host = commandHost();
    const place = (id: string, area: string, name: string) =>
      setState((s) => {
        const lamp = s.entities[id];
        if (lamp) lamp.attributes.friendly_name = `${name} Lamp`;
        s.areas[area] = { name } as never;
        s.entityRegistry[id] = { entity_id: id, area_id: area } as never;
      });
    place("light.a", "living", "Living Room");
    place("light.b", "kitchen", "Kitchen");
    render(() => (
      <WidgetCtx value={host.ctx}>
        <Sheet.Section rows={["light.a", "light.b"]} />
      </WidgetCtx>
    ));
    flush();
    expect(screen.getByRole("button", { name: /Living Room Lamp/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Kitchen Lamp/ })).toBeTruthy();
    setState((s) => {
      delete s.areas.living;
      delete s.areas.kitchen;
      delete s.entityRegistry["light.a"];
      delete s.entityRegistry["light.b"];
    });
  });
});

describe("Sheet.Row", () => {
  it("answers a click with no pointer behind it, the way a screen reader activates", () => {
    const tap = vi.fn();
    render(() => <Sheet.Row icon="mdi:lamp" name="Lamp" tap={tap} />);
    screen.getByRole("button", { name: /Lamp/ }).click();
    expect(tap).toHaveBeenCalledOnce();
  });

  it("taps once for a key press", async () => {
    const tap = vi.fn();
    render(() => <Sheet.Row icon="mdi:lamp" name="Lamp" tap={tap} />);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(tap).toHaveBeenCalledOnce();
  });

  it("is a button that reports not pressed until it is active", () => {
    render(() => (
      <>
        <Sheet.Row icon="mdi:blinds" name="Open slats" tap={() => {}} />
        <Sheet.Row icon="mdi:blinds" name="Close slats" active tap={() => {}} />
      </>
    ));
    expect(screen.getByRole("button", { name: /Open slats/ }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(screen.getByRole("button", { name: /Close slats/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("shows its aside at the row's end", () => {
    render(() => <Sheet.Row icon="mdi:lock" name="Door" tap={() => {}} aside={<b>Unlock</b>} />);
    expect(screen.getByText("Unlock")).toBeTruthy();
  });

  it("builds what sits at its end once", () => {
    const built = vi.fn();
    function Key() {
      built();
      return <b>Unlock</b>;
    }
    render(() => <Sheet.Row icon="mdi:lock" name="Door" aside={<Key />} />);
    expect(screen.getByText("Unlock")).toBeTruthy();
    expect(built).toHaveBeenCalledOnce();
  });

  it("cuts a long name before what sits at its end", () => {
    render(() => (
      <div style={{ width: "240px" }}>
        <Sheet.Row
          icon="mdi:speaker"
          name="Living Room Bookshelf Speakers"
          tap={() => {}}
          aside={<b>Unlock</b>}
        />
      </div>
    ));
    const name = screen.getByText("Living Room Bookshelf Speakers").getBoundingClientRect();
    const end = screen.getByText("Unlock").getBoundingClientRect();
    expect(name.width).toBeGreaterThan(60);
    expect(name.right).toBeLessThanOrEqual(end.left);
  });

  it("stays the same row while it gains a slide and loses it again", () => {
    const [level, setLevel] = createSignal<number>();
    const slide = () => {
      const value = level();
      return value === undefined ? undefined : { value, onChange: setLevel };
    };
    render(() => <Sheet.Row icon="mdi:speaker" name="Kitchen" slide={slide()} />);
    const row = rowNamed("Kitchen");
    setLevel(40);
    flush();
    const slider = screen.getByRole("slider", { name: "Kitchen" });
    expect(slider).toBe(row);
    expect(slider.getAttribute("aria-valuenow")).toBe("40");
    setLevel(undefined);
    flush();
    expect(rowNamed("Kitchen")).toBe(row);
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("takes no focus while there is nothing to press", async () => {
    render(() => (
      <>
        <Sheet.Row icon="mdi:speaker" name="Hall" />
        <Sheet.Row icon="mdi:speaker" name="Kitchen" slide={{ value: 40, onChange: () => {} }} />
      </>
    ));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("slider", { name: "Kitchen" }));
  });

  it("fills up from nothing when it switches on", () => {
    const [on, setOn] = createSignal(false);
    render(() => (
      <Sheet.Row
        icon="mdi:lamp"
        name="Lamp"
        active={on()}
        slide={{ value: 40, onChange: () => {} }}
      />
    ));
    expect(onTheMove(rowFill())).toEqual([]);
    setOn(true);
    flush();
    expect(onTheMove(rowFill())).toEqual(["clip-path"]);
  });

  it("follows the finger that slides it, with nothing in between", async () => {
    const [level, setLevel] = createSignal(40);
    render(() => (
      <div style={{ width: "300px" }}>
        <Sheet.Row
          icon="mdi:lamp"
          name="Lamp"
          active
          slide={{ value: level(), onChange: setLevel }}
        />
      </div>
    ));
    const row = screen.getByRole("slider", { name: "Lamp" });
    await mouseOn("move", row, { x: 0.4, y: 0.5 });
    await mouseOn("down", row, { x: 0.4, y: 0.5 });
    await mouseOn("move", row, { x: 0.7, y: 0.5 });
    flush();
    expect(level()).toBe(70);
    expect(onTheMove(rowFill())).toEqual([]);
    await mouseOn("up", row, { x: 0.7, y: 0.5 });
  });
});

describe("Sheet.Facts", () => {
  it("lists readings, with an icon when there is one", () => {
    render(() => (
      <Sheet.Facts
        items={[
          { icon: "mdi:molecule-co2", label: "CO2", value: "640 ppm" },
          { label: "Window", value: "Closed" },
        ]}
      />
    ));
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "CO2640 ppm",
      "WindowClosed",
    ]);
    expect(document.querySelectorAll("[data-icon]")).toHaveLength(1);
  });
});

describe("Widget.Choice", () => {
  it("shows labels for options with no icon and marks the picked one", () => {
    const pick = vi.fn();
    render(() => (
      <Widget.Choice
        label="Mode"
        value="a"
        options={[
          { value: "a", label: "Heat" },
          { value: "b", label: "Cool" },
        ]}
        onChange={pick}
      />
    ));
    expect(screen.getByRole("radiogroup", { name: "Mode" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Cool" }).textContent).toBe("Cool");
    expect(screen.getByRole("radio", { name: "Heat" }).getAttribute("aria-checked")).toBe("true");
  });

  it("marks no option while nothing is picked, and reports a pick", async () => {
    const pick = vi.fn();
    render(() => (
      <Widget.Choice
        label="Effect"
        options={[{ value: "rainbow", label: "Rainbow" }]}
        onChange={pick}
      />
    ));
    const radio = screen.getByRole("radio", { name: "Rainbow" });
    expect(radio.getAttribute("aria-checked")).toBe("false");
    await userEvent.click(radio);
    expect(pick).toHaveBeenCalledWith("rainbow");
  });

  it("draws an option's swatch as the option", () => {
    render(() => (
      <Widget.Choice
        label="White"
        options={[{ value: "warm", label: "Warm", swatch: "hsl(36 100% 79%)" }]}
        onChange={() => {}}
      />
    ));
    const radio = screen.getByRole("radio", { name: "Warm" });
    expect(getComputedStyle(radio).backgroundColor).toBe("rgb(255, 212, 148)");
    expect(radio.textContent).toBe("");
  });

  it("opens as a list past 6 options", () => {
    const effects = Array.from({ length: 7 }, (_, i) => ({ value: `e${i}`, label: `Effect ${i}` }));
    render(() => <Widget.Choice label="Effect" options={effects} onChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Effect" }).getAttribute("aria-haspopup")).toBe(
      "listbox",
    );
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("stays a row at 6 options", () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ value: `e${i}`, label: `Effect ${i}` }));
    render(() => <Widget.Choice label="Effect" options={six} onChange={() => {}} />);
    expect(screen.getAllByRole("radio")).toHaveLength(6);
  });
});

describe("Widget.Action", () => {
  it("keeps focus while disabled, groups with its neighbours and runs a command", async () => {
    const host = commandHost();
    const open = vi.fn();
    function Tile() {
      const stop = useEntityCommand(() => "cover.gate", "stop");
      return (
        <Widget>
          <Widget.Head name="Gate" />
          <Widget.Controls>
            <Widget.Action icon="mdi:arrow-up" aria-label="Open" disabled run={open} />
            <Widget.Action icon="mdi:stop" aria-label="Stop" run={stop} />
          </Widget.Controls>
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
    expect(screen.getByRole("group").children).toHaveLength(2);
    const closed = screen.getByRole("button", { name: "Open" });
    expect(closed.getAttribute("aria-disabled")).toBe("true");
    await mouseOn("click", closed);
    expect(open).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(host.route).toHaveBeenLastCalledWith({
      kind: "cover",
      command: "stop",
      entityIds: ["cover.gate"],
    });
  });

  it("shows its own check mark while a command is done", async () => {
    useFakeTime();
    const host = commandHost();
    function Tile() {
      const go = useEntityCommand(() => "scene.evening", "press");
      return (
        <Widget>
          <Widget.Controls>
            <Widget.Action icon="mdi:play" aria-label="Run" run={go} />
          </Widget.Controls>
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
    const run = () => screen.getByRole("button", { name: "Run" });
    fireEvent.click(run());
    await vi.advanceTimersByTimeAsync(0);
    flush();
    expect(iconOf(run())).toBe("mdi:check");
    await vi.advanceTimersByTimeAsync(1_600);
    flush();
    expect(iconOf(run())).toBe("mdi:play");
  });

  it("announces active as pressed and shows its children as the label", () => {
    render(() => (
      <Widget.Action active run={() => {}}>
        Mute
      </Widget.Action>
    ));
    const mute = screen.getByRole("button", { name: "Mute" });
    expect(mute.getAttribute("aria-pressed")).toBe("true");
    expect(mute.querySelector("[data-icon]")).toBeNull();
  });

  it("shows no check once a toggle ran", async () => {
    useFakeTime();
    render(() => <Widget.Action icon="mdi:pause" aria-label="Play" active run={async () => {}} />);
    const button = screen.getByRole("button", { name: "Play" });
    fireEvent.click(button);
    await vi.advanceTimersByTimeAsync(0);
    expect(iconOf(button)).toBe("mdi:pause");
    expect(button.hasAttribute("data-confirmed")).toBe(false);
  });

  it("leaves aria-pressed off when active is not given", () => {
    render(() => <Widget.Action icon="mdi:play" aria-label="Go" run={() => {}} />);
    expect(screen.getByRole("button", { name: "Go" }).hasAttribute("aria-pressed")).toBe(false);
  });
});
