import { expect, test } from "bun:test";
import { createRoot } from "solid-js";
import type { EntityView } from "../types";
import { calculateLightGroup as calculate } from "./entity-aggregation";

// Its words read the widget's context, and Solid 2 refuses a context read with no owner.
const calculateLightGroup: typeof calculate = (...args) =>
  createRoot((dispose) => {
    const result = calculate(...args);
    dispose();
    return result;
  });

function light(fields: Partial<EntityView>, state = "on"): EntityView {
  return {
    id: "light.test",
    kind: "light",
    state,
    reach: "online",
    on: state === "on",
    lastChanged: new Date(0),
    lastUpdated: new Date(0),
    ...fields,
  } as EntityView;
}

function parseRgb(color: string): [number, number, number] {
  const m = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  if (!m) throw new Error(`not an rgb() string: ${color}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

// Regression: a coloured light used to fall through to the warm default, so it rendered amber.
test("a violet light is blue-dominant, not the warm default", () => {
  const violet = calculateLightGroup([light({ level: 80, color: { h: 265, s: 66 } })]);
  const [r, g, b] = parseRgb(violet.color);
  expect(b).toBeGreaterThan(g);
  expect(r).toBeGreaterThan(g);
});

test("a teal light is green/blue-dominant", () => {
  const teal = calculateLightGroup([light({ level: 78, color: { h: 172, s: 79 } })]);
  const [r, g, b] = parseRgb(teal.color);
  expect(g).toBeGreaterThan(r);
  expect(b).toBeGreaterThan(r);
});

test("a full red light reads red", () => {
  const c = calculateLightGroup([light({ level: 100, color: { h: 0, s: 100 } })]);
  expect(parseRgb(c.color)).toEqual([255, 0, 0]);
});

test("group averages a red light in with a blue one", () => {
  const group = calculateLightGroup([
    light({ level: 100, color: { h: 0, s: 100 } }),
    light({ level: 100, color: { h: 240, s: 100 } }),
  ]);
  const [r, g, b] = parseRgb(group.color);
  expect(r).toBeGreaterThan(0);
  expect(b).toBeGreaterThan(0);
  expect(g).toBeLessThan(r);
});

// Regression: on/off-only lights have no level while on. They are at full output, so they read 100%, never 0%.
test("an on/off light with no level reads 100%", () => {
  const r = calculateLightGroup([light({})]);
  expect(r.isOn).toBe(true);
  expect(r.brightnessPercent).toBe(100);
});

test("off light reads 0%", () => {
  expect(calculateLightGroup([light({}, "off")]).brightnessPercent).toBe(0);
});

test("group of on/off lights reads 100% and keeps its color", () => {
  const amber = { h: 39, s: 61 };
  const one = calculateLightGroup([light({ color: amber })]);
  const r = calculateLightGroup([light({ color: amber }), light({ color: amber })]);
  expect(r.brightnessPercent).toBe(100);
  expect(r.color).toBe(one.color);
});

test("group averages an on/off light (100%) with a dimmable one", () => {
  const r = calculateLightGroup([light({}), light({ level: 20 })]);
  expect(r.brightnessPercent).toBe(60);
});
