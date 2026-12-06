import { ResponsiveDialog as RealResponsiveDialog } from "@glasshome/ui/solid";
/**
 * The dialog's own draft lifecycle, mounted with stub dialog primitives and ui's own
 * form. The real composition (Select/Switch repaint) is a host concern and lives in dash's
 * seam test, where ui and the SDK meet at their pinned versions.
 */

import { field as settingsField } from "../../src/framework/config";
import { render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { type JSX } from "@solidjs/web";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { WidgetDialog } from "../../src/framework/dialogs/WidgetDialog";

const passthrough = (props: { children?: JSX.Element }) => <div>{props.children}</div>;

const stubs = {
  // The real ResponsiveDialog reports dismissal through onOpenChange; the stub
  // exposes that as a button so the close path is drivable.
  ResponsiveDialog: (props: { children?: JSX.Element; onOpenChange?: (open: boolean) => void }) => (
    <RealResponsiveDialog open>
      <button type="button" onClick={() => props.onOpenChange?.(false)}>
        Dismiss
      </button>
      {props.children}
    </RealResponsiveDialog>
  ),
  ResponsiveDialogContent: passthrough,
  Button: (props: { children?: JSX.Element; onClick?: () => void; disabled?: boolean }) => (
    <button type="button" onClick={() => props.onClick?.()} disabled={props.disabled}>
      {props.children}
    </button>
  ),
};

const configSchema = {
  title: settingsField.text({ title: "title", default: "Lamp" }),
  size: settingsField.number({ title: "size", min: 2, default: 5 }),
};

function mount(config: Record<string, unknown> = { title: "Lamp", size: 5 }) {
  const onConfigSave = vi.fn();
  const onOpenChange = vi.fn();
  render(() => (
    <WidgetDialog
      {...stubs}
      open
      activeTab="edit"
      onOpenChange={onOpenChange}
      title="Stub"
      configSchema={configSchema}
      config={config}
      onConfigSave={onConfigSave}
    />
  ));
  return { onConfigSave, onOpenChange };
}

const field = () => screen.getByLabelText("title") as HTMLInputElement;
const size = () => screen.getByLabelText("size") as HTMLInputElement;
const save = () => screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;

describe("WidgetDialog draft lifecycle", () => {
  it("renders the fields of the settings shape", () => {
    mount();
    expect(field().value).toBe("Lamp");
  });

  it("shows the edited value, not the value the dialog opened with", async () => {
    mount();
    await userEvent.fill(field(), "Desk lamp");
    expect(field().value).toBe("Desk lamp");
  });

  it("enables Save only once the draft differs from the stored config", async () => {
    mount();
    expect(save().disabled).toBe(true);
    await userEvent.fill(field(), "Desk lamp");
    expect(save().disabled).toBe(false);
  });

  it("saves the draft when it validates", async () => {
    const { onConfigSave } = mount();
    await userEvent.fill(field(), "Desk lamp");
    await userEvent.click(save());
    expect(onConfigSave).toHaveBeenCalledWith({ title: "Desk lamp", size: 5 });
  });

  // The host's resolveConfig falls back to defaults on a parse failure, so an
  // invalid draft reaching onConfigSave silently wipes the user's config.
  it("blocks an invalid draft and surfaces the issue instead", async () => {
    const { onConfigSave } = mount();
    await userEvent.fill(size(), "1");
    await userEvent.click(save());

    expect(onConfigSave).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("size");
  });

  it("drops the draft and stale errors when the dialog is dismissed", async () => {
    const { onConfigSave, onOpenChange } = mount();
    await userEvent.fill(size(), "1");
    await userEvent.click(save());
    expect(screen.queryByRole("alert")).not.toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfigSave).not.toHaveBeenCalled();
    expect(field().value).toBe("Lamp");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  // The host owns the stored config: a revert, an upgrade migration or another
  // device's edit replaces it under an open dialog, and the draft must follow.
  it("resets the draft when the host replaces the stored config", async () => {
    const [config, setConfig] = createSignal<Record<string, unknown>>({ title: "Lamp", size: 5 });
    render(() => (
      <WidgetDialog
        {...stubs}
        open
        activeTab="edit"
        onOpenChange={() => {}}
        title="Stub"
        configSchema={configSchema}
        config={config()}
        onConfigSave={() => {}}
      />
    ));

    await userEvent.fill(field(), "Desk lamp");
    expect(save().disabled).toBe(false);

    setConfig({ title: "Reverted" });
    flush();
    expect(field().value).toBe("Reverted");
    expect(save().disabled).toBe(true);
  });
});

describe("a closed dialog", () => {
  it("builds none of its tabs until it opens", async () => {
    let built = 0;
    function Settings(): JSX.Element {
      built++;
      return <p>settings</p>;
    }
    const [open, setOpen] = createSignal(false);
    render(() => (
      <WidgetDialog
        {...stubs}
        ResponsiveDialog={(props: { open?: boolean; children?: JSX.Element }) => (
          <div>
            {props.open ? <RealResponsiveDialog open>{props.children}</RealResponsiveDialog> : null}
          </div>
        )}
        open={open()}
        activeTab="edit"
        onOpenChange={setOpen}
        title="Stub"
        editContent={<Settings />}
      />
    ));
    expect(built).toBe(0);
    setOpen(true);
    expect(await screen.findByText("settings")).toBeTruthy();
    expect(built).toBe(1);
  });
});
