import { Carousel, CarouselContent, CarouselDots, CarouselItem } from "@glasshome/ui/solid";
import { systemClock } from "@glasshome/widget-contract/clock";
import { type Accessor, createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { type JSX } from "@solidjs/web";
import { useWidget } from "../hooks/use-widget";

/** One item at a time, full size: swiped, or turned every `autoplay` ms while the widget is on screen. */
export function WidgetSlides<T>(props: {
  items: readonly T[];
  children: (item: T, index: Accessor<number>) => JSX.Element;
  autoplay?: number;
  /** Reduced motion turns `slide` into `fade`. */
  transition?: "slide" | "fade";
  dots?: boolean;
}): JSX.Element {
  const widget = useWidget();
  const [index, setIndex] = createSignal(0);
  const transition = () => (widget.reducedMotion() ? "fade" : (props.transition ?? "slide"));
  const count = createMemo(() => props.items.length);
  createEffect(
    () => ({
      every: props.autoplay,
      count: count(),
      on: widget.visible(),
      at: index(),
    }),
    ({ every, count, on }) => {
      if (!every || !on || count < 2) return;
      const timer = systemClock.setTimeout(() => setIndex((i) => (i + 1) % count), every);
      return () => systemClock.clearTimeout(timer);
    },
  );
  return (
    <Carousel
      class="glasshome-widget-slides"
      transition={transition()}
      loop
      value={Math.min(index(), Math.max(0, props.items.length - 1))}
      onChange={setIndex}
    >
      <CarouselContent class="h-full">
        <For each={props.items}>
          {(item, i) => (
            <CarouselItem class="relative h-full">{props.children(item, i)}</CarouselItem>
          )}
        </For>
      </CarouselContent>
      <Show when={props.dots}>
        <CarouselDots class="glasshome-widget-slides-dots" />
      </Show>
    </Carousel>
  );
}
