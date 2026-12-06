import { setState } from "@glasshome/sync-layer/guest";
import { render } from "@solidjs/testing-library";
import type { Accessor } from "solid-js";
import { flush } from "solid-js";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import { useEntities } from "../../src/data";
import type { EntityView } from "../../src/framework/types";

const NOW = "2026-12-06T00:00:00.000Z";
const SEEDED = ["switch.kettle", "input_boolean.guest", "sensor.hall"];

function seed() {
  setState((s) => {
    for (const id of SEEDED)
      s.entities[id] = {
        entity_id: id,
        state: "on",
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
    for (const id of SEEDED) delete s.entities[id];
  });
  flush();
});

function listed(kind: "switch" | "sensor") {
  function Probe() {
    const found = useEntities({ kind });
    return (
      <output data-testid="ids">
        {found()
          .map((e) => e.id)
          .join(",")}
      </output>
    );
  }
  return render(() => <Probe />).getByTestId("ids").textContent;
}

describe("useEntities({ kind })", () => {
  it("lists helpers under their kind, sorted by id", () => {
    seed();
    expect(listed("switch")).toBe("input_boolean.guest,switch.kettle");
    expect(listed("sensor")).toBe("sensor.hall");
  });
});

function typeChecks() {
  expectTypeOf(useEntities({ kind: "sensor" })).toEqualTypeOf<
    Accessor<readonly EntityView<"sensor">[]>
  >();
}
void typeChecks;
