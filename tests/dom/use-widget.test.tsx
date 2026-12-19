import { materialTerms, FROSTED } from "@glasshome/ui/tokens";
import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { useWidget, type WidgetHandle } from "../../src/framework/hooks/use-widget";

const olderHost = (extra: Partial<HostWidgetContext> = {}) =>
  ({
    updateConfig: vi.fn(),
    callService: vi.fn(),
    canCall: () => true,
    onHoldable: () => {},
    onHeld: () => {},
    material: () => ({ id: "frosted", terms: materialTerms(FROSTED) }),
    ...extra,
  }) as unknown as HostWidgetContext;

function mount(host: HostWidgetContext) {
  const [width, setWidth] = createSignal(240);
  const [offset, setOffset] = createSignal(0);
  let widget: WidgetHandle | undefined;
  const Body = () => {
    widget = useWidget();
    return (
      <div style={{ width: `${width()}px`, height: "160px", "margin-top": `${offset()}px` }}>
        <Widget />
      </div>
    );
  };
  const view = render(() => (
    <WidgetCtx value={host}>
      <Body />
    </WidgetCtx>
  ));
  if (!widget) throw new Error("the body did not run");
  return {
    view,
    widget,
    resizeShell: (w: number) => {
      setWidth(w);
      flush();
    },
    scrollShellOut: () => {
      setOffset(100_000);
      flush();
    },
  };
}

describe("useWidget", () => {
  it("is one frozen handle of thirteen members, with no host call on it", () => {
    const { widget } = mount(olderHost());
    expect(Object.keys(widget).sort()).toEqual([
      "asset",
      "closeSheet",
      "colorScheme",
      "dashboard",
      "material",
      "member",
      "name",
      "openSheet",
      "reducedMotion",
      "size",
      "state",
      "updateConfig",
      "visible",
    ]);
    expect(Object.isFrozen(widget)).toBe(true);
    expect((widget as unknown as Record<string, unknown>).callService).toBeUndefined();
    expect((widget as unknown as Record<string, unknown>).developer).toBeUndefined();
  });

  it("falls back where the host passes nothing", () => {
    const { widget } = mount(olderHost());
    expect(widget.member()).toBeNull();
    expect(widget.dashboard()).toBeNull();
    expect(widget.colorScheme()).toBe("light");
    expect(widget.asset("hero.png")).toBeNull();
    expect(Object.isFrozen(widget.material().terms)).toBe(true);
    expect(widget.material().id).toBe("frosted");
  });

  it("maps the host's viewer to a member, and a nameless viewer to nobody", () => {
    expect(mount(olderHost({ viewer: () => ({ name: "Ana" }) })).widget.member()).toEqual({
      name: "Ana",
    });
    expect(mount(olderHost({ viewer: () => ({ name: null }) })).widget.member()).toBeNull();
  });

  it("returns the same member object while the name is unchanged", () => {
    const { widget } = mount(olderHost({ viewer: () => ({ name: "Ana" }) }));
    expect(widget.member()).toBe(widget.member());
  });

  it("reads the size the shell measures and whether the shell is in view", async () => {
    const { widget, resizeShell, scrollShellOut } = mount(olderHost());
    expect(widget.size()).toEqual({ width: 0, height: 0 });
    expect(widget.visible()).toBe(true);
    resizeShell(320);
    await expect.poll(() => widget.size()).toEqual({ width: 320, height: 160 });
    scrollShellOut();
    await expect.poll(() => widget.visible()).toBe(false);
  });

  it("throws outside a widget", () => {
    expect(() => render(() => <Outside />)).toThrow("useWidget must be used within a widget");
  });
});

const Outside = () => {
  useWidget();
  return null;
};
