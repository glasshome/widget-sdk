import { createSignal } from "solid-js";

interface Size {
  width: number;
  height: number;
}

const sizeOf = (entry: ResizeObserverEntry): Size => {
  const box = entry.borderBoxSize?.[0];
  return box
    ? { width: box.inlineSize, height: box.blockSize }
    : { width: entry.contentRect.width, height: entry.contentRect.height };
};

/** How large an element is and where a press found it, told by observers so that no gesture forces a layout. */
export function createElementBox() {
  const [tall, setTall] = createSignal<boolean | null>(null);
  let size: Size | null = null;
  let watched: HTMLElement | null = null;
  let resizes: ResizeObserver | null = null;
  let pressed: HTMLElement | null = null;
  let place: DOMRectReadOnly | null = null;
  let places: IntersectionObserver | null = null;

  return {
    size: () => size,
    /** Taller than wide; null until measured. */
    tall,
    /** Where the pressed element sits; null until its observer answers, a grace period before a hold arms. */
    place: () => place,
    watch: (el: HTMLElement) => {
      if (el === watched) return;
      resizes?.disconnect();
      resizes = new ResizeObserver(([entry]) => {
        if (!entry) return;
        size = sizeOf(entry);
        setTall(size.height > size.width);
      });
      resizes.observe(el);
      watched = el;
    },
    locate: (el: HTMLElement) => {
      pressed = el;
      place = null;
      places ??= new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (entry.target === pressed) place = entry.boundingClientRect;
          observer.unobserve(entry.target);
        }
      });
      places.observe(el);
    },
    drop: () => {
      resizes?.disconnect();
      places?.disconnect();
      size = null;
    },
  };
}
