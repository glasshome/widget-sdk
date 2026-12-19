import { render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type { ComponentProps } from "@solidjs/web";
import { userEvent } from "vitest/browser";
import { Widget } from "../../src/framework/core/Widget";
import type { JsonValue } from "../../src/framework/types";
import { WidgetDialog } from "../../src/framework/dialogs/WidgetDialog";
import { WidgetCtx } from "../../src/framework/hooks";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";

function mountSheet(onOpenChange: (open: boolean) => void) {
  const [open, setOpen] = createSignal(true);
  render(() => (
    <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
      <WidgetDialog
        open={open()}
        onOpenChange={onOpenChange}
        title="Lamp"
        sheet={() => <p>sheet body</p>}
        activeTab="controls"
        onActiveTabChange={() => {}}
      />
    </WidgetCtx>
  ));
  return { setOpen };
}

describe("a dismiss is a notice", () => {
  it("closes the sheet and reports false though the parent keeps open true", async () => {
    const onOpenChange = vi.fn();
    mountSheet(onOpenChange);
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());

    await userEvent.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledWith(false);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("reopens on a false to true change of open", async () => {
    const onOpenChange = vi.fn();
    const { setOpen } = mountSheet(onOpenChange);
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    setOpen(false);
    flush();
    setOpen(true);
    flush();

    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
  });
});

describe("debug is JSON", () => {
  it("types the prop as JsonValue", () => {
    type Debug = Exclude<ComponentProps<typeof Widget>["debug"], undefined>;
    expectTypeOf<Debug>().toEqualTypeOf<JsonValue>();
    expectTypeOf<{ seen: (string | number | null)[]; on: boolean }>().toExtend<Debug>();
    expectTypeOf<Map<string, string>>().not.toExtend<Debug>();
    expectTypeOf<Date>().not.toExtend<Debug>();
  });
});
