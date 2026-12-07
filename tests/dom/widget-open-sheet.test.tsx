import { render, screen, within } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { describe, expect, expectTypeOf, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Widget } from "../../src/framework/core/Widget";
import { type SheetPage, useWidget, type WidgetHandle, WidgetCtx } from "../../src/framework/hooks";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { Cell } from "./harness/cell";

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

describe("useWidget().openSheet and closeSheet", () => {
  it("opens a page, the widget's own sheet and nothing on a widget with no sheet", async () => {
    let widget: WidgetHandle | undefined;
    const [own, setOwn] = createSignal(false);
    const Body = (props: { sheet?: () => JSX.Element }) => {
      widget = useWidget();
      return (
        <Widget
          sheet={props.sheet}
          tap={() =>
            own()
              ? widget?.openSheet()
              : widget?.openSheet({
                  title: "Porch",
                  line: "Two lamps",
                  size: "md",
                  view: () => <p>page</p>,
                })
          }
        >
          <Widget.Head />
        </Widget>
      );
    };
    const mountBody = (props: { sheet?: () => JSX.Element }) =>
      render(() => (
        <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
          <Cell>
            <Body {...props} />
          </Cell>
        </WidgetCtx>
      ));

    const first = mountBody({ sheet: () => <p>own</p> });
    await userEvent.click(shell());
    const sheet = screen.getByRole("dialog");
    expect(sheet.dataset.size).toBe("md");
    expect(within(sheet).getByRole("heading").textContent).toBe("Porch");
    expect(sheet.textContent).toContain("Two lamps");
    expect(sheet.textContent).toContain("page");
    widget?.closeSheet();
    flush();
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    setOwn(true);
    flush();
    await userEvent.click(shell());
    expect(screen.getByRole("dialog").textContent).toContain("own");
    first.unmount();
    mountBody({});
    await userEvent.click(shell());
    expect(screen.queryByRole("dialog")).toBeNull();
    expectTypeOf<WidgetHandle["openSheet"]>().parameter(0).toEqualTypeOf<SheetPage | undefined>();
  });

  it("opens another page over the first: its view, title, line and size show in its place", async () => {
    let widget: WidgetHandle | undefined;
    const pageB: SheetPage = {
      title: "Garage",
      line: "One door",
      size: "full",
      view: () => <p>page b</p>,
    };
    const pageA: SheetPage = {
      title: "Porch",
      line: "Two lamps",
      size: "md",
      view: () => <button onClick={() => widget?.openSheet(pageB)}>go</button>,
    };
    const Body = () => {
      widget = useWidget();
      return (
        <Widget tap={() => widget?.openSheet(pageA)}>
          <Widget.Head />
        </Widget>
      );
    };
    render(() => (
      <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
        <Cell>
          <Body />
        </Cell>
      </WidgetCtx>
    ));
    await userEvent.click(shell());
    await userEvent.click(screen.getByRole("button", { name: "go" }));
    const sheet = screen.getByRole("dialog");
    expect(sheet.textContent).toContain("page b");
    expect(sheet.textContent).toContain("One door");
    // test-change-ok: R-60 stacks a second page over the first, which stays mounted out of sight
    expect(screen.queryByRole("button", { name: "go" })).toBeNull();
    expect(sheet.textContent).not.toContain("Two lamps");
    expect(within(sheet).getByRole("heading").textContent).toBe("Garage");
    expect(sheet.dataset.size).toBe("full");
  });
});
