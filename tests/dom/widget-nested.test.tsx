import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Widget } from "../../src/framework/core/Widget";
import { widgetRegistry } from "../../src/framework/hooks/widget-registry";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { type HostWidgetContext, WidgetCtx } from "../../src/framework/hooks/use-widget-context";

function setup(inner: { nested: boolean; withHead?: boolean }) {
  const onShell = vi.fn();
  const onHoldable = vi.fn();
  const host: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    onShell,
    onHoldable,
  };
  const view = render(() => (
    <WidgetCtx value={host}>
      <Widget tone="info">
        <Widget nested={inner.nested} tone="warning">
          {inner.withHead ? <Widget.Head icon="mdi:lamp" name="Lamp" /> : <span />}
        </Widget>
      </Widget>
    </WidgetCtx>
  ));
  return { onShell, onHoldable, view, host };
}

describe("a nested Widget", () => {
  it("draws its own shell and reports nothing to the host", () => {
    const { onShell, view } = setup({ nested: true });
    expect(onShell.mock.calls.map((c) => c[0]?.tone)).toEqual(["var(--tone-info)"]);
    expect(onShell.mock.lastCall?.[0]).toEqual({ tone: "var(--tone-info)", lift: null });
    expect(view.container.querySelectorAll(".glasshome-widget")).toHaveLength(2);
    expect(view.container.querySelectorAll(".glass-halo")).toHaveLength(1);
  });

  // test-change-ok: R-50 the outer widget holds to its settings, so only its own report reaches the host
  it("reports holdable once, for the outer widget alone", () => {
    const { onHoldable } = setup({ nested: true });
    expect(onHoldable.mock.calls).toEqual([[true]]);
  });

  it("keeps a nested head's icon out of the outer widget's registry", () => {
    const { host } = setup({ nested: true, withHead: true });
    flush();
    expect(widgetRegistry(host)?.icon()).toBeUndefined();
  });

  it("a head outside any nested widget does reach the host's registry", () => {
    const host: HostWidgetContext = { ...STANDALONE_HOST, updateConfig: () => {} };
    render(() => (
      <WidgetCtx value={host}>
        <Widget>
          <Widget.Head icon="mdi:lamp" name="Lamp" />
        </Widget>
      </WidgetCtx>
    ));
    flush();
    expect(widgetRegistry(host)?.icon()).toBe("mdi:lamp");
  });

  it("wears the frost as its default backdrop", async () => {
    const { view } = setup({ nested: true });
    flush();
    const shell = view.container.querySelector<HTMLElement>(".glasshome-widget");
    if (!shell) throw new Error("widget shell did not render");
    const backdrop = getComputedStyle(shell).getPropertyValue("--widget-backdrop");
    expect(backdrop).toContain("blur(24px)");
    expect(backdrop).toContain("saturate(");
  });
});
