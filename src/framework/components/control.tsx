import {
  Button,
  ButtonGroup,
  ColorDisc,
  Icon,
  Slider,
  Switch,
  TemperatureBar,
} from "@glasshome/ui/solid";
import { type Command, COMMANDS, type ValueOf } from "@glasshome/widget-contract";
import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import { onCleanup, Show, untrack } from "solid-js";
import { type JSX } from "@solidjs/web";
import { CONTROLS, type ControlRow } from "../commands/table";
import { SLIDE_PACE_MS } from "../gestures/widget-slide";
import {
  commandView,
  commandViews,
  type EntityCommand,
  holdCommand,
  sendHeld,
} from "../hooks/use-entity-command";
import { sdkI18n } from "../i18n/sdk-text";
import type { SdkKey } from "../../locales/compiled/en";
import { toneCss, type Tone } from "../theming";
import type { EntityView } from "../types";
import { WidgetAction, WidgetChoice } from "./anatomy";

type Band = { low: number; high: number };
type Range = { min: number; max: number; step?: number };
type Bounds = Required<Range>;
type Option = { value: string; label: string; icon?: string; swatch?: string };

/** The words whose row draws on a widget's face. */
export type FaceWord = {
  [C in Command]: (typeof CONTROLS)[C] extends { face: string } ? C : never;
}[Command];
/** The words with a row: every word but `arm`. */
export type SheetWord = {
  [C in Command]: (typeof CONTROLS)[C] extends ControlRow ? C : never;
}[Command];

type Ranged = {
  value: number;
  onChange(v: number): void;
  onCommit?(v: number): void;
  range?: Range;
};
type Picked = { value: string; onChange(v: string): void; options: readonly Option[] };

export type ControlProps<C extends Command> = {
  label?: string;
  /** One of the six tone names, or any CSS colour; defaults to the widget's. */
  tone?: Tone | (string & {});
} & ({ command: EntityCommand<ValueOf<C>, C> } | Ranged | Picked);

type Place = "face" | "sheet";
type Kind = NonNullable<ControlRow["face"]> | ControlRow["sheet"];
type AnyCommand = EntityCommand<unknown>;

const WHOLE: Bounds = { min: 0, max: 100, step: 1 };
const KELVIN: Bounds = { min: 2000, max: 6500, step: 1 };
// A lamp that reports no colour starts the disc and the kelvin bar at a soft white.
const SOFT_WHITE = { h: 36, s: 42 };
const SOFT_WHITE_K = 2700;
const HEAT = "var(--tone-danger)";
const COOL = "var(--tone-info)";
const STATE_FIELDS = new Set(["mode", "preset", "fanMode"]);
// Words whose options the contract fixes carry the SDK's own names for them.
const OPTION_WORDS: Partial<Record<Command, Record<string, SdkKey>>> = {
  repeat: {
    off: "sdk.option.repeat-off",
    all: "sdk.option.repeat-all",
    one: "sdk.option.repeat-one",
  },
  direction: { forward: "sdk.option.direction-forward", reverse: "sdk.option.direction-reverse" },
};
const ACTION_ICONS: Partial<Record<Command, string>> = {
  stop: "mdi:stop",
  next: "mdi:skip-next",
  previous: "mdi:skip-previous",
  press: "mdi:gesture-tap-button",
};

const ignore = () => {};
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const clamp = (v: number, { min, max }: Bounds) => Math.min(Math.max(v, min), max);
const isBand = (v: unknown): v is Band =>
  typeof v === "object" && v !== null && "low" in v && "high" in v;

/** A whole number of steps from `value`; a band moves both ends and keeps its width inside the range. */
function stepped(value: number | Band, direction: -1 | 1, range: Bounds): number | Band {
  const by = direction * range.step;
  if (!isBand(value)) return clamp(round6(value + by), range);
  const room = by > 0 ? range.max - value.high : range.min - value.low;
  const move = by > 0 ? Math.min(by, room) : Math.max(by, room);
  return { low: round6(value.low + move), high: round6(value.high + move) };
}

