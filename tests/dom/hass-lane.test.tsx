import { setState } from "@glasshome/sync-layer/guest";
import { type CapabilityGrant, matchesCapability } from "@glasshome/widget-contract";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { field } from "../../src/framework/config";
import {
  type ReactiveWidgetContext,
  WidgetCtx,
} from "../../src/framework/hooks/use-widget-context";
import { useEntity } from "../../src/data";
import { type Hass, hassField, useHass } from "../../src/hass";

const HASS_URL = "http://ha.test:8123";
const NOW = "2026-12-06T00:00:00.000Z";

function seedKitchen() {
  setState((s) => {
    s.hassUrl = HASS_URL;
    s.entities["light.kitchen"] = {
      entity_id: "light.kitchen",
      state: "on",
      attributes: { supported_color_modes: ["hs"] },
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
  });
  flush();
}

/** The host's routed call: it checks the widget's grants before the spy is reached. */
function hostCall(grants: readonly CapabilityGrant[], spy: (...args: unknown[]) => unknown) {
  const call: ReactiveWidgetContext["callService"] = (domain, service, data, target, options) => {
    const ids = target?.entity_id;
    const entityIds = Array.isArray(ids) ? ids : typeof ids === "string" ? [ids] : [];
    if (!matchesCapability(grants, { domain, service, entityIds })) {
      return Promise.reject(Object.assign(new Error("refused"), { kind: "refused" }));
    }
    return Promise.resolve(spy(domain, service, data, target, options));
  };
  return call;
}

function mountHass(ctx: ReactiveWidgetContext): Hass {
  let hass: Hass | undefined;
  function Probe() {
    hass = useHass();
    return null;
  }
  render(() => (
    <WidgetCtx value={ctx}>
      <Probe />
    </WidgetCtx>
  ));
  if (!hass) throw new Error("useHass never ran");
  return hass;
}

afterEach(() => {
  setState((s) => {
    delete s.entities["light.kitchen"];
    s.hassUrl = null;
  });
  flush();
});

describe("widget-sdk/hass", () => {
  it("calls a granted service through the host's routed call", async () => {
    const spy = vi.fn();
    const hass = mountHass({
      updateConfig: () => {},
      callService: hostCall(
        [{ domain: "script", access: "control", entities: ["script.night"] }],
        spy,
      ),
    });
    await hass.callService("script", "turn_on", {}, { entity_id: "script.night" });
    expect(spy).toHaveBeenCalledWith(
      "script",
      "turn_on",
      {},
      { entity_id: "script.night" },
      undefined,
    );
  });

  it("refuses a service the grants do not name", async () => {
    const hass = mountHass({
      updateConfig: () => {},
      callService: hostCall([{ domain: "script", access: "control" }], vi.fn()),
    });
    await expect(
      hass.callService("automation", "trigger", {}, { entity_id: "automation.a" }),
    ).rejects.toMatchObject({ name: "ServiceCallError", kind: "refused" });
  });

  it("reports a host with no Home Assistant as unsupported", async () => {
    const hass = mountHass({
      updateConfig: () => {},
      callService: () =>
        Promise.reject(Object.assign(new Error("no home"), { kind: "unsupported" })),
    });
    await expect(hass.callService("script", "turn_on", {})).rejects.toMatchObject({
      name: "ServiceCallError",
      kind: "unsupported",
    });
  });

  it("refuses every call outside a host", async () => {
    const hass = mountHass({ updateConfig: () => {} });
    await expect(hass.callService("script", "turn_on", {})).rejects.toMatchObject({
      name: "ServiceCallError",
      kind: "refused",
    });
  });

  it("reads an entity's raw view and resolves a media path", () => {
    seedKitchen();
    function Probe() {
      const hass = useHass();
      const kitchen = useEntity(() => "light.kitchen");
      return (
        <>
          <output data-testid="modes">
            {JSON.stringify(hass.raw(kitchen())?.attributes.supported_color_modes)}
          </output>
          <output data-testid="media">{hass.mediaUrl("/api/image/a.png")}</output>
        </>
      );
    }
    const view = render(() => (
      <WidgetCtx value={{ updateConfig: () => {} }}>
        <Probe />
      </WidgetCtx>
    ));
    expect(view.getByTestId("modes").textContent).toBe(JSON.stringify(["hs"]));
    expect(view.getByTestId("media").textContent).toBe(`${HASS_URL}/api/image/a.png`);
  });

  it("field takes a kind; hassField takes any domain word", () => {
    // @ts-expect-error script is not a Kind
    field.entity("script");
    expect(hassField.entity("script").parse(["script.night"])).toEqual(["script.night"]);
    expect(hassField.entities("automation").parse(undefined)).toEqual([]);
  });
});
