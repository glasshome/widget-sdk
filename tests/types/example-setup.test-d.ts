import { expectTypeOf, test } from "vitest";
import type { WidgetExample } from "../../src/index";

test("an example sets the time and device states of its preview", () => {
  const garage: WidgetExample<{ areaId: string }> = {
    label: "Garage at night",
    size: { w: 3, h: 3 },
    at: "2026-06-21T23:00:00Z",
    state: { "cover.garage_door": "open", "light.garage_ceiling": "on" },
    config: { areaId: "garage" },
  };
  expectTypeOf(garage.state).toEqualTypeOf<Record<string, string> | undefined>();
  expectTypeOf(garage.at).toEqualTypeOf<string | undefined>();
  // @ts-expect-error a state is a word, never a number
  const wrong: WidgetExample = { size: { w: 1, h: 1 }, config: {}, state: { "light.x": 1 } };
  void wrong;
});
