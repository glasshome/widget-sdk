import { systemClock } from "@glasshome/widget-contract/clock";
import { type EntityCommand, commandView, holdCommand } from "../hooks/use-entity-command";
import { type BagConfig, SLIDE_PACE_MS } from "./use-widget-gestures";

type Band = { low: number; high: number };
type Range = { min: number; max: number; step?: number };

export type PlainSlide = {
  value: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  range?: Range;
  orientation?: "auto" | "horizontal" | "vertical";
  /** False leaves the shell's fill off, for a widget that draws its own. */
  fill?: boolean;
  scrollWheelStep?: number;
};

type CommandSlide = EntityCommand<number> | EntityCommand<number | Band>;

export type WidgetSlide = CommandSlide | { command: CommandSlide; fill?: boolean } | PlainSlide;

type SlideConfig = NonNullable<BagConfig["slide"]>;

const DEFAULT_RANGE: Required<Range> = { min: 0, max: 100, step: 1 };
// A stray scroll wheel turn never moves a door or a valve.
const WHEEL_OFF = new Set<string>(["cover", "valve"]);

type Slide = { plain: PlainSlide } | { command: EntityCommand<number | Band>; fill: boolean };

// An EntityCommand<number> takes a narrower value than the union its band form shares; the shell only passes back what it read.
const split = (slide: WidgetSlide): Slide => {
  if ("command" in slide && typeof slide.command === "object")
    return { command: slide.command as EntityCommand<number | Band>, fill: slide.fill !== false };
  if (typeof slide.value === "function")
    return { command: slide as EntityCommand<number | Band>, fill: true };
  return { plain: slide as PlainSlide };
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
      scrollWheelStep: view && WHEEL_OFF.has(view.kind) ? 0 : undefined,
      onChange: (value) => {
        holdCommand(command, form(value));
        const now = systemClock.now();
        if (now - lastSent >= SLIDE_PACE_MS) {
          lastSent = now;
          send(value);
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
      const { value, range, fill: drawn } = slide.plain;
      return drawn === false
        ? undefined
        : { value: share(value, { ...DEFAULT_RANGE, ...range }), dragging: sliding };
    }
    const { command } = slide;
    if (!slide.fill) return undefined;
    const current = command.value();
    if (current === undefined) return undefined;
    const range = { ...DEFAULT_RANGE, ...commandView(command)?.range[command.command] };
    const shown = typeof current === "object" ? (current.low + current.high) / 2 : current;
    return { value: share(shown, range), dragging: command.dragging() };
  };

  return { config, fill };
}
