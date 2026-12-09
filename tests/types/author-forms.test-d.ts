import type { ComponentProps } from "solid-js";
import { expectTypeOf, test } from "vitest";
import {
  type Kind,
  Sheet,
  type SheetAction,
  useEntity,
  useEntityCommand,
  useWidget,
  useWidgetGestures,
} from "../../src/index";
// @ts-expect-error the host's catalogs live on ./host, never on the author entry
import type { WidgetI18n as EntryI18n } from "../../src/index";
import type { WidgetI18n } from "../../src/host";

declare const id: () => string;

test("a sheet action runs a no-value command as useEntityCommand returns it", () => {
  const forms = () => {
    const scene = useEntity(() => `scene.${id()}`);
    const cover = useEntity(() => `cover.${id()}`);
    const press = useEntityCommand(scene, "press");
    const stop = useEntityCommand(cover, "stop");
    const widget = useWidget();
    widget.openSheet({
      title: "Go",
      actions: [
        { label: "Stop", run: stop },
        { label: "Go", run: press },
      ],
    });
    const action: SheetAction = { label: "Go", run: press };
    return action;
  };
  expectTypeOf(forms).returns.toEqualTypeOf<SheetAction>();
});

test("a valued command takes its value, a no-value command none", () => {
  const forms = () => {
    const lamp = useEntity(() => `light.${id()}`);
    const scene = useEntity(() => `scene.${id()}`);
    const level = useEntityCommand(lamp, "level");
    const press = useEntityCommand(scene, "press");
    // @ts-expect-error a level needs the value it sets
    void level.run();
    void level.run(40);
    void press.run();
  };
  expectTypeOf(forms).returns.toBeVoid();
});

test("useWidgetGestures takes the hold and slide <Widget> takes", () => {
  const forms = () => {
    const lamp = useEntity(() => `light.${id()}`);
    const level = useEntityCommand(lamp, "level");
    const hold = () => {};
    const tap = () => {};
    useWidgetGestures(() => ({ tap, hold }));
    useWidgetGestures(() => ({ slide: level }));
    useWidgetGestures(() => ({
      slide: { value: 1, onChange: () => {}, range: { min: 0, max: 10, step: 1 } },
    }));
    // @ts-expect-error hold is a function, as on <Widget>
    useWidgetGestures(() => ({ hold: { action: hold } }));
  };
  expectTypeOf(forms).returns.toBeVoid();
});

test("Sheet.Row slides the plain form with a range, or a command", () => {
  type RowSlide = ComponentProps<typeof Sheet.Row>["slide"];
  const forms = () => {
    const lamp = useEntity(() => `light.${id()}`);
    const level = useEntityCommand(lamp, "level");
    const plain: RowSlide = { value: 1, onChange: () => {}, range: { min: 0, max: 10 } };
    const command: RowSlide = level;
    // @ts-expect-error the range is one object, as on <Widget slide>
    const flat: RowSlide = { value: 1, onChange: () => {}, min: 0 };
    return [plain, command, flat];
  };
  expectTypeOf(forms).returns.toBeArray();
});

test("the entry names a kind, and the host names its catalogs", () => {
  expectTypeOf<"light">().toMatchTypeOf<Kind>();
  expectTypeOf<WidgetI18n>().toHaveProperty("catalog");
  expectTypeOf<EntryI18n>().toBeAny();
});
