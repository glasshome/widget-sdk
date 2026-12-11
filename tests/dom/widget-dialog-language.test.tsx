import { compileCatalogSource } from "@glasshome/widget-contract/catalog-build";
import { screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { field } from "../../src/framework/config";
import { i18nOf } from "../../src/testing/tools";
import { fieldErrorUnder, mountDefined } from "./harness/defined";

const english = compileCatalogSource("{}", "en.json");

type Catalog = ReturnType<typeof compileCatalogSource>;

const settings = { mode: field.text({ title: "Mode", default: "a" }) };

function mount(catalog: () => Catalog | null, extra: Parameters<typeof mountDefined>[0] = {}) {
  const view = mountDefined({
    settings,
    config: () => ({ mode: "a" }),
    host: {
      i18n: () => i18nOf({ language: "fr", formatting: "fr-FR", catalog: catalog(), english }),
    },
    ...extra,
  });
  view.open("edit");
  return view;
}

describe("the edit tab", () => {
  it("the edit tab shows the French title from the catalog", () => {
    const french = compileCatalogSource(
      '{ "manifest.config.mode.title": "Mode de chauffe" }',
      "fr.json",
    );
    mount(() => french);
    expect(screen.getByText("Mode de chauffe")).toBeTruthy();
  });

  it("the edit tab shows the schema's English with no catalog", () => {
    mount(() => null);
    expect(screen.getByText("Mode")).toBeTruthy();
  });

  it("the edit tab turns French when the catalog arrives after it opened", () => {
    const [catalog, setCatalog] = createSignal<Catalog | null>(null);
    mount(catalog);
    expect(screen.getByText("Mode")).toBeTruthy();
    setCatalog(
      compileCatalogSource('{ "manifest.config.mode.title": "Mode de chauffe" }', "fr.json"),
    );
    flush();
    expect(screen.getByText("Mode de chauffe")).toBeTruthy();
  });
});

describe("a check issue in the settings tab", () => {
  const checked = {
    name: field.text({ title: "Name", default: "" }),
    limit: field.number({ title: "Limit", issues: { "needs-name": "Limit needs a name." } }),
  };

  it("reads its text from the active catalog", async () => {
    const french = compileCatalogSource(
      '{ "manifest.config.limit.issues.needs-name": "La limite demande un nom." }',
      "fr.json",
    );
    const view = mount(() => french, {
      settings: checked,
      config: () => ({ name: "" }),
      check: (config) =>
        config.limit !== undefined && config.name === ""
          ? [{ field: "limit", issue: "needs-name" }]
          : [],
    });

    await userEvent.fill(screen.getByLabelText("Limit"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(view.updateConfig).not.toHaveBeenCalled();
    expect(fieldErrorUnder("Limit")).toBe("La limite demande un nom.");
  });
});
