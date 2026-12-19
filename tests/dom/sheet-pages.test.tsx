import { Button } from "@glasshome/ui/solid";
import { render, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import en from "../../src/locales/en.json";
import { Widget } from "../../src/framework/core/Widget";
import { useWidget, type WidgetHandle, WidgetCtx } from "../../src/framework/hooks";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { Cell } from "./harness/cell";

const shell = () => {
  const el = document.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("shell did not render");
  return el;
};

const headings = () => screen.getAllByRole("heading").map((h) => h.textContent);

describe("sheet pages", () => {
  it("stack, draw their actions in the footer and open only from a press", async () => {
    const remove = vi.fn(async () => {});
    const save = vi.fn(async () => {
      throw new Error("offline");
    });
    let widget: WidgetHandle | undefined;
    const Body = () => {
      widget = useWidget();
      const event = () =>
        widget?.openSheet({
          title: "Dentist",
          line: "Tuesday",
          actions: [
            { label: "Cancel", run: () => {} },
            { label: "Delete", run: remove },
          ],
          view: () => <p>event</p>,
        });
      const discard = () =>
        widget?.openSheet({
          title: "Discard changes?",
          actions: [
            { label: "Keep", run: () => {} },
            { label: "Throw away", run: async () => {} },
          ],
        });
      const edit = () =>
        widget?.openSheet({
          title: "Edit",
          actions: [
            { label: "Discard", run: discard },
            { label: "Save", run: save },
          ],
          view: () => <p>form</p>,
        });
      const ask = () =>
        widget?.openSheet({
          title: "Delete event?",
          line: "It repeats every week.",
          actions: ["Cancel", "This one", "This and later", "All"].map((label) => ({
            label,
            run: () => {},
          })),
        });
      const today = () => (
        <>
          <button onClick={event}>Dentist</button>
          <button onClick={edit}>Edit</button>
          <button onClick={ask}>Repeat</button>
        </>
      );
      return (
        <Widget tap={() => widget?.openSheet({ title: "Today", view: today })}>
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
    await userEvent.click(screen.getByRole("button", { name: "Dentist" }));
    expect(headings()).toContain("Dentist");
    const footer = screen.getByRole("button", { name: "Delete" }).parentElement;
    expect([...(footer?.children ?? [])].map((b) => b.textContent)).toEqual(["Cancel", "Delete"]);

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(headings()).toContain("Today");
    await userEvent.click(screen.getByRole("button", { name: "Dentist" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(remove).toHaveBeenCalledTimes(1);
    await expect.poll(headings).toContain("Today");

    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await expect.poll(() => screen.queryByRole("alert")?.textContent).toBe(en["sdk.sheet.failed"]);
    expect(headings()).toContain("Edit");

    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByRole("alertdialog").textContent).toContain("Discard changes?");
    await userEvent.click(screen.getByRole("button", { name: "Throw away" }));
    await expect.poll(() => screen.queryByRole("alertdialog")).toBeNull();
    expect(headings()).toContain("Edit");

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await userEvent.click(screen.getByRole("button", { name: "Repeat" }));
    expect(within(screen.getByRole("alertdialog")).getAllByRole("button")).toHaveLength(4);

    widget?.closeSheet();
    flush();
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    await expect.poll(() => screen.queryByRole("alertdialog")).toBeNull();
    widget?.openSheet({ title: "Doorbell", view: () => <p>ring</p> });
    flush();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the size of the page beneath when a pushed page names none", async () => {
    let widget: WidgetHandle | undefined;
    const Body = () => {
      widget = useWidget();
      const next = () => widget?.openSheet({ title: "Dentist", view: () => <p>event</p> });
      return (
        <Widget
          tap={() =>
            widget?.openSheet({
              title: "Today",
              size: "md",
              view: () => <button onClick={next}>Dentist</button>,
            })
          }
        >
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
    expect(screen.getByRole("dialog").dataset.size).toBe("md");
    await userEvent.click(screen.getByRole("button", { name: "Dentist" }));
    expect(headings()).toContain("Dentist");
    expect(screen.getByRole("dialog").dataset.size).toBe("md");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("dialog").dataset.size).toBe("md");
  });
  it("draws a danger action as ui's danger button when it is the primary, in a page footer and in a confirm", async () => {
    let widget: WidgetHandle | undefined;
    const Body = () => {
      widget = useWidget();
      const confirm = () =>
        widget?.openSheet({
          title: "Delete event?",
          actions: [
            { label: "Keep", run: () => {} },
            { label: "Delete it", run: () => {}, tone: "danger" },
          ],
        });
      return (
        <Widget
          tap={() =>
            widget?.openSheet({
              title: "Dentist",
              actions: [
                { label: "Remove", run: confirm, tone: "danger" },
                { label: "Save", run: () => {} },
              ],
              view: () => <p>event</p>,
            })
          }
        >
          <Widget.Head />
        </Widget>
      );
    };
    render(() => (
      <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
        <Cell>
          <Body />
        </Cell>
        <Button variant="destructive" data-testid="danger" />
        <Button variant="default" data-testid="primary" />
        <Button variant="outline" data-testid="secondary" />
      </WidgetCtx>
    ));
    const danger = screen.getByTestId("danger").className;

    await userEvent.click(shell());
    expect(screen.getByRole("button", { name: "Remove" }).className).toBe(
      screen.getByTestId("secondary").className,
    );
    expect(screen.getByRole("button", { name: "Save" }).className).toBe(
      screen.getByTestId("primary").className,
    );

    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByRole("button", { name: "Delete it" }).className).toBe(danger);
    expect(dialog.getByRole("button", { name: "Keep" }).className).not.toBe(danger);
  });
});
