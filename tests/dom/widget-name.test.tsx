import { setState } from "@glasshome/sync-layer/guest";
import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { defineWidget } from "../../src/define-widget";
import { readDefinition } from "../../src/host";
import { field } from "../../src/framework/config";
import { Widget } from "../../src/framework/core/Widget";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { useWidget, type WidgetHandle } from "../../src/framework/hooks/use-widget";
import { Cell } from "./harness/cell";

const NOW = "2026-12-06T00:00:00.000Z";
const LIGHTS = { "light.a": "Lamp A", "light.b": "Lamp B" };

function seed() {
  setState((s) => {
    for (const [id, friendly] of Object.entries(LIGHTS)) {
      s.entities[id] = {
        entity_id: id,
        state: "off",
        attributes: { friendly_name: friendly },
        last_changed: NOW,
        last_updated: NOW,
        context: { id: "c", parent_id: null, user_id: null },
      };
    }
  });
  flush();
}

afterEach(() => {
  setState((s) => {
    for (const id of Object.keys(LIGHTS)) delete s.entities[id];
    delete s.areas.kitchen;
  });
  flush();
});

function mount(
  hostName: () => string | null,
  lights: string[] = [],
  empty = false,
  config: Record<string, unknown> = {},
  settings: Record<string, unknown> = { lights: field.entities("light") },
  over: { bundleName?: string; manifestName?: () => string } = { bundleName: "Porch" },
) {
  let widget: WidgetHandle | undefined;
  const definition = readDefinition(
    defineWidget({
      manifest: { name: over.bundleName, minSize: { w: 1, h: 1 }, maxSize: { w: 4, h: 4 } },
      settings: settings as never,
      component: () => {
        widget = useWidget();
        return (
          <Widget empty={empty ? undefined : false}>
            <Widget.Head />
          </Widget>
        );
      },
    }),
  );
  const Component = definition.component;
  const host: HostWidgetContext = {
    ...STANDALONE_HOST,
    name: hostName,
    ...(over.manifestName ? { manifestName: over.manifestName } : {}),
  };
  render(() => (
    <WidgetCtx value={host}>
      <Cell>
        <Component config={{ lights, ...config } as never} />
      </Cell>
    </WidgetCtx>
  ));
  if (!widget) throw new Error("the widget did not mount");
  return {
    widget,
    head: () => document.querySelector(".glasshome-widget-head")?.textContent ?? "",
  };
}

describe("the widget name", () => {
  it("shows the name dash holds in the Head and on the handle", () => {
    const { widget, head } = mount(() => "Porch lights");

    expect(head()).toContain("Porch lights");
    expect(widget.name()).toBe("Porch lights");
  });

  it("falls back to the published manifest's name the host holds, over the bundle's or without one", () => {
    for (const bundleName of ["Porch", undefined]) {
      const { widget, head } = mount(() => null, [], false, {}, undefined, {
        bundleName,
        manifestName: () => "Front porch",
      });
      expect(head()).toContain("Front porch");
      expect(widget.name()).toBe("Front porch");
      document.body.innerHTML = "";
    }
  });

  it("falls back to the manifest name when the host has none or an empty one", () => {
    for (const none of [null, ""]) {
      const { widget, head } = mount(() => none);
      expect(head()).toContain("Porch");
      expect(widget.name()).toBe("Porch");
      document.body.innerHTML = "";
    }
  });

  it("falls back to the one entity its first field holds, then the manifest name", () => {
    seed();
    const named = mount(() => null, ["light.a"]);
    expect(named.head()).toContain("Lamp A");
    expect(named.widget.name()).toBe("Lamp A");
    document.body.innerHTML = "";

    expect(mount(() => null, ["light.a", "light.b"]).widget.name()).toBe("Porch");
    document.body.innerHTML = "";
    expect(mount(() => null, []).widget.name()).toBe("Porch");
  });

  it("falls back to the area an area field names", () => {
    setState((s) => {
      s.areas.kitchen = {
        id: "kitchen",
        name: "Kitchen",
        normalized_name: "kitchen",
        created_at: NOW,
        modified_at: NOW,
        aliases: [],
        floor_id: null,
        humidity_entity_id: null,
        icon: null,
        labels: [],
        picture: null,
        temperature_entity_id: null,
      };
    });
    flush();
    const { widget } = mount(
      () => null,
      [],
      false,
      { areaId: "kitchen" },
      { areaId: field.area() },
    );
    expect(widget.name()).toBe("Kitchen");
    expect(
      mount(
        () => "Porch lights",
        [],
        false,
        { areaId: "kitchen" },
        { areaId: field.area() },
      ).widget.name(),
    ).toBe("Porch lights");
  });

  it("names the empty state with the host name", () => {
    mount(() => "Porch lights", [], true);

    expect(document.querySelector("h3")?.textContent).toBe("Porch lights");
  });

  it("follows a rename without a remount", () => {
    const [name, setName] = createSignal<string | null>("Porch lights");
    const { widget, head } = mount(name);
    const before = document.querySelector(".glasshome-widget-name");

    setName("Back door");
    flush();

    expect(head()).toContain("Back door");
    expect(widget.name()).toBe("Back door");
    expect(document.querySelector(".glasshome-widget-name")).toBe(before);
  });
});
