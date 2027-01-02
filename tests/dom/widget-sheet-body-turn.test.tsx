import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import {
  type HostWidgetContext,
  useWidget,
  type WidgetHandle,
  WidgetCtx,
} from "../../src/framework/hooks";

function mountCounting() {
  let built = 0;
  const ctx: HostWidgetContext & { opener?: (tab?: string) => void } = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    registerDialogOpener: (open) => {
      ctx.opener = open ?? undefined;
    },
  };
  let dialog: WidgetHandle | undefined;
  render(() => (
    <WidgetCtx value={ctx}>
      {(() => {
        dialog = useWidget();
        return (
          <Widget
            sheet={() => {
              built++;
              return <p>sheet body</p>;
            }}
          >
            <Widget.Head name="Lamp" />
          </Widget>
        );
      })()}
    </WidgetCtx>
  ));
  if (!dialog) throw new Error("hook did not run");
  const handle = dialog;
  return {
    open: () => ctx.opener?.("controls"),
    close: () => handle.closeSheet(),
    built: () => built,
  };
}

const nextJob = () => new Promise<void>((done) => queueMicrotask(done));

describe("a sheet's body", () => {
  it("builds in the job after its shell, so the shell's depth and the body's never add up", async () => {
    const view = mountCounting();
    view.open();
    flush();
    expect(screen.getByRole("dialog", { name: "Lamp" })).toBeTruthy();
    expect(view.built()).toBe(0);

    await nextJob();
    flush();
    expect(view.built()).toBe(1);
    expect(screen.getByText("sheet body")).toBeTruthy();
  });

  it("is never built when the sheet closes before its turn", async () => {
    const view = mountCounting();
    view.open();
    flush();
    view.close();
    flush();

    await nextJob();
    flush();
    await nextJob();
    expect(view.built()).toBe(0);
  });
});
