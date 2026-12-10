import { expect, expectTypeOf, test } from "bun:test";
import type { AreaView, ConnectionState, HomeFacts } from "../data";
import { useHome } from "../data";
import type { EntityView } from "./types";

function typeChecks() {
  expectTypeOf<ReturnType<ReturnType<typeof useHome>>>().toEqualTypeOf<HomeFacts>();
  expectTypeOf<HomeFacts>().toMatchTypeOf<{
    timeZone: string;
    units: { length: string; mass: string; temperature: string; volume: string };
    currency: string;
    country: string | null;
  }>();
  expectTypeOf<HomeFacts>().not.toHaveProperty("language");
  expectTypeOf<HomeFacts["connection"]>().toEqualTypeOf<ConnectionState>();
  expectTypeOf<HomeFacts["daylight"]>().toEqualTypeOf<{
    phase: "day" | "dusk" | "night" | "dawn";
    progress?: number;
  }>();
  expectTypeOf<HomeFacts["area"]>().returns.toEqualTypeOf<AreaView | undefined>();
  expectTypeOf<AreaView>().not.toHaveProperty("createdAt");
  expectTypeOf<EntityView>().toEqualTypeOf<import("@glasshome/sync-layer").EntityView>();
  expectTypeOf<EntityView["friendlyName"]>().toEqualTypeOf<string>();
}

test("the home's facts and the one entity view hold their types", () => {
  expect(typeof typeChecks).toBe("function");
});
