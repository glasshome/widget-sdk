import { STANDALONE_HOST } from "../../../src/framework/hooks/standalone-host";
import { setState } from "@glasshome/sync-layer/guest";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { onTestFinished, vi } from "vitest";
import { type HostWidgetContext, WidgetCtx } from "../../../src/framework/hooks/use-widget-context";

const NOW = "2026-12-06T00:00:00.000Z";
const BRIGHTNESS_FULL = 255;

export const HARNESS_DEADLINE_MS = 2_000;

type Seed = { state: string; attributes?: Record<string, unknown> };

const SEEDS: Record<string, Seed> = {
  "light.a": {
    state: "on",
    attributes: { brightness: 128, supported_color_modes: ["brightness"] },
  },
  "light.b": { state: "off", attributes: { supported_color_modes: ["brightness"] } },
  "switch.b": { state: "off" },
  "input_boolean.c": { state: "off" },
  "lock.door": { state: "locked" },
  "media_player.den": { state: "paused", attributes: { supported_features: 16384 | 1 } },
  "scene.evening": { state: "2026-12-06T00:00:00+00:00" },
  "climate.hall": {
    state: "heat",
    attributes: { temperature: 21, min_temp: 7, max_temp: 30, target_temp_step: 0.5 },
  },
  "climate.band": {
    state: "heat_cool",
    attributes: {
      target_temp_low: 19,
      target_temp_high: 23,
      min_temp: 7,
      max_temp: 30,
      target_temp_step: 0.5,
    },
  },
  "cover.gate": { state: "open", attributes: { supported_features: 15, current_position: 40 } },
  "cover.porch": { state: "closed", attributes: { supported_features: 15, current_position: 0 } },
};

function write(id: string, seed: Seed) {
  setState((s) => {
    s.entities[id] = {
      entity_id: id,
      state: seed.state,
      attributes: seed.attributes ?? {},
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
  });
  flush();
}

/** The host's command door over a seeded home: `route` sees each command, `failNext` fails the next one, `report` is the home answering. */
export function commandHost() {
  for (const [id, seed] of Object.entries(SEEDS)) write(id, seed);
  const reported = new Set(Object.keys(SEEDS));
  onTestFinished(() => {
    setState((s) => {
      for (const id of reported) delete s.entities[id];
    });
    flush();
  });
  let failing = false;
  const route = vi.fn<NonNullable<HostWidgetContext["runCommand"]>>(async () => {
    if (failing) {
      failing = false;
      throw Object.assign(new Error("failed"), { kind: "failed" });
    }
    return { deadlineMs: HARNESS_DEADLINE_MS };
  });
  const ctx: HostWidgetContext = { ...STANDALONE_HOST, updateConfig: () => {}, runCommand: route };
  return {
    ctx,
    route,
    failNext: () => {
      failing = true;
    },
    report(id: string, fields: { level?: number; state?: string; members?: string[] }) {
      reported.add(id);
      const seed = SEEDS[id] ?? { state: "on" };
      const attributes = { ...seed.attributes };
      if (fields.level !== undefined)
        attributes.brightness = (fields.level / 100) * BRIGHTNESS_FULL;
      if (fields.members) attributes.group_members = fields.members;
      write(id, { state: fields.state ?? seed.state, attributes });
    },
  };
}

/** Runs `make` in a component under `ctx`, as a widget's setup does, and returns what it made. */
export function inWidget<T>(ctx: HostWidgetContext | null, make: () => T): T {
  let made: { value: T } | undefined;
  function Probe() {
    made = { value: make() };
    return null;
  }
  render(() => (
    <WidgetCtx value={ctx}>
      <Probe />
    </WidgetCtx>
  ));
  if (!made) throw new Error("the probe never ran");
  return made.value;
}
