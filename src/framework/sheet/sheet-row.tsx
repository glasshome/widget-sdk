import { Button, Icon } from "@glasshome/ui/solid";
import { buttonVariants } from "@glasshome/ui";
import { Match, Show, Switch } from "solid-js";
import { type JSX } from "@solidjs/web";
import { useRowGestures } from "../gestures/use-widget-gestures";

/** A continuous value a row sets by dragging across it. */
export interface SheetRowSlide {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  /** Fires once when the drag ends, with the last value. */
  onCommit?: (value: number) => void;
  /** Names the value for screen readers and the keyboard handle ("Brightness"). */
  label?: string;
  /** The value moves in steps of this size, by drag and by keyboard. Unset: the drag reports whole numbers and a key moves 5. */
  step?: number;
}

export interface SheetRowProps {
  icon: string;
  name: string;
  /** The small line under the name ("70%", "Heating to 22°"). */
  state?: JSX.Element;
  /** The device's tone; tints its icon and fill while it is on. */
  tone?: string;
  /** Draws the icon in the tone, and announces a tappable row as pressed. */
  active?: boolean;
  /** 0-100 fill; dragging across the row sets it. */
  slide?: SheetRowSlide;
  /** A 0-100 fill for a row that only reads (a battery level, a share of power). */
  fill?: number;
  tap?: () => void;
  hold?: () => void;
  /** A control at the row's end (Unlock, + Add). */
  aside?: JSX.Element;
  "aria-label"?: string;
}

/**
 * One device: a small tile made of button glass. Tap switches it, drag sets its level.
 * A row with nothing to press (no tap, slide or hold) wears the same glass but is not a button.
 */
export function SheetRow(props: SheetRowProps): JSX.Element {
  const active = () => props.active ?? false;
  const interactive = () => !!(props.tap || props.slide || props.hold);
  const gestures = useRowGestures(() => {
    const slide = props.slide;
    return {
      tap: props.tap,
      hold: props.hold ? { action: () => props.hold?.() } : undefined,
      slide: slide && {
        value: slide.value,
        onChange: slide.onChange,
        onCommit: slide.onCommit,
        range: { min: slide.min ?? 0, max: slide.max ?? 100, step: slide.step },
        orientation: "horizontal",
      },
    };
  });
  const fill = () => {
    if (props.fill !== undefined) return props.fill;
    const s = props.slide;
    if (!s || !active()) return undefined;
    const lo = s.min ?? 0;
    const hi = s.max ?? 100;
    return ((s.value - lo) / (hi - lo || 1)) * 100;
  };
  const body = () => (
    <>
      <Show when={fill() !== undefined}>
        <span
          class="glasshome-widget-slider-fill glasshome-sheet-row-fill"
          style={{ "--widget-fill-value": fill() } as JSX.CSSProperties}
        />
      </Show>
      <span
        class={[
          "glasshome-widget-icon glass glasshome-sheet-row-icon",
          { "glass-tint": active(), "glasshome-sheet-row-icon-off": !active() },
        ]}
      >
        <Icon icon={props.icon} class="glasshome-widget-icon-glyph" />
      </span>
      <span class="glasshome-sheet-row-text">
        <span class="glasshome-sheet-row-name">{props.name}</span>
        <Show when={props.state !== undefined}>
          <span class="glasshome-sheet-row-state">{props.state}</span>
        </Show>
      </span>
    </>
  );
  const tone = () =>
    ({ "--widget-color": props.tone ?? "var(--tone-neutral)" }) as JSX.CSSProperties;
  const glass = buttonVariants({ variant: "outline", size: "none" });
  return (
    <div class="glasshome-sheet-row-wrap">
      <Switch
        fallback={
          <div class={`${glass} glasshome-sheet-row glasshome-sheet-row-static`} style={tone()}>
            {body()}
          </div>
        }
      >
        <Match when={!props.tap && !props.hold && props.slide}>
          {(s) => (
            // Sliding is all this row does, so it is a slider; a row that also taps stays a button.
            <div
              ref={gestures}
              role="slider"
              class={`${glass} glasshome-sheet-row glasshome-sheet-row-slides`}
              style={tone()}
              aria-label={
                props["aria-label"] ?? (s().label ? `${props.name}, ${s().label}` : props.name)
              }
              aria-valuemin={s().min ?? 0}
              aria-valuemax={s().max ?? 100}
              aria-valuenow={s().value}
              aria-valuetext={typeof props.state === "string" ? props.state : undefined}
            >
              {body()}
            </div>
          )}
        </Match>
        <Match when={interactive()}>
          <Button
            ref={gestures}
            variant="outline"
            size="none"
            class={
              props.slide ? "glasshome-sheet-row glasshome-sheet-row-slides" : "glasshome-sheet-row"
            }
            style={tone()}
            aria-label={props["aria-label"]}
            aria-pressed={active() ? "true" : "false"}
            onClick={(e: MouseEvent) => {
              // A screen reader activates with a click and no pointer or key event; those reach the bag.
              if (e.detail === 0) props.tap?.();
            }}
          >
            {body()}
          </Button>
        </Match>
      </Switch>
      <Show when={props.aside}>
        <span class="glasshome-sheet-row-aside">{props.aside}</span>
      </Show>
    </div>
  );
}
