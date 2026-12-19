import { Progress } from "@glasshome/ui/solid";
import { type JSX } from "@solidjs/web";
import { toneCss, type Tone } from "../theming";

/** A reading within a range, such as a battery or a tank: read, never moved. */
export function WidgetMeter(props: {
  value: number;
  /** Defaults to 0 to 100. */
  range?: { min: number; max: number };
  /** One of the six tone names, or any CSS colour. */
  tone?: Tone | (string & {});
  label?: string;
}): JSX.Element {
  return (
    <Progress
      role="meter"
      aria-label={props.label}
      value={props.value}
      min={props.range?.min ?? 0}
      max={props.range?.max ?? 100}
      tone={props.tone ? toneCss(props.tone) : undefined}
      class="glasshome-widget-meter"
    />
  );
}
