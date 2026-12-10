/**
 * The settings view's draft lifecycle, mounted through a real defined widget and the real ui
 * dialog parts: the form comes from the definition's settings, the config from the instance, the
 * save through the definition's validate door.
 */

import { screen, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { field } from "../../src/framework/config";
import { fieldErrorUnder, mountDefined } from "./harness/defined";

const settings = {
  title: field.text({ title: "title", default: "Lamp" }),
  size: field.number({ title: "size", min: 2, default: 5 }),
};

function mount(config: Record<string, unknown> = { title: "Lamp", size: 5 }) {
  const view = mountDefined({ settings, config: () => config });
  view.open("edit");
  return view;
}

const title = () => screen.getByLabelText("title") as HTMLInputElement;
const size = () => screen.getByLabelText("size") as HTMLInputElement;
const save = () => screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;

describe("the settings view's draft lifecycle", () => {
  it("renders the fields of the settings shape", () => {
    mount();
    expect(title().value).toBe("Lamp");
  });

  it("shows the edited value, not the value the dialog opened with", async () => {
    mount();
    await userEvent.fill(title(), "Desk lamp");
    expect(title().value).toBe("Desk lamp");
  });

  it("enables Save only once the draft differs from the stored config", async () => {
    mount();
    expect(save().disabled).toBe(true);
    await userEvent.fill(title(), "Desk lamp");
    expect(save().disabled).toBe(false);
  });

  it("saves the validated draft through updateConfig and closes", async () => {
    const view = mount();
    await userEvent.fill(title(), "Desk lamp");
    await userEvent.click(save());
    expect(view.updateConfig).toHaveBeenCalledWith({
      title: "Desk lamp",
      size: 5,
      configVersion: 1,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  // The host falls back to the defaults on a refused config, so an invalid draft
  // reaching updateConfig silently wipes the user's config.
  it("blocks an invalid draft and surfaces the issue instead", async () => {
    const view = mount();
    await userEvent.fill(size(), "1");
    await userEvent.click(save());

    expect(view.updateConfig).not.toHaveBeenCalled();
    expect(fieldErrorUnder("size")).toBeTruthy();
    expect(fieldErrorUnder("title")).toBeNull();
    expect(document.querySelector('[data-slot="alert"]')).toBeNull();
  });

  it("drops the draft and stale errors when the dialog is dismissed", async () => {
    const view = mount();
    await userEvent.fill(size(), "1");
    await userEvent.click(save());
    expect(fieldErrorUnder("size")).not.toBeNull();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    view.open("edit");

    expect(view.updateConfig).not.toHaveBeenCalled();
    expect(size().value).toBe("5");
    expect(fieldErrorUnder("size")).toBeNull();
  });

  // The host owns the stored config: a revert, an upgrade migration or another
  // device's edit replaces it under an open dialog, and the draft must follow.
  it("resets the draft when the host replaces the stored config", async () => {
    const [config, setConfig] = createSignal<Record<string, unknown>>({ title: "Lamp", size: 5 });
    const view = mountDefined({ settings, config });
    view.open("edit");

    await userEvent.fill(title(), "Desk lamp");
    expect(save().disabled).toBe(false);

    setConfig({ title: "Reverted" });
    flush();
    expect(title().value).toBe("Reverted");
    expect(save().disabled).toBe(true);
  });
});

describe("a closed dialog", () => {
  it("builds none of its tabs until it opens", () => {
    const view = mountDefined({ settings, config: () => ({ title: "Lamp", size: 5 }) });
    expect(screen.queryByLabelText("title")).toBeNull();
    view.open("edit");
    expect(screen.getByLabelText("title")).toBeTruthy();
  });
});

describe("a widget with no settings", () => {
  it("has no form and no Save in its settings view", () => {
    const view = mountDefined({ settings: {} });
    view.open("edit");

    expect(screen.getByRole("dialog").textContent).toContain("No edit options available");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(document.querySelector('[data-slot="responsive-dialog-footer"]')).toBeNull();
  });
});

describe("a check issue", () => {
  const checked = {
    name: field.text({ title: "Name", default: "" }),
    limit: field.number({
      title: "Limit",
      issues: { "needs-name": "Limit needs a name." },
    }),
  };

  it("shows under its own field with the field's own text, no key in front, and blocks the save", async () => {
    const view = mountDefined({
      settings: checked,
      check: (config) =>
        config.limit !== undefined && config.name === ""
          ? [{ field: "limit", issue: "needs-name" }]
          : [],
      config: () => ({ name: "" }),
    });
    view.open("edit");

    await userEvent.fill(screen.getByLabelText("Limit"), "3");
    await userEvent.click(save());

    expect(view.updateConfig).not.toHaveBeenCalled();
    expect(fieldErrorUnder("Limit")).toBe("Limit needs a name.");
    expect(fieldErrorUnder("Name")).toBeNull();
  });
});

describe("a check that throws", () => {
  it("blocks the save and says the settings could not be checked", async () => {
    const view = mountDefined({
      settings,
      config: () => ({ title: "Lamp", size: 5 }),
      check: () => {
        throw new Error("boom");
      },
    });
    view.open("edit");

    await userEvent.fill(title(), "Desk lamp");
    await userEvent.click(save());

    expect(view.updateConfig).not.toHaveBeenCalled();
    expect(document.querySelector('[data-slot="alert"]')?.textContent).toContain(
      "These settings could not be checked.",
    );
  });
});
