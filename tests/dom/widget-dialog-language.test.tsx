import { ResponsiveDialog as RealResponsiveDialog } from "@glasshome/ui/solid";
import { compileCatalogSource } from "@glasshome/widget-contract/catalog-build";
import { SchemaForm } from "@glasshome/ui/solid";
import { field } from "../../src/framework/config";
import { render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { type JSX } from "@solidjs/web";
import { describe, expect, it, vi } from "vitest";
import { WidgetDialog } from "../../src/framework/dialogs/WidgetDialog";
import { WidgetLanguage } from "../../src/testing";

const passthrough = (props: { children?: JSX.Element }) => <div>{props.children}</div>;

const stubs = {
  ResponsiveDialog: (props: { children?: JSX.Element }) => (
    <RealResponsiveDialog open>{props.children}</RealResponsiveDialog>
  ),
  ResponsiveDialogContent: passthrough,
  Button: (props: { children?: JSX.Element; onClick?: () => void; disabled?: boolean }) => (
    <button type="button" onClick={() => props.onClick?.()} disabled={props.disabled}>
      {props.children}
    </button>
  ),
  SchemaForm,
};

const configSchema = { mode: field.text({ title: "Mode" }) };
const english = compileCatalogSource("{}", "en.json");

type Catalog = ReturnType<typeof compileCatalogSource>;

function mount(catalog: () => Catalog | null) {
  render(() => (
    <WidgetLanguage language="fr" formatting="fr-FR" catalog={catalog()} english={english}>
      <WidgetDialog
        {...stubs}
        open
        activeTab="edit"
        onOpenChange={() => {}}
        title="Heater"
        configSchema={configSchema}
        config={{ mode: "a" }}
        onConfigSave={vi.fn()}
      />
    </WidgetLanguage>
  ));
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
