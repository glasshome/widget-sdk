import { setState } from "@glasshome/sync-layer/guest";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import { useEntity } from "../../src/data";
import type { EntityView } from "../../src/framework/types";

const NOW = "2026-12-06T00:00:00.000Z";

const SEEDED: Record<string, string> = {
  "climate.hall": "heat",
  "cover.gate": "opening",
  "light.porch": "unavailable",
  "media_player.den": "paused",
  "media_player.tv": "standby",
  "lock.door": "locked",
  "sensor.attic": "unknown",
};

function seed() {
  setState((s) => {
    for (const [id, state] of Object.entries(SEEDED)) {
      s.entities[id] = {
        entity_id: id,
        state,
        attributes: {},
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
    for (const id of Object.keys(SEEDED)) delete s.entities[id];
  });
  flush();
});

function shown(ids: readonly string[]) {
  function Probe() {
    const views = ids.map((id) => useEntity(() => id));
    return (
      <output data-testid="views">
        {JSON.stringify(
          views.map((view) => {
            const e = view();
            return e && { on: e.on, state: e.state, reach: e.reach, kind: e.kind };
          }),
        )}
      </output>
    );
  }
  const view = render(() => <Probe />);
  return JSON.parse(view.getByTestId("views").textContent ?? "[]") as {
    on: boolean;
    state: string | null;
    reach: string;
    kind: string;
  }[];
}

describe("entity facts are view fields", () => {
  it("on reads each kind's meaning and is false while unreachable", () => {
    seed();
    const ids = [
      "climate.hall",
      "cover.gate",
      "light.porch",
      "media_player.den",
      "media_player.tv",
      "lock.door",
    ];
    expect(shown(ids).map((e) => e.on)).toEqual([true, true, false, true, false, true]);
  });

  it("a view with no reading has a null state and says whether it can be reached", () => {
    seed();
    const [porch, attic] = shown(["light.porch", "sensor.attic"]);
    expect([porch?.state, porch?.reach, porch?.kind]).toEqual([null, "offline", "light"]);
    expect([attic?.state, attic?.reach]).toEqual([null, "online"]);
  });

  it("the view's types follow its kind", () => {
    const lamp = { state: "on", reach: "online", kind: "light" } as EntityView<"light">;
    if (lamp.state !== null) expectTypeOf(lamp.state).toEqualTypeOf<"on" | "off">();
    expectTypeOf(lamp.reach).toEqualTypeOf<"online" | "asleep" | "offline">();
    expectTypeOf(lamp.kind).toEqualTypeOf<"light">();
    expectTypeOf<EntityView>().not.toHaveProperty("live");
    expectTypeOf<EntityView>().not.toHaveProperty("domain");
  });
});