/** Sends at once, then at most once per pace with the last value pushed; a value still held at unmount goes out. */
function createPace<V>(send: (value: V) => void) {
  let last = -Infinity;
  let timer: TimerHandle | undefined;
  let pending: { value: V } | undefined;
  const flush = () => {
    systemClock.clearTimeout(timer);
    timer = undefined;
    const held = pending;
    pending = undefined;
    if (!held) return;
    last = systemClock.now();
    send(held.value);
  };
  // A send runs an action, which no disposal may call.
  onCleanup(() => queueMicrotask(flush));
  return {
    /** True when the value went out at once. */
    push(value: V): boolean {
      pending = { value };
      const wait = last + SLIDE_PACE_MS - systemClock.now();
      if (wait <= 0) {
        flush();
        return true;
      }
      timer ??= systemClock.setTimeout(flush, wait);
      return false;
    },
    drop() {
      systemClock.clearTimeout(timer);
      timer = undefined;
      pending = undefined;
    },
  };
}

function Stepper(props: { label?: string; onStep: (direction: -1 | 1) => void }): JSX.Element {
  const { text } = sdkI18n();
  const name = (key: "decrease" | "increase", bare: "lower" | "raise") =>
    props.label ? text(`sdk.control.${key}`, { label: props.label }) : text(`sdk.slider.${bare}`);
  return (
    <ButtonGroup aria-label={props.label} class="glasshome-widget-stepper">
      <Button
        variant="outline"
        size="icon"
        aria-label={name("decrease", "lower")}
        class="glasshome-widget-control"
        onClick={() => props.onStep(-1)}
      >
        <Icon icon="mdi:minus" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label={name("increase", "raise")}
        class="glasshome-widget-control"
        onClick={() => props.onStep(1)}
      >
        <Icon icon="mdi:plus" />
      </Button>
    </ButtonGroup>
  );
}

/** A slider whose key steps commit at once, through `onKey`; a drag commits on release. */
function Track(props: {
  label?: string;
  values: number[];
  range: Bounds;
  tone?: string | [string, string];
  thumbColors?: string[];
  markers?: number[];
  apart?: number;
  onChange: (values: number[]) => void;
  onKey: (values: number[]) => void;
  onCommit: (values: number[]) => void;
}): JSX.Element {
  let keyed = false;
  const listen = (el: HTMLElement) => {
    el.addEventListener("keydown", () => (keyed = true), { capture: true });
    el.addEventListener("pointerdown", () => (keyed = false), { capture: true });
  };
  return (
    <div ref={listen} class="glasshome-sheet-control">
      <Slider
        value={props.values}
        min={props.range.min}
        max={props.range.max}
        step={props.range.step}
        fillTone={props.tone}
        thumbColors={props.thumbColors}
        markers={props.markers}
        minStepsBetweenThumbs={props.apart}
        aria-label={props.label}
        onChange={(values) => (keyed ? props.onKey(values) : props.onChange(values))}
        onChangeEnd={(values) => {
          if (keyed) keyed = false;
          else props.onCommit(values);
        }}
      />
    </div>
  );
}

// Home Assistant clamps a colour temperature to each lamp; every other ranged word refuses a value outside a target's range.
const CLAMPED_PER_TARGET: ReadonlySet<Command> = new Set(["colorTemp"]);

/** What a value may be across every target: the union where each target clamps for itself, else what all of them take. */
function rangeOf(views: readonly EntityView[], word: Command): Bounds {
  const fallback = word === "colorTemp" ? KELVIN : WHOLE;
  const own = views.flatMap((view) => {
    const range = (view.range as Partial<Record<Command, Range>>)[word];
    return range ? [range] : [];
  });
  const [first] = own;
  if (!first) return fallback;
  const step = first.step ?? fallback.step;
  const mins = own.map((r) => r.min);
  const maxes = own.map((r) => r.max);
  if (CLAMPED_PER_TARGET.has(word))
    return { min: Math.min(...mins), max: Math.max(...maxes), step };
  const shared = { min: Math.max(...mins), max: Math.min(...maxes), step };
  return shared.min <= shared.max ? shared : { ...first, step };
}

function optionsOf(view: EntityView | undefined, word: Command): Option[] {
  const listed: readonly string[] =
    (view?.options as Partial<Record<Command, readonly string[]>> | undefined)?.[word] ??
    (COMMANDS[word] as { options?: readonly string[] }).options ??
    [];
  const { translateState, text } = sdkI18n();
  const field = STATE_FIELDS.has(word) ? (word as "mode") : undefined;
  const own = OPTION_WORDS[word];
  return listed.map((value) => {
    const key = own?.[value];
    if (key) return { value, label: text(key) };
    const said = view ? translateState(view, { field, value }) : value;
    const label =
      said === value ? value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ") : said;
    return { value, label };
  });
}

type Drawn = {
  command: AnyCommand;
  label?: string;
  tone?: string;
};

