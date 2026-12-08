/**
 * The debug tab a widget gets without writing one, and the copy that has to
 * work on the plain-http origins most dashboards are reached on.
 */

import { render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { debugData, WidgetDebugTab } from "../../src/framework/dialogs/debug-view";
import { useWidget } from "../../src/framework/hooks/use-widget";
import type { EntityView } from "../../src/framework/types";
import { mountDefined } from "./harness/defined";

const entity: EntityView = {
  id: "light.desk",
  kind: "light",
  state: "on",
  reach: "online",
  on: true,
  friendlyName: "Desk lamp",
  deviceClass: null,
  unitOfMeasurement: null,
  areaId: "office",
  level: 71,
  lastChanged: new Date("2026-09-20T10:00:00Z"),
  lastUpdated: new Date("2026-09-20T10:05:00Z"),
  name: "desk",
  deviceId: null,
  icon: null,
  labels: [],
  aliases: [],
  can: {},
  options: {},
  range: {},
};

const data = () =>
  debugData({ title: "Desk" }, [entity], [{ command: "power", value: true, busy: true }], {
    uiBrightness: 71,
  });

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "clipboard");
  Reflect.deleteProperty(document, "execCommand");
  vi.restoreAllMocks();
});

describe("WidgetDebugTab", () => {
  it("names the entity, its state and its extras", () => {
    render(() => <WidgetDebugTab data={data()} />);

    expect(screen.getByText("Desk lamp")).toBeTruthy();
    expect(screen.getByText("light.desk")).toBeTruthy();
    expect(screen.getByText("on")).toBeTruthy();
    expect(screen.getByText("Ui brightness")).toBeTruthy();
  });

  it("lists each command's value and whether it is busy", () => {
    render(() => <WidgetDebugTab data={data()} />);

    expect(screen.getByText("Power")).toBeTruthy();
    expect(screen.getByText("true (busy)")).toBeTruthy();
  });

  it("copies from a section without a clipboard API", async () => {
    setClipboard(undefined);
    const exec = vi.fn(() => true);
    document.execCommand = exec;
    render(() => <WidgetDebugTab data={data()} />);

    await userEvent.click(screen.getByRole("button", { name: "Copy Desk lamp" }));

    await waitFor(() => expect(exec).toHaveBeenCalledWith("copy"));
  });
});

function mountDebug() {
  const view = mountDefined({
    host: { developer: () => true },
    shell: { debug: { uiBrightness: 71 } },
  });
  view.open("debug");
}

describe("the dialog's copy action", () => {
  it("reports the copy it made", async () => {
    mountDebug();

    await userEvent.click(screen.getByRole("button", { name: "Copy all" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy());
    expect(JSON.parse(await navigator.clipboard.readText())).toMatchObject({
      config: {},
      entities: [],
      uiBrightness: 71,
    });
  });

  it("reports the copy it could not make", async () => {
    setClipboard({
      writeText: async () => {
        throw new Error("denied");
      },
    });
    document.execCommand = vi.fn(() => false);
    mountDebug();

    await userEvent.click(screen.getByRole("button", { name: "Copy all" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Copy failed" })).toBeTruthy());
  });
});

describe("a widget state guard that threw", () => {
  it("is noted in the Debug tab", () => {
    function Reader() {
      useWidget().state("kept", { n: 0 }, (s) =>
        (s as { n: { v: number } }).n.v > 0 ? { n: 1 } : undefined,
      );
      return null;
    }
    const view = mountDefined({
      host: {
        developer: () => true,
        state: { read: () => "teal", write: () => ({ kind: "ok" }) },
      },
      wrap: (children) => (
        <>
          {children}
          <Reader />
        </>
      ),
    });
    view.open("debug");
    flush();

    expect(screen.getByText(/check on a value it keeps failed/)).toBeTruthy();
  });
});

describe("a long payload", () => {
  it("shows 200 lines and pages the rest", async () => {
    const rows = Array.from({ length: 300 }, (_, i) => i);
    const { container } = render(() => <WidgetDebugTab data={debugData({}, [], [], { rows })} />);
    const pre = () => container.querySelector("pre")?.textContent?.split("\n").length;

    expect(pre()).toBe(200);
    await userEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(pre()).toBe(302);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });
});
