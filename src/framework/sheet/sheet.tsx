import { useEntities, useHome } from "@glasshome/sync-layer/solid";
import { Icon } from "@glasshome/ui/solid";
import { createMemo, For, Show, useContext } from "solid-js";
import { type JSX } from "@solidjs/web";
import { WidgetCtx } from "../hooks/use-widget-context";
import { widgetRegistry } from "../hooks/widget-registry";
import type { EntityView } from "../types";
import { SheetControl } from "../components/control";
import { InSheet } from "./in-sheet";
import { inSeveralPlaces, SheetEntityRow } from "./entity-row";
import { SheetRow } from "./sheet-row";

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/** A labelled grid in the sheet ("Lights", "Playing on"); `rows` draws a row for each entity, and other children follow. */
function SheetSection(props: {
  label?: string;
  rows?: readonly (EntityView | string)[];
  children?: JSX.Element;
}): JSX.Element {
  const registry = widgetRegistry(useContext(WidgetCtx));
  const home = useHome();
  const ids = createMemo(
    () => (props.rows ?? []).map((row) => (typeof row === "string" ? row : row.id)),
    { equals: sameIds },
  );
  const entities = useEntities(ids);
  const mixed = createMemo(() => inSeveralPlaces(entities()));
  return (
    <section class="glasshome-sheet-section">
      <Show when={props.label}>
        <h3 class="glasshome-sheet-label">{props.label}</h3>
      </Show>
      <For keyed={false} each={ids()}>
        {(id) => (
          <SheetEntityRow entityId={id()} within={registry?.name()} mixed={mixed()} home={home} />
        )}
      </For>
      <InSheet value={true}>{props.children}</InSheet>
    </section>
  );
}

export interface SheetFact {
  icon?: string;
  label: string;
  value: string;
}

/** Readings in one strip (window, CO₂, motion): read, never pressed. */
function SheetFacts(props: { items: readonly SheetFact[] }): JSX.Element {
  return (
    <ul class="glasshome-sheet-facts glass">
      <For each={props.items}>
        {(f) => (
          <li class="glasshome-sheet-fact">
            <Show when={f.icon}>
              {(icon) => <Icon icon={icon()} class="glasshome-sheet-fact-icon" />}
            </Show>
            <span class="glasshome-sheet-row-text">
              <span class="glasshome-sheet-fact-label">{f.label}</span>
              <span class="glasshome-sheet-fact-value">{f.value}</span>
            </span>
          </li>
        )}
      </For>
    </ul>
  );
}

/** The parts of a widget's sheet: sections, rows, facts and controls. */
export const Sheet = {
  Section: SheetSection,
  Row: SheetRow,
  Facts: SheetFacts,
  Control: SheetControl,
};