function CommandControl(props: Drawn & { place: Place }): JSX.Element {
  const command = untrack(() => props.command);
  const word = command.command;
  const row: ControlRow | null = CONTROLS[word];
  const kind = (props.place === "face" ? row?.face : row?.sheet) ?? undefined;
  if (kind === undefined) return null;
  return DRAW[kind]({
    command,
    get label() {
      return props.label;
    },
    get tone() {
      return props.tone;
    },
  });
}

function commandParts(command: AnyCommand) {
  const word = command.command;
  const view = () => commandView(command);
  const range = () => rangeOf(commandViews(command), word);
  const run = (value?: unknown) => void command.run(value).catch(ignore);
  const drag = createPace<unknown>((value) => void sendHeld(command, value).catch(ignore));
  const keys = createPace<unknown>(run);
  return {
    view,
    range,
    run,
    /** A finger moves it: shown at once, sent at the pace. */
    slide: (value: unknown) => {
      holdCommand(command, value);
      drag.push(value);
    },
    /** A press or a key moves it: sent at once, then at the pace, held between. */
    step: (value: unknown) => {
      if (!keys.push(value)) holdCommand(command, value);
    },
    release: (value: unknown) => {
      drag.drop();
      run(value);
    },
  };
}

function PlayPause(p: Drawn): JSX.Element {
  const { text } = sdkI18n();
  const playing = () => p.command.value() === true;
  return (
    <WidgetAction
      icon={playing() ? "mdi:pause" : "mdi:play"}
      aria-label={p.label ?? text(playing() ? "sdk.control.pause" : "sdk.control.play")}
      active={playing()}
      run={() => p.command.run(!playing())}
    />
  );
}

function ChoiceOf(p: Drawn): JSX.Element {
  const parts = untrack(() => commandParts(p.command));
  return (
    <WidgetChoice
      label={p.label}
      tone={p.tone}
      value={typeof p.command.value() === "string" ? (p.command.value() as string) : undefined}
      options={optionsOf(parts.view(), p.command.command)}
      onChange={(value) => parts.run(value)}
    />
  );
}

function ActionOf(p: Drawn): JSX.Element {
  return (
    <WidgetAction
      icon={ACTION_ICONS[p.command.command]}
      aria-label={p.label}
      run={p.command as EntityCommand<undefined>}
    />
  );
}

const DRAW: Record<Kind, (p: Drawn) => JSX.Element> = {
  pill: (p) => (
    <Button
      variant="outline"
      size="md"
      class="glasshome-widget-control-wide"
      aria-pressed={p.command.value() === true ? "true" : "false"}
      busy={p.command.busy()}
      onClick={() => void p.command.run(p.command.value() !== true).catch(ignore)}
    >
      {p.label}
    </Button>
  ),
  stepper: (p) => {
    const parts = commandParts(p.command);
    return (
      <Stepper
        label={p.label}
        onStep={(direction) => {
          const current = p.command.value();
          if (typeof current !== "number" && !isBand(current)) return;
          parts.step(stepped(current, direction, parts.range()));
        }}
      />
    );
  },
  choice: ChoiceOf,
  // The face's play and pause draws as the sheet's.
  action: (p) => (p.command.command === "playing" ? PlayPause(p) : ActionOf(p)),
  switch: (p) => (
    <div class="glasshome-sheet-control" data-kind="switch">
      <Show when={p.label}>
        <span class="glasshome-sheet-control-label">{p.label}</span>
      </Show>
      <Switch
        checked={p.command.value() === true}
        busy={p.command.busy()}
        aria-label={p.label ?? p.command.command}
        onChange={(checked) => void p.command.run(checked).catch(ignore)}
      />
    </div>
  ),
  slider: (p) => {
    const parts = commandParts(p.command);
    const value = () => {
      const v = p.command.value();
      return typeof v === "number" ? v : parts.range().min;
    };
    return (
      <Track
        label={p.label}
        values={[value()]}
        range={parts.range()}
        tone={p.tone}
        onChange={([v]) => parts.slide(v)}
        onKey={([v]) => parts.step(v)}
        onCommit={([v]) => parts.release(v)}
      />
    );
  },
  band: (p) => {
    const parts = commandParts(p.command);
    const reading = () => {
      const current = parts.view()?.current;
      return typeof current === "number" ? [current] : [];
    };
    const form = (values: number[]): number | Band | undefined => {
      const [low, high] = values;
      if (low === undefined) return undefined;
      return high === undefined ? low : { low, high };
    };
    const values = () => {
      const v = p.command.value();
      if (isBand(v)) return [v.low, v.high];
      return typeof v === "number" ? [v] : [parts.range().min];
    };
    const two = () => values().length === 2;
    return (
      <Track
        label={p.label}
        values={values()}
        range={parts.range()}
        tone={two() ? [HEAT, COOL] : p.tone}
        thumbColors={two() ? [HEAT, COOL] : undefined}
        markers={reading()}
        apart={two() ? 1 : undefined}
        onChange={(v) => parts.slide(form(v))}
        onKey={(v) => parts.step(form(v))}
        onCommit={(v) => parts.release(form(v))}
      />
    );
  },
  kelvin: (p) => {
    const parts = commandParts(p.command);
    const value = () => {
      const v = p.command.value();
      const { min, max } = parts.range();
      return typeof v === "number" ? v : Math.min(Math.max(SOFT_WHITE_K, min), max);
    };
    return (
      <TemperatureBar
        value={value()}
        min={parts.range().min}
        max={parts.range().max}
        aria-label={p.label}
        onChange={(k) => parts.slide(k)}
        onChangeEnd={(k) => parts.release(k)}
      />
    );
  },
  disc: (p) => {
    const parts = commandParts(p.command);
    const value = () => {
      const v = p.command.value() as { h: number; s: number } | undefined;
      return v ?? SOFT_WHITE;
    };
    return (
      <ColorDisc
        class="mx-auto"
        value={value()}
        aria-label={p.label}
        onChange={(c) => parts.slide(c)}
        onChangeEnd={(c) => parts.release(c)}
      />
    );
  },
  play: PlayPause,
};

