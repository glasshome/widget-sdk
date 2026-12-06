import { rawEntityView } from "@glasshome/sync-layer/guest";
import { useEntity } from "@glasshome/sync-layer/solid";
import { type Command, COMMANDS, isKind, type ValueOf } from "@glasshome/widget-contract";
import { createMemo, Show, untrack, useContext } from "solid-js";
import { type JSX } from "@solidjs/web";
import { FALLBACK_ROW, PANEL_ROWS, type PanelRowMeaning } from "../commands/table";
import { type EntityCommand, holdCommand, useEntityCommand } from "../hooks/use-entity-command";
import { WidgetCtx } from "../hooks/use-widget-context";
import type { EntityView } from "../types";
import { PanelRow } from "./panel";

const WHOLE = { min: 0, max: 100, step: 1 };

/** The home's own domain word, which names the row. */
const domainOf = (e: EntityView): string => rawEntityView(e)?.domain ?? e.kind;

const rowOf = (e: EntityView): PanelRowMeaning => {
  const domain = domainOf(e);
  return (Object.hasOwn(PANEL_ROWS, domain) && PANEL_ROWS[domain]) || FALLBACK_ROW;
};

const COVER_ICON: Record<string, string> = {
  garage: "mdi:garage",
  gate: "mdi:gate",
  door: "mdi:door",
  curtain: "mdi:curtains",
  shutter: "mdi:window-shutter",
  awning: "mdi:awning",
};

/** "Living Room Thermostat" in the Living Room reads "Thermostat". */
function trimPlace(name: string, place: string | undefined): string {
  if (!place || name.length <= place.length) return name;
  if (!name.toLowerCase().startsWith(place.toLowerCase())) return name;
  const rest = name.slice(place.length).trim();
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : name;
}

/** Whether a domain has a row with something to press (sensors read as facts instead). */
export function isPanelControllable(domain: string): boolean {
  const row = Object.hasOwn(PANEL_ROWS, domain) ? PANEL_ROWS[domain] : undefined;
  return row?.tap !== undefined || row?.slide !== undefined;
}

const ignore = () => {};

/** A boolean word flips what the entity reports; a word with no value presses. */
function tapRun(command: EntityCommand<ValueOf<Command>>): Promise<void> {
  return COMMANDS[command.command].value === "boolean"
    ? command.run(!command.value())
    : command.run();
}

/**
 * A row for any entity, drawn and wired from its domain: a light dims, a cover
 * opens, a lock locks. The same row the area panel and every group panel use.
 * A command the widget's grant refuses draws no control; the row still reads.
 */
export function PanelEntityRow(props: {
  entityId: string;
  /** Overrides the entity's own name ("Ceiling" instead of "Living room ceiling"). */
  name?: string;
  /** A place the panel already names; dropped from the front of the entity's name. */
  within?: string;
  /** Overrides the domain's icon and tone, so a row matches the widget it sits in. */
  icon?: string;
  tone?: string;
  onHold?: () => void;
}): JSX.Element {
  const entity = useEntity(() => props.entityId);
  const canRun = useContext(WidgetCtx)?.canRun;
  return (
    <Show when={entity()}>
      {(e) => {
        const row = untrack(() => rowOf(e()));
        const id = () => e().id;
        const tapCommand = row.tap ? useEntityCommand(id, row.tap) : undefined;
        const slideCommand = row.slide ? useEntityCommand(id, row.slide) : undefined;
        // Asked once per entity change, never per pointer move: in a sealed realm each ask crosses to the host.
        const allowed = (command: Command) => {
          const kind = e().kind;
          return isKind(kind) && (canRun?.({ kind, command, entityIds: [e().id] }) ?? true);
        };
        const tap = createMemo(() =>
          tapCommand && allowed(tapCommand.command) ? tapCommand : undefined,
        );
        const slidable = createMemo(
          () =>
            slideCommand !== undefined &&
            (e().can as Partial<Record<Command, boolean>>)[slideCommand.command] === true &&
            allowed(slideCommand.command),
        );
        const bounds = () => {
          const word = slideCommand?.command;
          const range = word
            ? (e().range as Partial<Record<Command, typeof WHOLE>>)[word]
            : undefined;
          return range ?? WHOLE;
        };
        const level = () => {
          const v = slideCommand?.value();
          return typeof v === "number" ? v : undefined;
        };
        const isOn = () => (row.active ?? ((v: EntityView) => v.on))(e());
        const slide = createMemo(() => {
          const v = level();
          if (!slideCommand || !slidable() || v === undefined) return undefined;
          return {
            value: v,
            ...bounds(),
            onChange: (next: number) => holdCommand(slideCommand, next),
            onCommit: (next: number) => void slideCommand.run(next).catch(ignore),
          };
        });
        return (
          <PanelRow
            icon={(() => {
              const own = row.icon;
              // A state-drawn icon (an open lock) outranks the entity's resting default.
              if (typeof own === "function") return props.icon ?? own(e());
              return (
                props.icon ??
                e().icon ??
                COVER_ICON[e().kind === "cover" ? (e().deviceClass ?? "") : ""] ??
                own
              );
            })()}
            name={props.name ?? trimPlace(e().friendlyName ?? e().id, props.within)}
            state={row.state(e())}
            tone={(() => {
              if (props.tone) return props.tone;
              const t = row.tone;
              return typeof t === "function" ? t(e()) : t;
            })()}
            on={isOn()}
            slide={slide()}
            fill={(() => {
              const v = level();
              if (!slideCommand || slidable() || v === undefined || !isOn()) return undefined;
              const b = bounds();
              return ((v - b.min) / (b.max - b.min || 1)) * 100;
            })()}
            onTap={(() => {
              const t = tap();
              return t ? () => void tapRun(t).catch(ignore) : undefined;
            })()}
            onHold={props.onHold}
          />
        );
      }}
    </Show>
  );
}
