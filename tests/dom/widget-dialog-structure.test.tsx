/**
 * The dialog's shell against the real ui modal parts, mounted through a real defined widget: the
 * panel clips, the Body scrolls, the Footer is pinned, and the tab row is the package Tabs. The
 * draft lifecycle is covered in widget-dialog.test.tsx.
 */

import { screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { field } from "../../src/framework/config";
import type { WidgetI18n } from "../../src/framework/i18n/context";
import { loadSdkCatalog } from "../../src/host/sdk-catalog";
import { mountDefined } from "./harness/defined";

const settings = { title: field.text({ title: "Title", default: "Lamp" }) };

/** The tab row is Developer Mode's; the shell tests below read it, so they mount as a developer. */
function mount(
  extra: Parameters<typeof mountDefined>[0] = {},
  options: { developer?: boolean; tab?: string } = {},
) {
  const view = mountDefined({
    settings,
    config: () => ({ title: "Lamp" }),
    host: { developer: () => options.developer ?? true },
    ...extra,
  });
  view.open(options.tab ?? "edit");
  return view;
}

const bodyTurn = async () => {
  await Promise.resolve();
  flush();
};

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

const panel = () => {
  const el = slot("dialog-content");
  if (!el) throw new Error("panel did not render");
  return el;
};

const scrollersInPanel = () =>
  [...panel().querySelectorAll<HTMLElement>("*")].filter((el) =>
    (el.getAttribute("class") ?? "").includes("overflow-y-auto"),
  );

describe("the dialog shell", () => {
  it("renders the tab row as the package Tabs", () => {
    mount();

    const triggers = [...document.querySelectorAll('[data-slot="tabs-trigger"]')];
    expect(triggers.map((t) => t.textContent)).toEqual(["Settings", "Debug"]);
  });

  it("puts the tab row in the header action, beside the title", () => {
    mount();

    const action = slot("responsive-dialog-header-action");
    expect(action?.querySelector('[data-slot="tabs-list"]')).toBeTruthy();
    expect(slot("responsive-dialog-header-text")?.textContent).toContain("Lamp");
  });

  it("names the settings view through the one head, with the widget's icon", async () => {
    mount();

    const dialog = await screen.findByRole("dialog", { name: "Lamp" });
    expect(
      dialog.querySelector('[data-slot="responsive-dialog-header"] .glasshome-sheet-icon'),
    ).not.toBeNull();
    expect(slot("dialog-description")).toBeNull();
  });

  it("a head-less sheet wears the manifest icon", async () => {
    mount({ head: false, shell: { sheet: () => <p>extras</p> } }, { tab: "controls" });

    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector(".glasshome-sheet-icon")).not.toBeNull();
  });

  it("the sheet wears the Backdrop picture and the shell's tone", async () => {
    mount(
      { backdrop: "/room.png", shell: { tone: "#ff8800", sheet: () => <p>extras</p> } },
      { tab: "controls" },
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector(".glasshome-sheet-band img")?.getAttribute("src")).toBe(
      "/room.png",
    );
    expect((dialog as HTMLElement).style.getPropertyValue("--widget-color")).toBe("#ff8800");
  });

  it("takes its name from the manifest when the widget draws no head", async () => {
    mount({ head: false });

    expect(await screen.findByRole("dialog", { name: "Lamp" })).toBeTruthy();
  });

  it("takes the sheet's name from the host when the widget draws no head", async () => {
    mount(
      {
        head: false,
        host: { developer: () => true, name: () => "Porch camera" },
        shell: { sheet: () => <p>extras</p> },
      },
      { tab: "controls" },
    );

    expect(await screen.findByRole("dialog", { name: "Porch camera" })).toBeTruthy();
  });

  it("scrolls in the Body and nowhere else inside the panel", () => {
    mount();

    expect(scrollersInPanel()).toEqual([slot("responsive-dialog-body")]);
    expect(slot("responsive-dialog-body")?.textContent).toContain("Title");
  });

  it("leaves the panel padding to the parts", () => {
    mount();

    expect(panel().className).not.toContain("px-0");
    expect(panel().className).not.toContain("px-6");
  });

  it("pins the footer outside the scroller", () => {
    mount();

    const footer = slot("responsive-dialog-footer");
    expect(footer).toBeTruthy();
    expect(slot("responsive-dialog-body")?.contains(footer ?? null)).toBe(false);
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("drops the footer on a view that has no action", () => {
    mount({ settings: {}, config: () => ({}) });

    expect(slot("responsive-dialog-footer")).toBeNull();
  });

  it("opens the settings view at the lg size, whatever size the sheet asks for", () => {
    mount({ shell: { sheetSize: "full", sheet: () => <p>extras</p> } });

    expect(panel().className).toContain("max-w-lg");
  });

  it("opens the sheet at the size the widget names, sm by default", () => {
    mount({ shell: { sheet: () => <p>extras</p> } }, { tab: "controls" });
    expect(panel().className).toContain("max-w-sm");
  });

  it("opens a md sheet at the md panel size", () => {
    mount({ shell: { sheetSize: "md", sheet: () => <p>extras</p> } }, { tab: "controls" });
    expect(panel().className).toContain("max-w-md");
  });

  it("opens a full sheet at the full panel size", () => {
    mount({ shell: { sheetSize: "full", sheet: () => <p>extras</p> } }, { tab: "controls" });
    expect(panel().className).toContain("max-w-5xl");
  });

  it("shows Debug only to a developer, with the widget's extras", () => {
    mount({ shell: { debug: { seen: 3 } } }, { tab: "debug" });

    expect(screen.getByRole("button", { name: "Copy all" })).toBeTruthy();
  });
});

describe("the dialog for a homeowner", () => {
  it("shows no tab row and no Debug outside Developer Mode", () => {
    mount({}, { developer: false });

    expect(slot("tabs-list")).toBeNull();
    expect(screen.queryByText("Debug")).toBeNull();
    expect(screen.getByText("Title")).toBeTruthy();
  });

  it("lands on the settings when asked for Debug outside Developer Mode", () => {
    mount({ shell: { debug: { a: 1 } } }, { developer: false, tab: "debug" });

    expect(screen.getByText("Title")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy all" })).toBeNull();
  });

  it("opens a held tile's sheet with its title and no tabs", async () => {
    mount({ shell: { sheet: () => <div>the extras</div> } }, { developer: false, tab: "controls" });
    await bodyTurn();

    expect(screen.getByText("the extras")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Lamp" })).toBeTruthy();
    expect(slot("tabs-list")).toBeNull();
    expect(screen.queryByText("Title")).toBeNull();
  });

  it("opens the sheet beside the tile when the host gives the tile's box", async () => {
    const tile = document.createElement("div");
    document.body.appendChild(tile);
    mount(
      { shell: { sheet: () => <div>the extras</div> }, host: { anchor: () => tile } },
      { developer: false, tab: "controls" },
    );
    await bodyTurn();

    expect(panel().textContent).toContain("the extras");
    expect(panel().style.left).not.toBe("");
  });

  it("lands on the settings when a widget with no sheet is asked for its controls", () => {
    mount({}, { developer: false, tab: "controls" });

    expect(screen.getByText("Title")).toBeTruthy();
  });

  it("opens edit mode on the settings even when the widget has a sheet", () => {
    mount({ shell: { sheet: () => <div>the extras</div> } }, { developer: false, tab: "edit" });

    expect(screen.getByText("Title")).toBeTruthy();
    expect(screen.queryByText("the extras")).toBeNull();
  });

  it("builds no sheet while the dialog is closed", () => {
    let built = 0;
    const Panel = () => {
      built++;
      return <div>the panel</div>;
    };
    mountDefined({ shell: { sheet: () => <Panel /> } });

    expect(built).toBe(0);
  });

  it("hands the sheet the entities of the first entity setting", async () => {
    mount(
      {
        settings: { lamps: field.entities("light") },
        config: () => ({ lamps: [] }),
        shell: { sheet: (scope) => <p data-count>{scope().length}</p> },
      },
      { developer: false, tab: "controls" },
    );
    await bodyTurn();

    expect(document.querySelector("[data-count]")?.textContent).toBe("0");
  });
});

describe("the dialog's tab names", () => {
  it("turn French when the SDK's catalog arrives after the dialog opened", async () => {
    const [i18n, setI18n] = createSignal<WidgetI18n | undefined>(undefined);
    mount({ host: { developer: () => true, i18n } });
    expect(screen.getByRole("tab", { name: "Settings" })).toBeTruthy();

    setI18n({
      language: "fr",
      formatting: "fr-FR",
      catalog: null,
      sdk: await loadSdkCatalog("fr"),
      ui: null,
      states: null,
    });
    flush();

    expect(screen.getByRole("tab", { name: "Réglages" })).toBeTruthy();
  });
});
