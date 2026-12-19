import { Input } from "@glasshome/ui/solid";
import { type JSX } from "@solidjs/web";

/** A labelled field: `onChange` on every keystroke, `onCommit` when the homeowner leaves it. */
export function WidgetInput(props: {
  type: "text" | "date" | "time" | "number";
  label: string;
  value: string;
  onChange(v: string): void;
  onCommit?(v: string): void;
}): JSX.Element {
  return (
    <label class="glasshome-widget-input">
      <span class="glasshome-widget-input-label">{props.label}</span>
      <Input
        type={props.type}
        value={props.value}
        onInput={(e) => props.onChange(e.currentTarget.value)}
        onChange={(e) => props.onCommit?.(e.currentTarget.value)}
      />
    </label>
  );
}
