import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { useFakeTime } from "@glasshome/ui/testing";
import { COMMANDS } from "@glasshome/widget-contract";
import { createEffect, createRoot, createSignal, flush, onCleanup } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { commandHost, HARNESS_DEADLINE_MS, inWidget } from "./harness/command-host";
import { useEntities } from "../../src/data";
import { holdCommand, useEntityCommand } from "../../src/framework/hooks/use-entity-command";

describe("useEntityCommand(target, command)", () => {
  it("sends one command per kind, in target order, to the routed door", async () => {
    useFakeTime();
    const host = commandHost();
    const { level, mixed } = inWidget(host.ctx, () => {
      const lights = useEntities(() => ["light.a", "light.b"]);
      return {
        level: useEntityCommand(lights, "level"),
        mixed: useEntityCommand(() => ["light.a", "switch.b", "input_boolean.c"], "power"),
      };
    });
    const dimmed = level.run(40);
    await vi.advanceTimersByTimeAsync(0);
    host.report("light.a", { level: 40 });
    await dimmed;
    expect(host.route).toHaveBeenCalledWith({
      kind: "light",
      command: "level",
      entityIds: ["light.a", "light.b"],
      value: 40,
    });
    const allOn = mixed.run(true);
    await vi.advanceTimersByTimeAsync(0);
    host.report("switch.b", { state: "on" });
    await allOn;
    expect(host.route.mock.calls.slice(-2).map(([rpc]) => rpc)).toEqual([
      { kind: "light", command: "power", entityIds: ["light.a"], value: true },
      { kind: "switch", command: "power", entityIds: ["switch.b", "input_boolean.c"], value: true },
    ]);
  });

  it("refuses before any call when a kind lacks the word or an id has no kind", async () => {
    const host = commandHost();
    const [lockPower, automation, bare] = inWidget(host.ctx, () => [
      useEntityCommand(() => ["light.a", "lock.door"], "power"),
      useEntityCommand(() => "automation.morning", "press"),
      useEntityCommand(() => "lamp", "power"),
    ]);
    await expect(lockPower.run(true)).rejects.toMatchObject({
      name: "ServiceCallError",
      kind: "refused",
    });
    await expect(automation.run()).rejects.toMatchObject({ kind: "refused" });
    await expect(bare.run(true)).rejects.toMatchObject({ kind: "refused" });
    expect(host.route).not.toHaveBeenCalled();
  });

  it("reads the field named like the word, power from on, and toggles from it", async () => {
    useFakeTime();
    const host = commandHost();
    const { lamp, playing, repeat, next } = inWidget(host.ctx, () => ({
      lamp: useEntityCommand(() => "light.a", "power"),
      playing: useEntityCommand(() => "media_player.den", "playing"),
      repeat: useEntityCommand(() => "media_player.den", "repeat"),
      next: useEntityCommand(() => "media_player.den", "next"),
    }));
    expect(lamp.value()).toBe(true);
    expect(lamp.command).toBe("power");
    const off = lamp.run(!lamp.value());
    await vi.advanceTimersByTimeAsync(0);
    host.report("light.a", { state: "off" });
    await off;
    expect(host.route).toHaveBeenLastCalledWith({
      kind: "light",
      command: "power",
      entityIds: ["light.a"],
      value: false,
    });
    expect(playing.value()).toBe(false);
    const repeating = repeat.run("all").catch(() => {});
    await vi.advanceTimersByTimeAsync(HARNESS_DEADLINE_MS);
    await repeating;
    expect(host.route).toHaveBeenLastCalledWith({
      kind: "media_player",
      command: "repeat",
      entityIds: ["media_player.den"],
      value: "all",
    });
    expect(next.value()).toBeUndefined();
    await next.run();
    expect(next.busy()).toBe(false);
  });

  it("marks a press done for a moment after it runs", async () => {
    useFakeTime();
    const host = commandHost();
    const press = inWidget(host.ctx, () => useEntityCommand(() => "scene.evening", "press"));
    await press.run();
    expect(press.done()).toBe(true);
    expect(press.done("scene.evening")).toBe(true);
    expect(press.done("scene.other")).toBe(false);
    await vi.advanceTimersByTimeAsync(1_600);
    expect(press.done()).toBe(false);
  });

  it("settles within the word's tolerance, and past the host's deadline rejects and shows the report", async () => {
    useFakeTime();
    const host = commandHost();
    const dim = inWidget(host.ctx, () => useEntityCommand(() => "light.a", "level"));
    const near = dim.run(40);
    flush();
    expect(dim.value()).toBe(40);
    expect(dim.busy()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    host.report("light.a", { level: 40 + COMMANDS.level.tolerance });
    await near;
    flush();
    expect(dim.busy()).toBe(false);
    const stuck = dim.run(80);
    const seen = stuck.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(HARNESS_DEADLINE_MS);
    expect(await seen).toMatchObject({ name: "ServiceCallError", kind: "timeout" });
    flush();
    expect(dim.value()).toBe(40 + COMMANDS.level.tolerance);
  });

  it("waits for a change when the reading before the send was already within tolerance", async () => {
    useFakeTime();
    const host = commandHost();
    const dim = inWidget(host.ctx, () => useEntityCommand(() => "light.a", "level"));
    const before = dim.value() ?? 0;
    const nudged = dim.run(before + COMMANDS.level.tolerance);
    await vi.advanceTimersByTimeAsync(0);
    host.report("light.a", { level: before });
    await vi.advanceTimersByTimeAsync(0);
    expect(dim.busy()).toBe(true);
    host.report("light.a", { level: before + COMMANDS.level.tolerance });
    await nudged;
    expect(dim.busy()).toBe(false);
  });

  it("resolves at the deadline when a device that ignores a nudge still reads within tolerance", async () => {
    useFakeTime();
    const host = commandHost();
    const dim = inWidget(host.ctx, () => useEntityCommand(() => "light.a", "level"));
    const before = dim.value() ?? 0;
    const nudged = dim.run(before + COMMANDS.level.tolerance);
    await vi.advanceTimersByTimeAsync(0);
    host.report("light.a", { level: before });
    await vi.advanceTimersByTimeAsync(HARNESS_DEADLINE_MS);
    await nudged;
    flush();
    expect(dim.busy()).toBe(false);
    expect(dim.value()).toBe(before);
  });

  it("judges a group on a member that has to move, not one already at the value", async () => {
    useFakeTime();
    const host = commandHost();
    const lights = inWidget(host.ctx, () =>
      useEntityCommand(() => ["light.b", "light.a"], "power"),
    );
    const off = lights.run(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(lights.busy()).toBe(true);
    host.report("light.a", { state: "off" });
    await off;
    expect(lights.busy()).toBe(false);
  });

  it("runs nothing on an empty target", async () => {
    const host = commandHost();
    const none = inWidget(host.ctx, () => useEntityCommand(() => [], "press"));
    await none.run();
    expect(host.route).not.toHaveBeenCalled();
    expect(none.done()).toBe(false);
  });

  it("settles a cover on its way to the value sent", async () => {
    useFakeTime();
    const host = commandHost();
    const open = inWidget(host.ctx, () => useEntityCommand(() => "cover.porch", "open"));
    const opening = open.run(true);
    await vi.advanceTimersByTimeAsync(0);
    host.report("cover.porch", { state: "opening" });
    await opening;
    expect(open.busy()).toBe(false);
  });

  it("rejects as failed when the door fails the call, and refuses with no door", async () => {
    const host = commandHost();
    const routed = inWidget(host.ctx, () => useEntityCommand(() => "light.a", "power"));
    host.failNext();
    await expect(routed.run(true)).rejects.toMatchObject({
      name: "ServiceCallError",
      kind: "failed",
    });
    const doorless = inWidget({ ...STANDALONE_HOST, updateConfig: () => {} }, () =>
      useEntityCommand(() => "light.a", "power"),
    );
    await expect(doorless.run(true)).rejects.toMatchObject({
      name: "ServiceCallError",
      kind: "refused",
    });
  });

  it("throws outside a widget", () => {
    expect(() =>
      createRoot((dispose) => {
        onCleanup(dispose);
        return useEntityCommand(() => "light.a", "power");
      }),
    ).toThrow("useEntityCommand must be used within a Widget component");
  });
});

describe("a drag that ends", () => {
  it("is on its way from the moment the finger lets go until the home answers", async () => {
    useFakeTime();
    const host = commandHost();
    const moves: boolean[] = [];
    const dim = inWidget(host.ctx, () => {
      const level = useEntityCommand(() => "light.a", "level");
      createEffect(
        () => level.dragging() || level.busy(),
        (now, before) => {
          if (now !== before) moves.push(now);
        },
      );
      return level;
    });
    holdCommand(dim, 40);
    flush();
    const sent = dim.run(40);
    await vi.advanceTimersByTimeAsync(0);
    expect(moves).toEqual([false, true]);

    host.report("light.a", { level: 40 });
    await sent;
    flush();
    expect(moves).toEqual([false, true, false]);
  });

  it("on a device that has gone shows nothing and waits for nothing", async () => {
    const host = commandHost();
    const [id, setId] = createSignal<string[]>(["light.a"]);
    const dim = inWidget(host.ctx, () => useEntityCommand(id, "level"));
    holdCommand(dim, 40);
    setId([]);
    flush();
    await dim.run(40);
    flush();
    expect([dim.value(), dim.busy(), dim.dragging()]).toEqual([undefined, false, false]);
  });
});

describe("the members word", () => {
  const DEN = "media_player.den";
  const BATH = "media_player.bath";
  const HALL = "media_player.hall";

  function mount() {
    useFakeTime();
    const host = commandHost();
    return { host, link: inWidget(host.ctx, () => useEntityCommand(() => DEN, "members")) };
  }

  it("shows the players sent and settles once the home reports them, in any order", async () => {
    const { host, link } = mount();
    const linked = link.run([DEN, BATH]);
    flush();
    expect(link.value()).toEqual([DEN, BATH]);
    await vi.advanceTimersByTimeAsync(0);
    host.report(DEN, { members: [BATH, DEN] });
    await linked;
    flush();
    expect(link.busy()).toBe(false);
    expect(link.value()).toEqual([BATH, DEN]);
  });

  it("waits until everyone named plays along", async () => {
    const { host, link } = mount();
    const linked = link.run([DEN, BATH, HALL]);
    await vi.advanceTimersByTimeAsync(0);
    host.report(DEN, { members: [DEN, BATH] });
    await vi.advanceTimersByTimeAsync(0);
    expect(link.busy()).toBe(true);
    host.report(DEN, { members: [DEN, BATH, HALL] });
    await linked;
    expect(link.busy()).toBe(false);
  });

  it("waits until everyone left out has gone", async () => {
    const { host, link } = mount();
    host.report(DEN, { members: [DEN, BATH, HALL] });
    const linked = link.run([DEN, HALL]);
    await vi.advanceTimersByTimeAsync(0);
    expect(link.busy()).toBe(true);
    host.report(DEN, { members: [DEN, HALL] });
    await linked;
    expect(link.busy()).toBe(false);
  });

  it("names the target too when the list leaves it out", async () => {
    const { host, link } = mount();
    const linked = link.run([BATH]);
    flush();
    expect(link.value()).toEqual([DEN, BATH]);
    await vi.advanceTimersByTimeAsync(0);
    expect(host.route).toHaveBeenCalledWith({
      kind: "media_player",
      command: "members",
      entityIds: [DEN],
      value: [DEN, BATH],
    });
    host.report(DEN, { members: [DEN, BATH] });
    await linked;
  });

  it("an empty list takes the player out of its group", async () => {
    const { host, link } = mount();
    host.report(DEN, { members: [BATH, DEN] });
    const left = link.run([]);
    flush();
    expect(link.value()).toEqual([DEN]);
    await vi.advanceTimersByTimeAsync(0);
    expect(host.route).toHaveBeenLastCalledWith({
      kind: "media_player",
      command: "members",
      entityIds: [DEN],
      value: [],
    });
    expect(link.busy()).toBe(true);
    host.report(DEN, { members: [DEN] });
    await left;
    expect(link.busy()).toBe(false);
  });

  it("a second change waits for the first, and shows at once", async () => {
    const { host, link } = mount();
    const added = link.run([DEN, BATH]);
    await vi.advanceTimersByTimeAsync(0);
    const undone = link.run([DEN]);
    await vi.advanceTimersByTimeAsync(0);
    expect(host.route).toHaveBeenCalledTimes(1);
    expect(link.value()).toEqual([DEN]);

    host.report(DEN, { members: [DEN, BATH] });
    await added;
    await vi.advanceTimersByTimeAsync(0);
    expect(link.value()).toEqual([DEN]);
    expect(link.busy()).toBe(true);
    expect(host.route).toHaveBeenCalledTimes(2);
    expect(host.route).toHaveBeenLastCalledWith(expect.objectContaining({ value: [DEN] }));

    host.report(DEN, { members: [DEN] });
    await undone;
    expect(link.busy()).toBe(false);
  });

  it("shows the newest change while the older ones go out", async () => {
    const { host, link } = mount();
    const first = link.run([DEN, BATH]);
    const second = link.run([DEN]);
    const third = link.run([DEN, HALL]);
    await vi.advanceTimersByTimeAsync(0);
    for (const [members, settled] of [
      [[DEN, BATH], first],
      [[DEN], second],
    ] as const) {
      host.report(DEN, { members: [...members] });
      await settled;
      await vi.advanceTimersByTimeAsync(0);
      expect(link.value()).toEqual([DEN, HALL]);
    }
    host.report(DEN, { members: [DEN, HALL] });
    await third;
    expect(host.route.mock.calls.map(([rpc]) => rpc.value)).toEqual([
      [DEN, BATH],
      [DEN],
      [DEN, HALL],
    ]);
  });

  it("a change goes out after one that failed", async () => {
    const { host, link } = mount();
    host.failNext();
    const failed = link.run([DEN, BATH]).catch((error: unknown) => error);
    const linked = link.run([DEN, HALL]);
    expect(await failed).toMatchObject({ kind: "failed" });
    await vi.advanceTimersByTimeAsync(0);
    expect(link.value()).toEqual([DEN, HALL]);
    host.report(DEN, { members: [DEN, HALL] });
    await linked;
    expect(host.route).toHaveBeenCalledTimes(2);
  });

  it("settles at once when nobody joins or leaves", async () => {
    const { host, link } = mount();
    host.report(DEN, { members: [DEN, BATH] });
    await link.run([BATH, DEN]);
    expect(link.busy()).toBe(false);
  });

  it("settles, and shows what is left, when the group ends with the player taken out", async () => {
    const { host, link } = mount();
    host.report(DEN, { members: [HALL, DEN, BATH] });
    const linked = link.run([DEN, BATH]);
    await vi.advanceTimersByTimeAsync(0);
    expect(link.busy()).toBe(true);
    host.report(DEN, { members: [DEN] });
    await vi.advanceTimersByTimeAsync(0);
    expect(link.busy()).toBe(false);
    expect(link.value()).toEqual([DEN]);
    await linked;
  });

  it("settles on the players it moved, whoever else came or went meanwhile", async () => {
    const { host, link } = mount();
    const LOFT = "media_player.loft";
    host.report(DEN, { members: [DEN, HALL] });
    const linked = link.run([DEN, HALL, BATH]);
    await vi.advanceTimersByTimeAsync(0);
    host.report(DEN, { members: [DEN, LOFT] });
    await vi.advanceTimersByTimeAsync(0);
    expect(link.busy()).toBe(true);
    host.report(DEN, { members: [DEN, LOFT, BATH] });
    await vi.advanceTimersByTimeAsync(0);
    expect(link.busy()).toBe(false);
    expect(link.value()).toEqual([DEN, LOFT, BATH]);
    await linked;
  });

  it("an empty list takes each of several players out by itself", async () => {
    useFakeTime();
    const host = commandHost();
    host.report(DEN, { members: [DEN] });
    host.report(HALL, { members: [HALL, BATH] });
    const both = inWidget(host.ctx, () => useEntityCommand(() => [DEN, HALL], "members"));
    const left = both.run([]);
    flush();
    expect(both.value()).toEqual([DEN]);
    await vi.advanceTimersByTimeAsync(0);
    expect(both.busy()).toBe(true);
    host.report(HALL, { members: [HALL] });
    await vi.advanceTimersByTimeAsync(0);
    expect(both.busy()).toBe(false);
    await left;
  });
});
