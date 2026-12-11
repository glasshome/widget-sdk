import { describe, expectTypeOf, test } from "bun:test";
import type { DeviceClassOf, Kind, StateOf } from "@glasshome/widget-contract";
import type { SdkKey } from "../../locales/compiled/en";
import { BINARY_SENSOR_CLASS_KEYS, STATE_KEYS } from "./state-words";

describe("the state word table covers the contract", () => {
  test("every kind with a state list has a word for each state", () => {
    expectTypeOf(STATE_KEYS.lock).toEqualTypeOf<{ readonly [S in StateOf<"lock">]: SdkKey }>();
    expectTypeOf(STATE_KEYS.weather).toEqualTypeOf<{
      readonly [S in StateOf<"weather">]: SdkKey;
    }>();
    expectTypeOf(STATE_KEYS.sensor).toEqualTypeOf<null>();
  });

  test("every binary_sensor class has an on and an off word", () => {
    expectTypeOf<keyof typeof BINARY_SENSOR_CLASS_KEYS>().toEqualTypeOf<
      DeviceClassOf<"binary_sensor">
    >();
    expectTypeOf<keyof typeof STATE_KEYS>().toEqualTypeOf<Kind>();
  });
});
