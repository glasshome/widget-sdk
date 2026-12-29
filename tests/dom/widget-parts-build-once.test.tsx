import { render, screen } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { onCleanup } from "solid-js";
import { describe, expect, it } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { Sheet } from "../../src/framework/sheet/sheet";
import { Cell } from "./harness/cell";

let standing = 0;

/** What an author hands a part: each one built runs its own effects until it is cleaned up. */
function Held() {
  standing += 1;
  onCleanup(() => {
    standing -= 1;
  });
  return <span>held</span>;
}

const PARTS: Record<string, () => JSX.Element> = {
  "an action's words": () => (
    <Widget.Action run={() => {}}>
      <Held />
    </Widget.Action>
  ),
  "a hero's value": () => <Widget.Hero value={<Held />} unit="%" />,
  "a hero's line": () => <Widget.Hero value="21" sub={<Held />} />,
  "a hero's art": () => <Widget.Hero value="21" art={<Held />} />,
  "a head's name": () => <Widget.Head name={<Held />} />,
  "a head's eyebrow": () => <Widget.Head name="Lamp" eyebrow={<Held />} />,
  "a head's aside": () => <Widget.Head name="Lamp" aside={<Held />} />,
  "a sheet row's state": () => <Sheet.Row icon="mdi:lamp" name="Lamp" state={<Held />} />,
  "a sheet row's aside": () => <Sheet.Row icon="mdi:lamp" name="Lamp" aside={<Held />} />,
};

describe("a part builds what it is handed once", () => {
  it.each(Object.entries(PARTS))("%s", (_, part) => {
    const { unmount } = render(() => (
      <Cell>
        <Widget>{part()}</Widget>
      </Cell>
    ));
    expect(screen.getAllByText("held")).toHaveLength(1);
    expect(standing).toBe(1);
    unmount();
    expect(standing).toBe(0);
  });
});
