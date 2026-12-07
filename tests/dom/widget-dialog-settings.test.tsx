import { screen } from "@solidjs/testing-library";
import { describe, expect, expectTypeOf, it } from "vitest";
import { userEvent } from "vitest/browser";
import { field } from "../../src/framework/config";
import type { WidgetDialogProps } from "../../src/framework/dialogs/WidgetDialog";
import { mountDefined } from "./harness/defined";

const settings = { dim: field.number({ title: "Dim", default: 40 }) };
const panel = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]');

async function editDim(value: string) {
  await userEvent.clear(screen.getByLabelText("Dim"));
  await userEvent.type(screen.getByLabelText("Dim"), value);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
}

describe("the settings view of a widget with a sheet", () => {
  it("renders the definition's settings at lg and saves through updateConfig", async () => {
    const view = mountDefined({
      settings,
      config: () => ({ dim: 40 }),
      shell: { sheet: () => <p>controls</p> },
    });
    view.open("edit");
    expect(panel()?.className).toContain("max-w-lg");

    await editDim("20");

    expect(view.updateConfig).toHaveBeenCalledWith({ dim: 20, configVersion: 1 });
  });

  it("keeps a stored version above the definition's", async () => {
    const view = mountDefined({ settings, config: () => ({ dim: 40, configVersion: 3 }) });
    view.open("edit");

    await editDim("20");

    expect(view.updateConfig).toHaveBeenCalledWith({ dim: 20, configVersion: 3 });
  });

  it("takes no settings, config or save of its own", () => {
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("configSchema");
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("config");
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("onConfigSave");
  });
});
