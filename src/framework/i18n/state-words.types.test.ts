import { describe, expectTypeOf, test } from "bun:test";
import type { StateWordKey, UnwordedStates } from "./state-words";

describe("the SDK catalog covers the contract", () => {
  test("every listed state and every binary_sensor class has a word", () => {
    expectTypeOf<UnwordedStates>().toBeNever();
  });

  test("a kind with no state list asks for no word", () => {
    expectTypeOf<Extract<StateWordKey, `sdk.state.sensor.${string}`>>().toBeNever();
    expectTypeOf<"sdk.state.lock.jammed">().toExtend<StateWordKey>();
    expectTypeOf<"sdk.state.binary_sensor.door.on">().toExtend<StateWordKey>();
  });
});
