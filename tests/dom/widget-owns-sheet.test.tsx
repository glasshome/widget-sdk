import { HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type { WidgetDialogProps } from "../../src/framework/dialogs/WidgetDialog";
import { Widget } from "../../src/framework/core/Widget";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { Cell } from "./harness/cell";
import { hostProbe, mountDefined } from "./harness/defined";
import { mouseOn } from "./harness/press";

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

async function hold(target: Element) {
  await mouseOn("down", target);
  await vi.advanceTimersByTimeAsync(HOLD_MS);
  await mouseOn("up", target);
}

const panel = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]');

describe("a widget owns its sheet", () => {
  it("opens the sheet the widget passes when the shell is held", async () => {
    useFakeTime();
    mountDefined({ shell: { sheet: () => <p>controls</p> } });

    await hold(shell());

    expect(screen.getByRole("dialog").textContent).toContain("controls");
  });

  it("opens the settings view when the widget has no sheet", async () => {
    useFakeTime();
    mountDefined({ shell: { sheet: undefined } });

    await hold(shell());

    expect(panel()?.className).toContain("max-w-lg");
    expect(screen.getByRole("dialog").textContent).toContain("No edit options available");
  });

  it("opens the sheet at the size the widget names", async () => {
    useFakeTime();
    mountDefined({ shell: { sheetSize: "md", sheet: () => <p>controls</p> } });

    await hold(shell());

    expect(panel()?.className).toContain("max-w-md");
  });

  it("leaves a hold on a text field inside an open shadow root to the field", async () => {
    useFakeTime();
    function ShadowField() {
      return (
        <div
          ref={(host) => {
            host.attachShadow({ mode: "open" }).innerHTML =
              '<input type="text" aria-label="note" />';
          }}
        />
      );
    }
    const probe = hostProbe();
    render(() => (
      <WidgetCtx value={probe.ctx}>
        <Cell>
          <Widget sheet={() => <p>controls</p>}>
            <Widget.Layer>
              <ShadowField />
            </Widget.Layer>
          </Widget>
        </Cell>
      </WidgetCtx>
    ));
    const input = [...document.querySelectorAll("div")]
      .find((d) => d.shadowRoot)
      ?.shadowRoot?.querySelector("input");
    if (!input) throw new Error("shadow input did not render");

    await hold(input);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("leaves the dialog's names off its props", () => {
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("size");
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("tabs");
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("configSchema");
    expectTypeOf<WidgetDialogProps>().not.toHaveProperty("maxWidth");
  });
});
