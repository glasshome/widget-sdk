import type { Command } from "@glasshome/widget-contract";
import { expectTypeOf, test } from "bun:test";
import type { Accessor } from "solid-js";
import { CONTROLS, type ControlRow } from "../commands/table";
import type { EntityView } from "../types";
import { useEntityCommand } from "./use-entity-command";

test("a target admits the words every kind in it takes", () => {
  const typesOnly = (
    lockView: EntityView<"lock">,
    lamps: Accessor<readonly EntityView<"light">[]>,
    mixed: Accessor<readonly EntityView<"light" | "switch">[]>,
    scope: Accessor<readonly EntityView[]>,
  ) => {
    // @ts-expect-error a lock has no level
    useEntityCommand(() => lockView, "level");
    // @ts-expect-error there is no tap word
    useEntityCommand(() => "light.a", "tap");
    expectTypeOf(useEntityCommand(lamps, "effect").run)
      .parameter(0)
      .toEqualTypeOf<string | undefined>();
    useEntityCommand(mixed, "power");
    // @ts-expect-error a switch has no level
    useEntityCommand(mixed, "level");
    expectTypeOf(useEntityCommand(scope, "effect").run)
      .parameter(0)
      .toEqualTypeOf<string | undefined>();
    expectTypeOf(useEntityCommand(() => "climate.hall", "setpoint").value).toEqualTypeOf<
      Accessor<number | { low: number; high: number } | undefined>
    >();
  };
  expectTypeOf(typesOnly).toBeFunction();
});

test("every command word has a control row", () => {
  expectTypeOf(CONTROLS.arm).toEqualTypeOf<null>();
  const { power: _, ...withoutPower } = CONTROLS;
  // @ts-expect-error a word without a row fails compile
  void (withoutPower satisfies Record<Command, ControlRow | null>);
});
