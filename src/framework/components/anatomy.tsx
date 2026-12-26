import { Badge, Button, Icon, Select, ToggleGroup, ToggleGroupItem } from "@glasshome/ui/solid";
import {
  children,
  createEffect,
  createMemo,
  createSignal,
  For,
  omit,
  onCleanup,
  Show,
  untrack,
  useContext,
} from "solid-js";
import { type ComponentProps, type JSX } from "@solidjs/web";
import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import { ON_MEANING } from "@glasshome/widget-contract";
import { useEntities } from "@glasshome/sync-layer/solid";
import { DefinitionContext } from "../definition-context";
import { firstEntityKey } from "../first-entity-key";
import type { EntityCommand } from "../hooks/use-entity-command";
import { WidgetCtx } from "../hooks/use-widget-context";
import { InSheet } from "../sheet/in-sheet";
import { widgetNameOf } from "../hooks/widget-name";
import { widgetRegistry } from "../hooks/widget-registry";
import { cn } from "../utils/cn";
import { WidgetIcon } from "./WidgetIcon";

const CHECK = "mdi:check";
const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  typeof v === "object" && v !== null && typeof (v as { then?: unknown }).then === "function";
const ACTION_DONE_MS = 1_600;

export function WidgetHead(props: {
  /** Iconify name; defaults to the manifest's icon, and is the icon the widget's sheet wears. */
  icon?: string;
  /** The large faint icon a compact widget shows in place of the pill; defaults to `icon`, and `""` hides it. */
  glyph?: string;
  /** Small line above the name: a state, a count, a reading. Hidden when it repeats the name. */
  eyebrow?: JSX.Element;
  /** Defaults to the widget's name: the home's own, else its area's or its one entity's name, else the manifest's. */
  name?: JSX.Element;
  /** Chips at the head's end, on widgets tall enough. */
  aside?: JSX.Element;
  /** Draws the icon in the widget's colour instead of muted; defaults to any entity of the first entity setting being on. */
  active?: boolean;
  /** Entities behind the widget; 2 and 3 stack the icon. */
  count?: number;
  class?: string;
}): JSX.Element {
  const registry = widgetRegistry(useContext(WidgetCtx));
  const definition = useContext(DefinitionContext);
  const entityKey = definition ? firstEntityKey(definition.settings) : undefined;
  const entities = entityKey
    ? useEntities(() => (definition?.config()[entityKey] as readonly string[] | undefined) ?? [])
    : undefined;
  const ctx = useContext(WidgetCtx);
  // Resolved once: each read of a JSX prop builds it again.
  const name = createMemo((): JSX.Element => props.name ?? widgetNameOf(ctx, definition));
  const icon = () => props.icon ?? definition?.icon;
  const active = () => props.active ?? entities?.().some((e) => e.on) ?? false;
  // `active` is the icon's look; the shell reports pressed only for a tap on an entity with an on/off meaning.
  const pressed = (): boolean | undefined => {
    const first = entities?.()[0];
    return first && first.kind && first.kind in ON_MEANING
      ? entities?.().some((e) => e.on)
      : undefined;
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
      return () => {
        registry?.setIcon(undefined);
        registry?.setActive(undefined);
        if (registry && untrack(registry.name) === plain) registry.setName(undefined);
      };
    },
  );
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
    <div class={cn("glasshome-widget-head", props.class)} data-part="">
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
        <span class="glasshome-widget-name" data-truncate="a name the home chose">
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
  /** The widget's object art, bottom right, behind the words. */
  art?: JSX.Element;
  class?: string;
  /** A class on the value's text, for a widget that sets its own type (a phrase that wraps, say). */
  valueClass?: string;
}): JSX.Element {
  const value = createMemo(() => props.value);
  const sub = children(() => props.sub);
  const art = children(() => props.art);
  // A new state ("Locked" to "Unlocked", "Off" to "80%") rises in; a reading whose digits tick does not.
  const wording = createMemo(() => {
    const words = value();
    return typeof words === "string" ? words.replace(/[\d\s.,:/%°+\-−]/g, "") : undefined;
  });
  const length = () => {
    const words = value();
    return typeof words === "string" || typeof words === "number"
      ? String(words).length + (props.unit ? 0.5 : 0)
      : undefined;
  };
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
      data-empty={value() === "" && !sub() ? "" : undefined}
    >
      <div class="glasshome-widget-reading">
        <Show when={sub()}>
          <span class="glasshome-widget-sub">{sub()}</span>
        </Show>
        <span
          class={cn("glasshome-widget-reading-value", props.valueClass)}
          data-turn={turn()}
          style={{ "--value-len": length() }}
        >
          {value()}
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

/** The widget's control row: beside the value on a wide widget, under it on a narrow one, hidden on a short one.
    Neighbouring actions join into one group. A press here belongs to the row's controls; the widget only takes a hold from it. */
export function WidgetControls(props: {
  children: JSX.Element;
  /** Always on its own full-width row under the value, on a wide widget too. */
  wide?: boolean;
  /** Stays on a widget two rows tall, where the row is otherwise hidden. */
  keep?: boolean;
}): JSX.Element {
  return (
    <div
      class="glasshome-widget-controls"
      data-part=""
      data-wide={props.wide ? "" : undefined}
      data-keep={props.keep ? "" : undefined}
      role="group"
    >
      {props.children}
    </div>
  );
}

/** Past this many options a pick-one opens as a list instead of a row of segments; swatches stay a row. */
const CHOICE_INLINE_MAX = 6;

// ui's ToggleGroup marks its items aria-pressed; a pick-one is a radio group.
const RadioGroupBox = (p: ComponentProps<"div">) => {
  const rest = omit(p, "role");
  return <div {...rest} role="radiogroup" />;
};
const RadioItem = (p: ComponentProps<"button">) => {
  const rest = omit(p, "aria-pressed");
  return (
    <button
      {...rest}
      type="button"
      role="radio"
      aria-checked={p["aria-pressed"] === "true" ? "true" : "false"}
    />
  );
};

type ChoiceOption = { value: string; label: string; icon?: string; swatch?: string };

const choiceKind = (o: ChoiceOption) => (o.swatch ? "swatch" : o.icon ? undefined : "label");

// A widget face shows an icon alone, named by aria-label; a sheet has room for the label beside it.
const choiceContent = (o: ChoiceOption, inSheet: boolean): JSX.Element => (
  <>
    {o.icon ? <Icon icon={o.icon} /> : null}
    {!o.swatch && (inSheet || !o.icon) ? <span>{o.label}</span> : null}
  </>
);

export function WidgetChoice(props: {
  /** Names the control for screen readers. */
  label?: string;
  /** Defaults to the widget's tone. */
  tone?: string;
  /** The picked option; unset marks none. */
  value?: string;
  options: readonly { value: string; label: string; icon?: string; swatch?: string }[];
  onChange: (value: string) => void;
}): JSX.Element {
  const ctx = useContext(WidgetCtx);
  const inSheet = useContext(InSheet);
  return (
    <Show
      when={props.options.length <= CHOICE_INLINE_MAX || props.options.every((o) => o.swatch)}
      fallback={
        <Select
          aria-label={props.label}
          options={props.options}
          value={props.value}
          onChange={props.onChange}
        />
      }
    >
      <ToggleGroup
        as={RadioGroupBox}
        aria-label={props.label}
        tone={props.tone ?? widgetRegistry(ctx)?.tone()}
        value={props.value ?? null}
        onChange={(v: string | null) => v && props.onChange(v)}
        class="glasshome-widget-choice"
      >
        <For keyed={false} each={props.options}>
          {(o) => (
            <ToggleGroupItem
              as={RadioItem}
              value={o().value}
              aria-label={o().label}
              class="glasshome-widget-choice-item"
              data-kind={choiceKind(o())}
              style={o().swatch ? { "background-color": o().swatch } : undefined}
              data-optional={o().value === props.value ? undefined : ""}
            >
              {choiceContent(o(), inSheet)}
            </ToggleGroupItem>
          )}
        </For>
      </ToggleGroup>
    </Show>
  );
}

/** A control for an action that leaves no state to show (run a scene, press a button, stop a blind): it ticks after the call succeeds. */
export function WidgetAction(props: {
  icon?: string;
  /** Visible label; without one the action is a square icon control named by `aria-label`. */
  children?: JSX.Element;
  "aria-label"?: string;
  /** Pressed: drawn in the widget's colour and announced as pressed. */
  active?: boolean;
  /** Presses do nothing; the control keeps focus. */
  disabled?: boolean;
  /** Only the icon, no glass behind it: for keys that stand on a picture. */
  plain?: boolean;
  /** A function, or a command with no value (`press`, `stop`): a command shows its own busy and done; a function's check shows once the promise it returns resolves, and never for a plain function. */
  run: (() => unknown) | EntityCommand<undefined>;
  class?: string;
}): JSX.Element {
  const [ticked, setTicked] = createSignal(false);
  let timer: TimerHandle | undefined;
  onCleanup(() => systemClock.clearTimeout(timer));
  const held = createMemo(() => props.children);
  const command = () => (typeof props.run === "function" ? undefined : props.run);
  const done = () => ticked() || (command()?.done() ?? false);
  const press = async () => {
    if (props.disabled) return;
    const run = props.run;
    let result: unknown;
    try {
      result = typeof run === "function" ? run() : run.run();
      await result;
    } catch {
      return;
    }
    // A command shows its own done; a toggle shows its state; only work that was awaited ticks.
    if (typeof run !== "function" || props.active !== undefined || !isThenable(result)) return;
    setTicked(true);
    systemClock.clearTimeout(timer);
    timer = systemClock.setTimeout(() => setTicked(false), ACTION_DONE_MS);
  };
  return (
    <Button
      variant={props.plain ? "ghost" : "outline"}
      size={held() ? "md" : "icon"}
      aria-label={props["aria-label"]}
      aria-pressed={props.active === undefined ? undefined : props.active ? "true" : "false"}
      aria-disabled={props.disabled ? "true" : undefined}
      busy={command()?.busy() ?? false}
      class={cn(held() ? "glasshome-widget-control-wide" : "glasshome-widget-control", props.class)}
      data-action=""
      data-plain={props.plain ? "" : undefined}
      data-confirmed={done() || undefined}
      onClick={() => void press()}
    >
      {props.icon ? <Icon icon={done() ? CHECK : props.icon} /> : null}
      {held()}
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

/** A layer over the whole widget, edge to edge and behind the words: a picture, a scene, a chart band. */
export function WidgetLayer(props: { class?: string; children: JSX.Element }): JSX.Element {
  return (
    <div class={cn("glasshome-widget-layer", props.class)} data-part="">
      {props.children}
    </div>
  );
}

/** A picture behind the whole widget, under a scrim that keeps the words readable. */
export function WidgetBackdrop(props: {
  src?: string;
  /** A class on the backdrop; the picture is its `img` child. */
  class?: string;
  children?: JSX.Element;
}): JSX.Element {
  const registry = widgetRegistry(useContext(WidgetCtx));
  createEffect(
    () => props.src,
    (src) => {
      registry?.setBackdrop(src);
      return () => registry?.setBackdrop(undefined);
    },
  );
  return (
    <div class={cn("glasshome-widget-backdrop", props.class)} data-part="">
      <Show when={props.src}>{(src) => <img src={src()} alt="" />}</Show>
      {props.children}
    </div>
  );
}
