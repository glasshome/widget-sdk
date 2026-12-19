import { render } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { vi } from "vitest";
import { defineWidget } from "../../../src/define-widget";
import { readDefinition } from "../../../src/host";
import type { SettingsShape } from "../../../src/framework/config/field";
import { Widget } from "../../../src/framework/core/Widget";
import { STANDALONE_HOST } from "../../../src/framework/hooks/standalone-host";
import { type HostWidgetContext, WidgetCtx } from "../../../src/framework/hooks/use-widget-context";
import type { WidgetDefinitionInput } from "../../../src/types";
import { Cell } from "./cell";

type ShellProps = Omit<Parameters<typeof Widget>[0], "children">;

/** A host that keeps the opener the widget registers and counts the configs it is asked to save. */
export function hostProbe(extra: Partial<HostWidgetContext> = {}) {
  const updateConfig = vi.fn();
  let opener: ((tab?: string) => void) | null = null;
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig,
    registerDialogOpener: (open) => {
      opener = open;
    },
    ...extra,
  };
  return {
    ctx,
    updateConfig,
    open(tab?: string) {
      opener?.(tab);
      flush();
    },
  };
}

/** A real defined widget, `<Widget>` over a head, mounted in a host; the dialog opens through the host's opener. */
export function mountDefined(options: {
  settings?: SettingsShape;
  check?: WidgetDefinitionInput<SettingsShape>["check"];
  config?: () => Record<string, unknown>;
  shell?: ShellProps;
  head?: boolean;
  backdrop?: string;
  host?: Partial<HostWidgetContext>;
  wrap?: (children: JSX.Element) => JSX.Element;
}) {
  const probe = hostProbe(options.host);
  const definition = readDefinition(
    defineWidget({
      manifest: {
        name: "Lamp",
        icon: "mdi:lamp-outline",
        minSize: { w: 1, h: 1 },
        maxSize: { w: 4, h: 4 },
      },
      settings: options.settings ?? {},
      check: options.check,
      component: () => (
        <Widget {...options.shell}>
          {options.backdrop ? <Widget.Backdrop src={options.backdrop} /> : null}
          {options.head === false ? null : <Widget.Head icon="mdi:lamp" name="Lamp" />}
        </Widget>
      ),
    }),
  );
  const Component = definition.component;
  const config = options.config ?? (() => ({}));
  const wrap = options.wrap ?? ((children: JSX.Element) => children);
  const view = render(() => (
    <WidgetCtx value={probe.ctx}>
      {wrap(
        <Cell>
          <Component config={config()} />
        </Cell>,
      )}
    </WidgetCtx>
  ));
  return { ...probe, definition, unmount: view.unmount };
}

/** The problem text drawn under the field the label names, or null when that field shows none. */
export function fieldErrorUnder(label: string): string | null {
  const field = [...document.querySelectorAll('[data-slot="field"]')].find((el) =>
    el.querySelector("label")?.textContent?.includes(label),
  );
  return field?.querySelector('[data-slot="field-error"]')?.textContent ?? null;
}
