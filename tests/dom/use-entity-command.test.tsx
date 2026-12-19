import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { useFakeTime } from "@glasshome/ui/testing";
import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { commandHost, HARNESS_DEADLINE_MS } from "./harness/command-host";
import {
  type EntityCommand,
  holdCommand,
  useEntityCommand,
} from "../../src/framework/hooks/use-entity-command";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";

const STEP_MS = 50;

/** A dimmer on light.a (at 50) whose door accepts when the test says so. */
function mount() {
  const host = commandHost();
  const accept = Promise.withResolvers<void>();
  const asked = Promise.withResolvers<void>();
  const sent: unknown[] = [];
  const ctx = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    runCommand: async (rpc: { value?: unknown }) => {
      sent.push(rpc.value);
      asked.resolve();
      await accept.promise;
      return { deadlineMs: HARNESS_DEADLINE_MS };
    },
  };
  let command: EntityCommand<number, "level"> | undefined;
  function Probe() {
    command = useEntityCommand(() => "light.a", "level");
    return <span>{command.value()}</span>;
  }
  const view = render(() => (
    <WidgetCtx value={ctx}>
      <Probe />
    </WidgetCtx>
  ));
  if (!command) throw new Error("the probe never ran");
  const shown = () => Number(view.container.textContent);
  return { command, host, accept, asked, sent, shown };
}

describe("an entity command", () => {
  it("shows the released value on the flush after release and never returns to the old one", async () => {
    useFakeTime();
    const m = mount();
    const seen: number[] = [];
    const sample = () => seen.push(m.shown());

    holdCommand(m.command, 40);
    flush();
    expect(m.shown()).toBe(40);
    holdCommand(m.command, 70);
    flush();
    expect(m.shown()).toBe(70);

    const done = m.command.run(70);
    flush();
    expect(m.shown()).toBe(70);
    expect(m.command.dragging()).toBe(false);
    await m.asked.promise;

    m.accept.resolve();
    for (let ms = 0; ms < 1_000; ms += STEP_MS) {
      await vi.advanceTimersByTimeAsync(STEP_MS);
      flush();
      sample();
    }
    expect(m.command.busy()).toBe(true);
    m.host.report("light.a", { level: 70 });
    await done;
    flush();
    sample();

    expect(seen.every((v) => v === 70)).toBe(true);
    expect(m.shown()).toBe(70);
    expect(m.command.busy()).toBe(false);
    expect(m.sent).toEqual([70]);
  });

  it("shows the value when the write before the run shares its tick", async () => {
    useFakeTime();
    const m = mount();
    const [other, setOther] = createSignal(0);
    holdCommand(m.command, 70);
    setOther(1);
    void m.command.run(70).catch(() => {});
    flush();
    expect(other()).toBe(1);
    expect(m.shown()).toBe(70);
  });

  it("puts the old value back when the door fails", async () => {
    useFakeTime();
    const m = mount();
    const done = m.command.run(70).catch((error: unknown) => error);
    flush();
    expect(m.shown()).toBe(70);
    await m.asked.promise;
    m.accept.reject(Object.assign(new Error("refused"), { kind: "refused" }));
    expect(await done).toMatchObject({ name: "ServiceCallError", kind: "refused" });
    flush();
    expect(m.shown()).toBe(50);
    expect(m.command.busy()).toBe(false);
  });

  it("puts the old value back when the entity never reports it", async () => {
    useFakeTime();
    const m = mount();
    const done = m.command.run(70).catch((error: unknown) => error);
    flush();
    await m.asked.promise;
    m.accept.resolve();
    await vi.advanceTimersByTimeAsync(HARNESS_DEADLINE_MS - 1);
    flush();
    expect(m.shown()).toBe(70);
    await vi.advanceTimersByTimeAsync(1);
    expect(await done).toMatchObject({ kind: "timeout" });
    flush();
    expect(m.shown()).toBe(50);
    expect(m.command.busy()).toBe(false);
  });

  it("accepts a report within the word's tolerance", async () => {
    useFakeTime();
    const m = mount();
    const done = m.command.run(70);
    flush();
    await m.asked.promise;
    m.accept.resolve();
    await vi.advanceTimersByTimeAsync(STEP_MS);
    m.host.report("light.a", { level: 69 });
    await done;
    flush();
    expect(m.shown()).toBe(69);
  });

  it("keeps a new drag on screen when an earlier command settles under it", async () => {
    useFakeTime();
    const m = mount();
    const first = m.command.run(70);
    flush();
    await m.asked.promise;
    holdCommand(m.command, 20);
    flush();
    m.accept.resolve();
    await vi.advanceTimersByTimeAsync(0);
    m.host.report("light.a", { level: 70 });
    await first;
    flush();
    expect(m.shown()).toBe(20);
  });
});

describe("a toggle command", () => {
  it("shows the new state on the next flush and keeps it busy until the entity reports", async () => {
    useFakeTime();
    const host = commandHost();
    const accept = Promise.withResolvers<void>();
    const ctx = {
      ...STANDALONE_HOST,
      updateConfig: () => {},
      runCommand: async () => {
        await accept.promise;
        return { deadlineMs: HARNESS_DEADLINE_MS };
      },
    };
    let command: EntityCommand<boolean, "power"> | undefined;
    function Probe() {
      command = useEntityCommand(() => "switch.b", "power");
      return <span>{command.value() ? "on" : "off"}</span>;
    }
    const view = render(() => (
      <WidgetCtx value={ctx}>
        <Probe />
      </WidgetCtx>
    ));
    if (!command) throw new Error("the probe never ran");
    expect(view.container.textContent).toBe("off");

    const done = command.run(true);
    flush();
    expect(view.container.textContent).toBe("on");
    expect(command.busy()).toBe(true);

    accept.resolve();
    await vi.advanceTimersByTimeAsync(STEP_MS);
    host.report("switch.b", { state: "on" });
    await done;
    flush();
    expect(view.container.textContent).toBe("on");
    expect(command.busy()).toBe(false);
  });

  it("is busy until the door accepts when the word has no value to show", async () => {
    useFakeTime();
    commandHost();
    const accept = Promise.withResolvers<void>();
    const ctx = {
      ...STANDALONE_HOST,
      updateConfig: () => {},
      runCommand: async () => {
        await accept.promise;
        return { deadlineMs: HARNESS_DEADLINE_MS };
      },
    };
    let command: EntityCommand<undefined, "press"> | undefined;
    function Probe() {
      command = useEntityCommand(() => "scene.evening", "press");
      return <span />;
    }
    render(() => (
      <WidgetCtx value={ctx}>
        <Probe />
      </WidgetCtx>
    ));
    if (!command) throw new Error("the probe never ran");
    const done = command.run();
    flush();
    expect(command.busy()).toBe(true);
    accept.resolve();
    await done;
    flush();
    expect(command.busy()).toBe(false);
  });
});
