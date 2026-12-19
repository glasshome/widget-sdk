import { systemClock } from "@glasshome/widget-contract/clock";
import {
  type EntityCommand,
  commandView,
  holdCommand,
  sendHeld,
} from "../hooks/use-entity-command";
import type { BagConfig } from "./use-widget-gestures";

/** A held slide sends at most once per this long and commits on release; a wheel commits after this much quiet. */
export const SLIDE_PACE_MS = 400;

type Band = { low: number; high: number };
type Range = { min: number; max: number; step?: number };

export type PlainSlide = {
  value: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  range?: Range;
  orientation?: "auto" | "horizontal" | "vertical";
  scrollWheelStep?: number;
};

type CommandSlide = EntityCommand<number> | EntityCommand<number | Band>;

export type WidgetSlide = CommandSlide | PlainSlide;

type SlideConfig = NonNullable<BagConfig["slide"]>;

const DEFAULT_RANGE: Required<Range> = { min: 0, max: 100, step: 1 };
// A stray scroll wheel turn never moves a door or a valve.
const WHEEL_OFF = new Set<string>(["cover", "valve"]);

type Slide = { plain: PlainSlide } | { command: EntityCommand<number | Band> };

// An EntityCommand<number> takes a narrower value than the union its band form shares; the shell only passes back what it read.
const split = (slide: WidgetSlide): Slide =>
  typeof slide.value === "function"
    ? { command: slide as EntityCommand<number | Band> }
    : { plain: slide as PlainSlide };

// A stray scroll wheel turn never moves a door or a valve; a thermostat steps its own step.
const wheelStep = (command: string, kind: string | undefined, step: number) => {
  if (kind !== undefined && WHEEL_OFF.has(kind)) return 0;
  return command === "setpoint" ? step : undefined;
};

const share = (value: number, { min, max }: Range) =>
  max > min ? ((value - min) / (max - min)) * 100 : 0;

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** The shell's slide: what the gesture bag runs, and what the fill shows. */
export function createWidgetSlide(source: () => WidgetSlide | undefined) {
  let lastSent = -Infinity;
  const ignore = () => {};

  const commandSlide = (command: EntityCommand<number | Band>): SlideConfig | undefined => {
    const current = command.value();
    if (current === undefined) return undefined;
    const view = commandView(command);
    const range = { ...DEFAULT_RANGE, ...view?.range[command.command] };
    const band = typeof current === "object" ? current : undefined;
    const width = band ? band.high - band.low : 0;
    const form = (value: number) => (band ? { low: value, high: round6(value + width) } : value);
    const send = (value: number) => void command.run(form(value)).catch(ignore);
    return {
      value: band ? band.low : (current as number),
      range: { ...range, max: range.max - width },
      scrollWheelStep: wheelStep(command.command, view?.kind, range.step),
      onChange: (value) => {
        holdCommand(command, form(value));
        const now = systemClock.now();
        if (now - lastSent >= SLIDE_PACE_MS) {
          lastSent = now;
          void sendHeld(command, form(value)).catch(ignore);
        }
      },
      onCommit: (value) => {
        lastSent = -Infinity;
        send(value);
      },
      onCancel: (start) => {
        lastSent = -Infinity;
        send(start);
      },
    };
  };

  const config = (): BagConfig["slide"] => {
    const given = source();
    if (!given) return undefined;
    const slide = split(given);
    if ("command" in slide) return commandSlide(slide.command);
    const { value, onChange, onCommit, range, orientation, scrollWheelStep } = slide.plain;
    return { value, onChange, onCommit, range, orientation, scrollWheelStep };
  };

  /** The slide's value as a share of its range, and whether a finger holds it. */
  const fill = (sliding: boolean) => {
    const given = source();
    if (!given) return undefined;
    const slide = split(given);
    if ("plain" in slide) {
      const { value, range } = slide.plain;
      return { value: share(value, { ...DEFAULT_RANGE, ...range }), dragging: sliding };
    }
    const { command } = slide;
    const current = command.value();
    if (current === undefined) return undefined;
    const range = { ...DEFAULT_RANGE, ...commandView(command)?.range[command.command] };
    const shown = typeof current === "object" ? (current.low + current.high) / 2 : current;
    return { value: share(shown, range), dragging: command.dragging() };
  };

  return { config, fill };
}