function PlainStepper(props: Ranged & { label?: string }): JSX.Element {
  const commit = createPace<number>((v) => props.onCommit?.(v));
  return (
    <Stepper
      label={props.label}
      onStep={(direction) => {
        const next = stepped(props.value, direction, { ...WHOLE, ...props.range }) as number;
        props.onChange(next);
        commit.push(next);
      }}
    />
  );
}

function PlainTrack(props: Ranged & { label?: string; tone?: string }): JSX.Element {
  const keys = createPace<number>((v) => props.onCommit?.(v));
  return (
    <Track
      label={props.label}
      values={[props.value]}
      range={{ ...WHOLE, ...props.range }}
      tone={props.tone}
      onChange={([v]) => v !== undefined && props.onChange(v)}
      onKey={([v]) => {
        if (v === undefined) return;
        props.onChange(v);
        keys.push(v);
      }}
      onCommit={([v]) => v !== undefined && props.onCommit?.(v)}
    />
  );
}

type Form = "command" | "options" | "ranged";
type ToneOf = () => string | undefined;

const FORMS: Record<
  Form,
  (props: ControlProps<Command>, place: Place, tone: ToneOf) => JSX.Element
> = {
  command: (props, place, tone) => {
    const p = props as { command: AnyCommand; label?: string };
    return <CommandControl command={p.command} label={p.label} tone={tone()} place={place} />;
  },
  options: (props, _place, tone) => {
    const p = props as Picked & { label?: string };
    return (
      <WidgetChoice
        label={p.label}
        tone={tone()}
        value={p.value}
        options={p.options}
        onChange={(v) => p.onChange(v)}
      />
    );
  },
  ranged: (props, place, tone) => {
    const p = props as Ranged & { label?: string };
    return place === "face" ? <PlainStepper {...p} /> : <PlainTrack {...p} tone={tone()} />;
  },
};

function Control(props: ControlProps<Command>, place: Place): JSX.Element {
  const tone = () => (props.tone ? toneCss(props.tone) : undefined);
  const form = untrack((): Form =>
    "command" in props ? "command" : "options" in props ? "options" : "ranged",
  );
  return FORMS[form](props, place, tone);
}

/** One control on the widget's face: a pill, a stepper, a pick-one or an action, by its command's word; or a plain value or pick-one. */
export function WidgetControl<C extends FaceWord>(props: ControlProps<C>): JSX.Element {
  return Control(props as ControlProps<Command>, "face");
}

/** One control in the sheet: a switch, slider, band, kelvin bar, colour disc, play and pause, pick-one or action, by its command's word. */
export function SheetControl<C extends SheetWord>(props: ControlProps<C>): JSX.Element {
  return Control(props as ControlProps<Command>, "sheet");
}
