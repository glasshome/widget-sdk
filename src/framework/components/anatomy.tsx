import {
  Badge,
  Button,
  ButtonGroup,
  Icon,
  ToggleGroup,
  ToggleGroupItem,
} from "@glasshome/ui/solid";
import {
  children,
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
  useContext,
} from "solid-js";
import { type JSX } from "@solidjs/web";
import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import { ON_MEANING } from "@glasshome/widget-contract";
import { useEntities } from "@glasshome/sync-layer/solid";
import { DefinitionContext } from "../definition-context";
import { firstEntityKey } from "../first-entity-key";
import { WidgetCtx } from "../hooks/use-widget-context";
import { widgetRegistry } from "../hooks/widget-registry";
import { catalogLookup } from "../i18n/lookup";
import { sdkI18n } from "../i18n/sdk-text";
import { cn } from "../utils/cn";
import { WidgetIcon } from "./WidgetIcon";

const CHECK = "mdi:check";
const ACTION_DONE_MS = 1_600;

export function WidgetHead(props: {
  /** Iconify name; defaults to the manifest's icon, and is the icon the widget's sheet wears. */
  icon?: string;
  /** The large faint icon a compact tile shows in place of the pill; defaults to `icon`, and `""` hides it. */
  glyph?: string;
  /** Small line above the name: a state, a count, a reading. Hidden when it repeats the name. */
  eyebrow?: JSX.Element;
  /** Defaults to the widget's own name from its manifest. */
  name?: JSX.Element;
  /** The name is one the home chose (a title, an entity's name): a long one is cut by design. A word the widget's own catalog supplies stays checked. */
  homeName?: boolean;
  /** Chips at the head's end, on tiles tall enough. */
  aside?: JSX.Element;
  /** Draws the icon in the widget's colour instead of muted; defaults to any entity of the first entity setting being on. */
  active?: boolean;
  /** Entities behind the tile; 2 and 3 stack the icon. */
  count?: number;
}): JSX.Element {
  const registry = widgetRegistry(useContext(WidgetCtx));
  const definition = useContext(DefinitionContext);
  const entityKey =
    definition && untrack(() => props.active) === undefined
      ? firstEntityKey(definition.settings)
      : undefined;
  const entities = entityKey
    ? useEntities(() => (definition?.config()[entityKey] as readonly string[] | undefined) ?? [])
    : undefined;
  const ctx = useContext(WidgetCtx);
  const name = (): JSX.Element =>
    props.name ?? catalogLookup(ctx?.i18n?.())?.("manifest.name") ?? definition?.name;
  const icon = () => props.icon ?? definition?.icon;
  const active = () => props.active ?? entities?.().some((e) => e.on) ?? false;
  // A shell reports pressed only for a toggle: an `active` the widget states, or an entity with an on/off meaning.
  const pressed = (): boolean | undefined => {
    if (props.active !== undefined) return props.active;
    const first = entities?.()[0];
    return first && first.kind && first.kind in ON_MEANING ? active() : undefined;
  };
  const confirmed = () => registry?.pressed() ?? false;
  createEffect(
    () => {
      const n = name();
      return [icon(), pressed(), typeof n === "string" ? n : undefined] as const;
    },
    ([iconName, on, plain]) => {
      registry?.setIcon(iconName);
      registry?.setActive(on);
      registry?.setName(plain);
    },
  );
  onCleanup(() => {
    registry?.setIcon(undefined);
    registry?.setActive(undefined);
    if (registry?.name() === name()) registry?.setName(undefined);
  });
  // Resolved once: reading a JSX prop twice (Show + body) rebuilds its DOM on every change.
  const eyebrow = children(() => props.eyebrow);
  const aside = children(() => props.aside);
  const repeatsName = () => {
    const e = eyebrow();
    const n = name();
    return (
      typeof e === "string" &&
      typeof n === "string" &&
      e.trim().toLowerCase() === n.trim().toLowerCase()
    );
  };
  const glyph = () => props.glyph ?? icon();
  return (
    <div class="glasshome-widget-head" data-part="">
      <Show when={icon()}>
        {(name) => (
          <WidgetIcon
            icon={<Icon icon={confirmed() ? CHECK : name()} />}
            entityCount={props.count}
            color={active() || confirmed() ? undefined : "var(--muted-foreground)"}
            class="glasshome-widget-head-icon"
          />
        )}
      </Show>
      <div class="glasshome-widget-head-text">
        <Show when={eyebrow() && !repeatsName()}>
          <span class="glasshome-widget-eyebrow">{eyebrow()}</span>
        </Show>
        <span
          class="glasshome-widget-name"
          data-truncate={props.homeName ? "a name the home chose" : undefined}
        >
          {name()}
        </span>
      </div>
      <Show when={aside()}>
        <div class="glasshome-widget-head-aside">{aside()}</div>
      </Show>
      <Show when={glyph()}>
        {(name) => (
          <div class="glasshome-widget-glyph" aria-hidden="true">
            <Icon icon={confirmed() ? CHECK : name()} />
          </div>
        )}
      </Show>
    </div>
  );
}

