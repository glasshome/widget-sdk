import { Button, Icon } from "@glasshome/ui/solid";
import { buttonVariants } from "@glasshome/ui";
import { children, createMemo } from "solid-js";
import { type JSX } from "@solidjs/web";
import { useRowGestures } from "../gestures/use-widget-gestures";
import { createWidgetSlide, type WidgetSlide } from "../gestures/widget-slide";

export interface SheetRowProps {
  icon: string;
  name: string;
  /** The small line under the name ("70%", "Heating to 22°"). */
  state?: JSX.Element;
  /** The device's tone; tints its icon and fill while it is on. */
  tone?: string;
  /** Draws the icon in the tone, and announces a tappable row as pressed. */
  active?: boolean;
  /** What dragging across the row sets: the plain form or a command, as on `<Widget slide>`. */
  slide?: WidgetSlide;
  /** A 0-100 fill for a row that only reads (a battery level, a share of power). */
  fill?: number;
  tap?: () => void;
  hold?: () => void;
  /** A control at the row's end (Unlock, + Add). */
  aside?: JSX.Element;
  "aria-label"?: string;
}

/**
 * One device: a small row of button glass. Tap switches it, drag sets its level.
 * A row with nothing to press (no tap, slide or hold) wears the same glass but is not a button.
 */
export function SheetRow(props: SheetRowProps): JSX.Element {
  const active = () => props.active ?? false;
  const presses = createMemo(() => !!(props.tap || props.hold));
  const slide = createWidgetSlide(() => props.slide);
  const sliding = createMemo(() => slide.config());
  const state = createMemo(() => props.state);
  const aside = children(() => props.aside);
  const gestures = useRowGestures(() => {
    const config = sliding();
    return {
      tap: props.tap,
      hold: props.hold ? { action: () => props.hold?.() } : undefined,
      slide: config && { ...config, orientation: "horizontal" },
    };
  });
  const fill = () => {
    if (props.fill !== undefined) return props.fill;
    const level = slide.fill(false)?.value;
    return level === undefined || active() ? level : 0;
  };
  const body = () => (
    <RowBody
      icon={props.icon}
      name={props.name}
      state={state()}
      active={active()}
      fill={fill()}
      held={gestures.sliding()}
    />
  );
  const tone = () =>
    ({ "--widget-color": props.tone ?? "var(--tone-neutral)" }) as JSX.CSSProperties;
  const glass = buttonVariants({ variant: "outline", size: "none" });
  const sliderLabel = () => sliding() && (props["aria-label"] ?? props.name);
  const valueMin = () => sliding() && (sliding()?.range?.min ?? 0);
  const valueMax = () => sliding() && (sliding()?.range?.max ?? 100);
  const valueText = () => {
    const words = state();
    return sliding() && typeof words === "string" ? words : undefined;
  };
  const buttonClass = () =>
    props.slide ? "glasshome-sheet-row glasshome-sheet-row-slides" : "glasshome-sheet-row";
  const plainClass = () =>
    `${glass} glasshome-sheet-row ${sliding() ? "glasshome-sheet-row-slides" : "glasshome-sheet-row-static"}`;
  return (
    <div class="glasshome-sheet-row-wrap">
      {presses() ? (
        <Button
          ref={gestures.ref}
          variant="outline"
          size="none"
          class={buttonClass()}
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
      ) : (
        // One element whether it slides or only reads, so its colours fade when that changes.
        <div
          ref={gestures.ref}
          role={sliding() && "slider"}
          class={plainClass()}
          style={tone()}
          aria-label={sliderLabel()}
          aria-valuemin={valueMin()}
          aria-valuemax={valueMax()}
          aria-valuenow={sliding()?.value}
          aria-valuetext={valueText()}
        >
          {body()}
        </div>
      )}
      {aside() && <span class="glasshome-sheet-row-aside">{aside()}</span>}
    </div>
  );
}

function RowBody(props: {
  icon: string;
  name: string;
  state?: JSX.Element;
  active: boolean;
  fill: number | undefined;
  held: boolean;
}): JSX.Element {
  return (
    <>
      {props.fill !== undefined && (
        <span
          class="glasshome-widget-slider-fill glasshome-sheet-row-fill"
          data-held={props.held ? "" : undefined}
          style={{ "--widget-fill-value": props.fill } as JSX.CSSProperties}
        />
      )}
      <span
        class={[
          "glasshome-widget-icon glass glasshome-sheet-row-icon",
          { "glass-tint": props.active, "glasshome-sheet-row-icon-off": !props.active },
        ]}
      >
        <Icon icon={props.icon} class="glasshome-widget-icon-glyph" />
      </span>
      <span class="glasshome-sheet-row-text">
        <span class="glasshome-sheet-row-name">{props.name}</span>
        {props.state !== undefined && <span class="glasshome-sheet-row-state">{props.state}</span>}
      </span>
    </>
  );
}
