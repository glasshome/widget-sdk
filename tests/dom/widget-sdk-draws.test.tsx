import { HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import {
  attachBridgeToStore,
  detachBridgeFromStore,
  type HaBridge,
  state,
} from "@glasshome/sync-layer/host";
import { screen, within } from "@solidjs/testing-library";
import { flush, untrack } from "solid-js";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { field } from "../../src/framework/config";
import { useEntityCommand } from "../../src/framework/hooks/use-entity-command";
import type { SheetScope } from "../../src/framework/dialogs/WidgetDialog";
import { commandHost } from "./harness/command-host";
import { mountDefined } from "./harness/defined";
import { mouseOn } from "./harness/press";

const HOME_CONFIG = {
  allowlist_external_dirs: [],
  allowlist_external_urls: [],
  components: ["light"],
  config_dir: "/config",
  config_source: "storage",
  country: "DE",
  currency: "EUR",
  debug: false,
  elevation: 34,
  external_url: null,
  internal_url: null,
  language: "en",
  latitude: 52.52,
  location_name: "Home",
  longitude: 13.4,
  radius: 100,
  recovery_mode: false,
  safe_mode: false,
  state: "RUNNING",
  time_zone: "Europe/Berlin",
  unit_system: {
    length: "km",
    accumulated_precipitation: "mm",
    area: "m²",
    mass: "g",
    pressure: "Pa",
    temperature: "°C",
    volume: "L",
    wind_speed: "m/s",
  },
  version: "2026.11.0",
  whitelist_external_dirs: [],
};

const settings = { lamps: field.entities("light") };

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

function Count(props: { scope: SheetScope }) {
  const power = useEntityCommand(
    untrack(() => props.scope),
    "power",
  );
  return (
    <button data-testid="count" onClick={() => void power.run(false)}>
      {props.scope().length}
    </button>
  );
}

function mount(lamps: string[], extra: { debug?: boolean } = {}) {
  const host = commandHost();
  const view = mountDefined({
    settings,
    config: () => ({ lamps }),
    shell: {
      tap: vi.fn(),
      sheet: (scope) => <Count scope={scope} />,
      debug: extra.debug ? { uiBrightness: 71 } : undefined,
    },
    host: { runCommand: host.ctx.runCommand, developer: () => true },
  });
  return { host, view };
}

describe("the SDK draws an empty widget", () => {
  it("shows the manifest icon, the widget name and the set-up cue, and withholds the widget's tap", () => {
    mount([]);

    expect(shell().querySelector("[data-slot=icon]")?.getAttribute("data-icon")).toBe(
      "mdi:lamp-outline",
    );
    expect(shell().textContent).toContain("Lamp");
    expect(shell().textContent).toContain("Tap to set up");
    expect(shell().getAttribute("role")).toBeNull();
  });

  it("is overridden by empty", () => {
    const host = commandHost();
    mountDefined({
      settings,
      config: () => ({ lamps: ["light.a"] }),
      shell: { empty: { title: "Pick a lamp", message: "None yet" } },
      host: { runCommand: host.ctx.runCommand },
    });

    expect(shell().textContent).toContain("Pick a lamp");
    expect(shell().textContent).toContain("None yet");
  });

  it("loads until the home's first load resolves, then covers ids that resolve to no entity", async () => {
    commandHost();
    const gate = Promise.withResolvers<void>();
    const fake = {
      conn: {
        sendMessagePromise: async (message: { type: string }) => {
          if (message.type === "get_states") await gate.promise;
          return message.type === "get_config" ? HOME_CONFIG : [];
        },
        subscribeEvents: async () => () => {},
        subscribeMessage: async () => async () => {},
      },
    } as unknown as HaBridge;
    onTestFinished(() => {
      detachBridgeFromStore();
      flush();
    });
    const attached = attachBridgeToStore(fake, "http://ha.local");
    flush();
    mountDefined({ settings, config: () => ({ lamps: ["light.ghost"] }) });

    expect(state.connectionState).toBe("connected");
    expect(shell().textContent).not.toContain("Tap to set up");
    expect(shell().querySelector(".glasshome-widget-loading")).not.toBeNull();
    gate.resolve();
    await attached;
    flush();
    await expect.poll(() => shell().textContent).toContain("Tap to set up");
  });

  it("is withheld by empty={false}", () => {
    mountDefined({
      settings,
      config: () => ({ lamps: [] }),
      shell: { empty: false },
    });

    expect(shell().textContent).not.toContain("Tap to set up");
  });
});

describe("the SDK draws a group's rows", () => {
  it("lists the lamps and narrows the one mounted sheet's scope to the one held", async () => {
    useFakeTime();
    const { host } = mount(["light.a", "light.b"]);
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", shell());
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getAllByRole("button", { name: /light\.(a|b)/ })).toHaveLength(2);
    const count = within(sheet).getByTestId("count");
    expect(count.textContent).toBe("2");

    const row = within(sheet).getByRole("button", { name: /light\.a/ });
    await mouseOn("down", row);
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", row);

    expect(within(sheet).getByTestId("count")).toBe(count);
    expect(count.textContent).toBe("1");
    await mouseOn("down", count);
    await mouseOn("up", count);
    expect(host.route).toHaveBeenLastCalledWith({
      kind: "light",
      command: "power",
      entityIds: ["light.a"],
      value: false,
    });

    // test-change-ok: R-60 makes the held row a page of the sheet's stack, so the head's Back returns to all
    const back = within(sheet).getByRole("button", { name: "Back" });
    await mouseOn("down", back);
    await mouseOn("up", back);
    expect(count.textContent).toBe("2");
  });
});

describe("a group with no sheet of its own", () => {
  it("lists its rows and offers no narrowing", async () => {
    useFakeTime();
    const host = commandHost();
    mountDefined({
      settings,
      config: () => ({ lamps: ["light.a", "light.b"] }),
      host: { runCommand: host.ctx.runCommand },
    });
    await mouseOn("down", shell());
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", shell());
    const sheet = screen.getByRole("dialog");

    expect(within(sheet).getAllByRole("button", { name: /light\.(a|b)/ })).toHaveLength(2);
    expect(sheet.textContent).not.toContain("Hold one to set it alone");
  });
});

describe("the SDK draws the debug view", () => {
  it("shows the config, the entities the fields name and the extras", () => {
    const { view } = mount(["light.a", "light.b"], { debug: true });
    view.open("debug");
    flush();

    const debug = screen.getByText("Configuration");
    expect(debug).toBeTruthy();
    expect(screen.getAllByText("light.a").length).toBeGreaterThan(0);
    expect(screen.getAllByText("light.b").length).toBeGreaterThan(0);
    expect(screen.getByText("Ui brightness")).toBeTruthy();
  });
});
