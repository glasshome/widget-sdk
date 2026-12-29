import { type HomeFacts, useEntity, useHome } from "@glasshome/sync-layer/solid";
import { type Command, COMMANDS, isKind, type ValueOf } from "@glasshome/widget-contract";
import { type Accessor, createMemo, Show, untrack, useContext } from "solid-js";
import { type JSX } from "@solidjs/web";
import { rowOf } from "../commands/table";
import type { EntityView } from "../types";
import { type EntityCommand, holdCommand, useEntityCommand } from "../hooks/use-entity-command";
import { WidgetCtx } from "../hooks/use-widget-context";
import { SheetRow } from "./sheet-row";

const WHOLE = { min: 0, max: 100, step: 1 };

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

/** Rows from several places keep the place in their names: it tells them apart. */
export const inSeveralPlaces = (entities: readonly EntityView[]) =>
  new Set(entities.flatMap((e) => e.areaId ?? [])).size > 1;

const ignore = () => {};

/** A boolean word flips what the entity reports; a word with no value presses. */
function tapRun(command: EntityCommand<ValueOf<Command>>): Promise<void> {
  return COMMANDS[command.command].value === "boolean"
    ? command.run(!command.value())
    : command.run(undefined);
}

/**
 * A row for any entity, drawn and wired from its domain: a light dims, a cover
 * opens, a lock locks. The row a section's `rows` and every group sheet draw.
 * A command the widget's grant refuses draws no control; the row still reads.
 */
export function SheetEntityRow(props: {
  entityId: string;
  /** A place the sheet names when the entity has no area of its own; dropped from the front of the entity's name. */
  within?: string;
  /** The rows beside it stand in other places, so its name stays whole. */
  mixed?: boolean;
  /** The home the caller already reads, so a section builds it once for all its rows. */
  home?: Accessor<HomeFacts>;
  onHold?: () => void;
}): JSX.Element {
  const entity = useEntity(() => props.entityId);
  const canRun = useContext(WidgetCtx)?.canRun;
  return (
    <Show when={entity()}>
      {(e) => {
        const row = untrack(() => rowOf(e()));
        const id = () => e().id;
        const home = props.home ?? useHome();
        const place = () => {
          const area = e().areaId;
          return (area ? home().area(area)?.name : undefined) ?? props.within;
        };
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
        const isOn = () => e().on;
        const slide = createMemo(() => {
          const v = level();
          if (!slideCommand || !slidable() || v === undefined) return undefined;
          return {
            value: v,
            range: bounds(),
            onChange: (next: number) => holdCommand(slideCommand, next),
            onCommit: (next: number) => void slideCommand.run(next).catch(ignore),
          };
        });
        return (
          <SheetRow
            icon={(() => {
              const own = row.icon;
              // A state-drawn icon (an open lock) outranks the entity's resting default.
              if (typeof own === "function") return own(e());
              return (
                e().icon ?? COVER_ICON[e().kind === "cover" ? (e().deviceClass ?? "") : ""] ?? own
              );
            })()}
            name={trimPlace(e().friendlyName ?? e().id, props.mixed ? undefined : place())}
            state={row.state(e())}
            tone={(() => {
              const t = row.tone;
              return typeof t === "function" ? t(e()) : t;
            })()}
            active={isOn()}
            slide={slide()}
            fill={(() => {
              const v = level();
              if (!slideCommand || slidable() || v === undefined || !isOn()) return undefined;
              const b = bounds();
              return ((v - b.min) / (b.max - b.min || 1)) * 100;
            })()}
            tap={(() => {
              const t = tap();
              return t ? () => void tapRun(t).catch(ignore) : undefined;
            })()}
            hold={props.onHold}
          />
        );
      }}
    </Show>
  );
}