export function WidgetHero(props: {
  value: JSX.Element;
  unit?: string;
  /** Small line above the value. */
  sub?: JSX.Element;
  /** The tile's object art, bottom right, behind the words. */
  art?: JSX.Element;
  class?: string;
}): JSX.Element {
  const sub = children(() => props.sub);
  const art = children(() => props.art);
  // A new state ("Locked" to "Unlocked", "Off" to "80%") rises in; a reading whose digits tick does not.
  const wording = createMemo(() =>
    typeof props.value === "string" ? props.value.replace(/[\d\s.,:/%°+\-−]/g, "") : undefined,
  );
  const length = () =>
    typeof props.value === "string" || typeof props.value === "number"
      ? String(props.value).length + (props.unit ? 0.5 : 0)
      : undefined;
  const [turn, setTurn] = createSignal<"a" | "b" | undefined>();
  createEffect(
    wording,
    () => {
      setTurn((t) => (t === "a" ? "b" : "a"));
    },
    { defer: true },
  );
  return (
    <div
      class={cn("glasshome-widget-hero", props.class)}
      data-part=""
      data-art={art() ? "" : undefined}
      data-empty={props.value === "" && !sub() ? "" : undefined}
    >
      <div class="glasshome-widget-reading">
        <Show when={sub()}>
          <span class="glasshome-widget-sub">{sub()}</span>
        </Show>
        <span
          class="glasshome-widget-reading-value"
          data-turn={turn()}
          style={{ "--value-len": length() }}
        >
          {props.value}
          <Show when={props.unit}>
            <span class="glasshome-widget-unit" data-degree={props.unit === "°" || undefined}>
              {props.unit}
            </span>
          </Show>
        </span>
      </div>
      <Show when={art()}>
        <div class="glasshome-widget-art">{art()}</div>
      </Show>
    </div>
  );
}

/** The tile's control row: beside the value on a wide tile, under it on a narrow one, hidden on a short one.
    A press here belongs to the row's controls; the widget only takes a hold from it. */
export function WidgetControls(props: { children: JSX.Element }): JSX.Element {
  return (
    <div class="glasshome-widget-controls" data-part="">
      {props.children}
    </div>
  );
}

export function WidgetStepper(props: {
  label: string;
  onStep: (direction: -1 | 1) => void;
}): JSX.Element {
  const { text } = sdkI18n();
  return (
    <ButtonGroup aria-label={props.label} class="glasshome-widget-stepper">
      <Button
        variant="outline"
        size="icon"
        aria-label={text("sdk.slider.lower")}
        class="glasshome-widget-control"
        onClick={() => props.onStep(-1)}
      >
        <Icon icon="mdi:minus" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label={text("sdk.slider.raise")}
        class="glasshome-widget-control"
        onClick={() => props.onStep(1)}
      >
        <Icon icon="mdi:plus" />
      </Button>
    </ButtonGroup>
  );
}

export function WidgetChoice(props: {
  label: string;
  tone?: string;
  value: string;
  options: { value: string; icon: string; label: string }[];
  onChange: (value: string) => void;
}): JSX.Element {
  return (
    <ToggleGroup
      aria-label={props.label}
      tone={props.tone}
      value={props.value}
      onChange={(v: string | null) => v && props.onChange(v)}
      class="glasshome-widget-choice"
    >
      <For keyed={false} each={props.options}>
        {(o) => (
          <ToggleGroupItem
            value={o().value}
            aria-label={o().label}
            class="glasshome-widget-control"
            data-optional={o().value === props.value ? undefined : ""}
          >
            <Icon icon={o().icon} />
          </ToggleGroupItem>
        )}
      </For>
    </ToggleGroup>
  );
}

/** A control for an action that leaves no state to show (run a scene, press a button, stop a blind): it ticks after the call succeeds. */
export function WidgetAction(props: {
  icon: string;
  /** Visible label; without one the action is a square icon control named by `aria-label`. */
  children?: JSX.Element;
  "aria-label"?: string;
  run: () => unknown;
  class?: string;
}): JSX.Element {
  const [done, setDone] = createSignal(false);
  let timer: TimerHandle | undefined;
  onCleanup(() => systemClock.clearTimeout(timer));
  const press = async () => {
    try {
      await props.run();
    } catch {
      return;
    }
    setDone(true);
    systemClock.clearTimeout(timer);
    timer = systemClock.setTimeout(() => setDone(false), ACTION_DONE_MS);
  };
  return (
    <Button
      variant="outline"
      size={props.children ? "md" : "icon"}
      aria-label={props["aria-label"]}
      class={cn(
        props.children ? "glasshome-widget-control-wide" : "glasshome-widget-control",
        props.class,
      )}
      data-confirmed={done() || undefined}
      onClick={() => void press()}
    >
      <Icon icon={done() ? CHECK : props.icon} />
      {props.children}
    </Button>
  );
}

export function WidgetChip(props: {
  icon?: string;
  tone?: string;
  children: JSX.Element;
}): JSX.Element {
  return (
    <Badge tone={props.tone ?? "var(--muted-foreground)"} class="gap-1 tabular-nums">
      <Show when={props.icon}>{(icon) => <Icon icon={icon()} />}</Show>
      {props.children}
    </Badge>
  );
}

/** A layer over the whole tile, edge to edge and behind the words: a picture, a scene, a chart band. */
export function WidgetLayer(props: { class?: string; children: JSX.Element }): JSX.Element {
  return (
    <div class={cn("glasshome-widget-layer", props.class)} data-part="">
      {props.children}
    </div>
  );
}

/** A picture behind the whole tile, under a scrim that keeps the words readable. */
export function WidgetBackdrop(props: { src?: string; children?: JSX.Element }): JSX.Element {
  const registry = widgetRegistry(useContext(WidgetCtx));
  createEffect(
    () => props.src,
    (src) => {
      registry?.setBackdrop(src);
    },
  );
  onCleanup(() => registry?.setBackdrop(undefined));
  return (
    <div class="glasshome-widget-backdrop" data-part="">
      <Show when={props.src}>{(src) => <img src={src()} alt="" />}</Show>
      {props.children}
    </div>
  );
}
