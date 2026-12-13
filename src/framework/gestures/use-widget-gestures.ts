/**
 * Widget Gestures Hook — tap, hold, and slide on every pointer type.
 *
 * Touch slide vs page scroll is split per axis: `touch-action` cedes the
 * cross axis to the browser, and a press only commits to sliding when
 * movement is dominantly on the slide axis.
 */

import { createHold } from "@glasshome/ui/solid";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  onCleanup,
  onSettled,
  useContext,
} from "solid-js";
import { WidgetCtx } from "../hooks/use-widget-context";
import { dialogOpeners, sheetState } from "../hooks/sheet-state";
import { hostContextOf } from "../hooks/widget-registry";
import { vouched, withinPress } from "../sheet/press-turn";
import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import type { GestureConfig } from "../types";

type GestureOrientation = "horizontal" | "vertical" | "square";
import { cursors } from "./cursors";
import { haptics } from "./haptics";
import { createWidgetSlide, SLIDE_PACE_MS, type WidgetSlide } from "./widget-slide";

/** A press that starts on a control inside a widget belongs to that control. */
const INTERACTIVE =
  'button, a, input, select, textarea, [role="slider"], [role="radio"], [role="switch"]';

/** A press that starts in a field that takes typing is the field's alone, a hold included. */
const TEXT_ENTRY =
  'textarea, input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"])';

/** The first element a press passes, from its target up to the one handling it, that matches `selector`; open shadow roots included. */
function ownerOfPress(e: Event, selector: string): Element | null {
  for (const node of e.composedPath()) {
    if (node === e.currentTarget) return null;
    if (node instanceof Element && node.matches(selector)) return node;
  }
  return null;
}

export interface GestureHandlers {
  onPointerDown: (e: PointerEvent) => void;
  onPointerMove: (e: PointerEvent) => void;
  onPointerUp: (e: PointerEvent) => void;
  onPointerCancel: (e: PointerEvent) => void;
  /** Sets the correct cursor on the element. Bind via on:pointerenter. */
  onPointerEnter: (e: PointerEvent) => void;
  /**
   * Ref callback. Seeds the size observer used for `orientation: "auto"` slide
   * resolution. Bind via `ref={gestures.bindElement}` on the same element that
   * receives the pointer handlers.
   */
  bindElement: (el: HTMLElement) => void;
  /** CSS `touch-action` for the gesture root. */
  touchAction: () => string;
  /** Where a hold is filling from, relative to the element; `fired` once it opened. */
  hold?: () => HoldFlood | null;
  /** True while a hold opens something; the "nothing more here" answer does not count. */
  holds?: () => boolean;
  /** Keyboard door: Enter or Space taps, the context-menu key or Shift+F10 holds. */
  onKeyDown: (e: KeyboardEvent) => void;
  /** The `data-claim` for the gesture root: what its keys and hold take, read by a sealed widget's host at the event. */
  claim: () => string | undefined;
  /** Moves the slide by whole scroll wheel notches, up positive; the host calls it. */
  step?: (notches: number) => void;
  /** True while a slide answers the scroll wheel. */
  steps?: () => boolean;
  /** True while a finger is sliding. */
  sliding: () => boolean;
}

/** What `<Widget>` hands the bag: a slide may also say what a cancelled press puts back. */
export type BagConfig = Omit<GestureConfig, "slide"> & {
  slide?: NonNullable<GestureConfig["slide"]> & { onCancel?: (startValue: number) => void };
};

// Widgets show the server's value again once the home reports, so a slow notch steps from the last target.
const STEP_GRACE_MS = 1500;
const NOTCHES_PER_RANGE = 20;

type SlideConfig = NonNullable<GestureConfig["slide"]>;

const rangeOf = (slide: SlideConfig) => {
  const min = slide.range?.min ?? 0;
  const max = slide.range?.max ?? 100;
  const step = slide.range?.step ?? 1;
  return { min, max, step: step > 0 ? step : 1 };
};

const snap = (slide: SlideConfig, value: number) => {
  const { min, max, step } = rangeOf(slide);
  const snapped = Math.round((value - min) / step) * step + min;
  return Math.round(Math.max(min, Math.min(max, snapped)) * 1e6) / 1e6;
};

const notchSize = (slide: SlideConfig) => {
  const { min, max, step } = rangeOf(slide);
  const twentieth = (max - min) / NOTCHES_PER_RANGE;
  return slide.scrollWheelStep ?? step * Math.max(1, Math.round(twentieth / step));
};

const TAP_CLAIM = "self:Enter self:Space";
const SLIDE_KEYS_CLAIM = "key:ArrowLeft key:ArrowRight key:ArrowUp key:ArrowDown";
const KEY_STEP = 5;
const ARROW_DIRECTION: Record<string, 1 | -1 | undefined> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};
const HOLD_CLAIM = "self:ContextMenu press:contextmenu";
// A fired hold's release: its compat mouse events and click belong to the hold.
const SPENT_CLAIM = "prevent:touchend prevent:click stop:click";

interface HoldFlood {
  x: number;
  y: number;
  /** Radius that reaches the farthest corner, so the fill ends as the hold fires. */
  r: number;
  fired: boolean;
}

interface GestureState {
  isDown: boolean;
  isTouch: boolean;
  startX: number;
  startY: number;
  hasMoved: boolean;
  /** True for mouse/pen once user starts dragging — drives slide path. */
  sliding: boolean;
  /** Pressed on a control: the control keeps taps and drags, the widget only holds. */
  holdOnly: boolean;
  element: HTMLElement | null;
  /** The slide value when the press began, restored if a second finger takes the press away. */
  startValue: number | undefined;
  /** The last value a slide move produced. */
  lastValue: number | undefined;
}

/** What a sheet row asks of the bag beyond a widget: no hold of its own is no hold, and arrow keys move a slide. */
interface RowOptions {
  slideKeys?: boolean;
}

export function useGestureBag(
  wired: () => BagConfig,
  orientation?: () => GestureOrientation,
  row?: RowOptions,
): GestureHandlers {
  // Every widget answers a hold: its own, else its sheet, else its settings. A sheet row answers only its own.
  const ctx = useContext(WidgetCtx);
  const config = (): BagConfig => {
    const c = wired();
    if (c.hold || !ctx || row) return c;
    return { ...c, hold: { action: () => dialogOpeners.get(hostContextOf(ctx))?.() } };
  };
  const TAP_THRESHOLD = 10; // px — movement above this means not-a-tap
  const ownSheet = () =>
    ctx && !row && !wired().hold && dialogOpeners.has(hostContextOf(ctx))
      ? sheetState(ctx)
      : undefined;

  const state: GestureState = {
    isDown: false,
    isTouch: false,
    startX: 0,
    startY: 0,
    hasMoved: false,
    sliding: false,
    holdOnly: false,
    element: null,
    startValue: undefined,
    lastValue: undefined,
  };
  const [sliding, setSliding] = createSignal(false);
  const [hold, setHold] = createSignal<HoldFlood | null>(null);
  const [spent, setSpent] = createSignal(false);

  // Cached element dimensions — avoids forced layout in slide path.
  let cachedRect: { width: number; height: number } | null = null;
  let observedElement: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  const [measuredVertical, setMeasuredVertical] = createSignal<boolean | null>(null);

  function observeElement(el: HTMLElement): void {
    if (el === observedElement) return;
    if (resizeObserver) resizeObserver.disconnect();
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        const box = entry.borderBoxSize?.[0];
        if (box) {
          cachedRect = { width: box.inlineSize, height: box.blockSize };
        } else {
          cachedRect = { width: entry.contentRect.width, height: entry.contentRect.height };
        }
        setMeasuredVertical(cachedRect.height > cachedRect.width);
      }
    });
    observedElement = el;
    resizeObserver.observe(el);
  }

  // Where the pressed element sits, from an IntersectionObserver entry: the hold arms a grace period later.
  let pressBox: DOMRectReadOnly | null = null;
  let locator: IntersectionObserver | null = null;
  function locate(el: HTMLElement): void {
    pressBox = null;
    locator ??= new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === state.element) pressBox = entry.boundingClientRect;
        locator?.unobserve(entry.target);
      }
    });
    locator.observe(el);
  }

  let priming: TimerHandle | undefined;
  const press = createHold({
    // Read at each press, so a config that changes its delay is honoured.
    get delayMs() {
      return config().hold?.delay;
    },
    slopPx: TAP_THRESHOLD,
    onArm: (at) => {
      const sheet = ownSheet();
      // A task of its own, so the fill reaches the screen before the build takes the thread.
      if (sheet) priming = systemClock.setTimeout(() => sheet.prime(), 0);
      const box = pressBox;
      const size = box ?? cachedRect;
      if (!size) return;
      const x = box ? at.x - box.left : size.width / 2;
      const y = box ? at.y - box.top : size.height / 2;
      const r = Math.hypot(Math.max(x, size.width - x), Math.max(y, size.height - y));
      setHold({ x, y, r, fired: false });
    },
    onDisarm: () => {
      systemClock.clearTimeout(priming);
      ownSheet()?.unprime();
      setHold(null);
      setSpent(false);
    },
    onHold: () => {
      setSpent(true);
      setHold((h) => (h ? { ...h, fired: true } : h));
      haptics.bump();
      const action = config().hold?.action;
      if (action && ctx) withinPress(ctx, action);
      else action?.();
      ctx?.onHeld();
      state.isDown = false; // prevent tap on release
    },
  });

  const resetState = () => {
    state.isDown = false;
    state.hasMoved = false;
    state.sliding = false;
    state.holdOnly = false;
    state.startValue = undefined;
    state.lastValue = undefined;
    setSliding(false);
  };

  const getSlideOrientation = (el?: HTMLElement): "horizontal" | "vertical" => {
    const cfg = config();
    const slide = cfg.slide;
    if (slide?.orientation === "horizontal") return "horizontal";
    if (slide?.orientation === "vertical") return "vertical";
    if (el) {
      if (!cachedRect) observeElement(el);
      if (cachedRect) {
        return cachedRect.height > cachedRect.width ? "vertical" : "horizontal";
      }
    }
    const orient = orientation?.() ?? "horizontal";
    return orient === "horizontal" ? "horizontal" : "vertical";
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch" && !e.isPrimary) return;
    if (ownerOfPress(e, TEXT_ENTRY)) return;

    const cfg = config();
    const holdOnly = ownerOfPress(e, `${INTERACTIVE}, .glasshome-widget-controls`) !== null;
    if (holdOnly ? !cfg.hold : !cfg.tap && !cfg.hold && !cfg.slide) return;

    state.isDown = true;
    state.holdOnly = holdOnly;
    state.isTouch = e.pointerType === "touch";
    state.element = e.currentTarget as HTMLElement;
    observeElement(state.element);
    if (cfg.hold) locate(state.element);
    state.startX = e.clientX;
    state.startY = e.clientY;
    state.hasMoved = false;
    state.sliding = false;
    state.startValue = cfg.slide?.value;
    state.lastValue = undefined;

    if (cfg.hold && (!ctx || vouched(ctx, e))) press.down(e);

    // Touch pointers are implicitly captured; mouse/pen needs it explicit.
    if (!state.isTouch && cfg.slide && !holdOnly) {
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!state.isDown) return;

    const cfg = config();
    const deltaX = e.clientX - state.startX;
    const deltaY = e.clientY - state.startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    if (distance > TAP_THRESHOLD) {
      press.up();
      state.hasMoved = true;
    }

    if (cfg.slide && state.hasMoved && !state.holdOnly) {
      const el = e.currentTarget as HTMLElement;
      const slideOrientation = getSlideOrientation(el);

      // Cross-axis touch swipes belong to the browser (page scroll).
      if (state.isTouch && !state.sliding) {
        const axis = Math.abs(slideOrientation === "vertical" ? deltaY : deltaX);
        const cross = Math.abs(slideOrientation === "vertical" ? deltaX : deltaY);
        if (axis < cross) return;
      }
      state.sliding = true;
      setSliding(true);

      const { min, max } = rangeOf(cfg.slide);

      const delta = slideOrientation === "vertical" ? -deltaY : deltaX;
      const rect = cachedRect;
      if (!rect) return;
      const containerSize = slideOrientation === "vertical" ? rect.height : rect.width;

      const from = state.startValue ?? cfg.slide.value;
      const next = snap(cfg.slide, from + (delta / containerSize) * (max - min));
      state.lastValue = next;
      cfg.slide.onChange(next);

      e.preventDefault();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const cfg = config();
    const wasDown = state.isDown;
    press.up();

    // Tap: still down (hold didn't fire), no real movement. Same rule on touch and mouse.
    if (wasDown && cfg.tap && !state.hasMoved && !state.holdOnly) {
      cfg.tap();
    }
    if (state.sliding && state.lastValue !== undefined) cfg.slide?.onCommit?.(state.lastValue);

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // never captured on touch path — fine
    }
    resetState();
  };

  // The browser or the page took the press (a scroll, a second finger), so the slide never happened.
  const onPointerCancel = (e: PointerEvent) => {
    press.up();
    const slide = config().slide;
    if (state.sliding && slide && state.startValue !== undefined) {
      if (slide.onCancel) slide.onCancel(state.startValue);
      else slide.onChange(state.startValue);
    }
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    resetState();
  };

  const getCursorForElement = (el: HTMLElement): string => {
    const cfg = config();
    if (cfg.slide) {
      const orient = cfg.slide.orientation;
      if (orient === "horizontal") return cursors.slideHorizontal.css;
      if (orient === "vertical") return cursors.slideVertical.css;
      if (!cachedRect) observeElement(el);
      if (cachedRect) {
        return cachedRect.height > cachedRect.width
          ? cursors.slideVertical.css
          : cursors.slideHorizontal.css;
      }
      return cursors.slideHorizontal.css;
    }
    if (cfg.tap) return cursors.tap.css;
    if (cfg.hold) return cursors.hold.css;
    return "";
  };

  const onPointerEnter = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    state.element = el;
    el.style.cursor = getCursorForElement(el);
  };

  const bindElement = (el: HTMLElement) => {
    if (!el) return;
    state.element = el;
    observeElement(el);
  };

  const touchAction = (): string => {
    const cfg = config();
    if (cfg.slide) {
      const o = cfg.slide.orientation;
      const vertical =
        o === "vertical" ||
        (o !== "horizontal" &&
          (measuredVertical() ?? (orientation?.() ?? "horizontal") !== "horizontal"));
      return vertical ? "pan-x" : "pan-y";
    }
    if (cfg.tap || cfg.hold) return "manipulation";
    return "auto";
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const cfg = config();
    const slide = row?.slideKeys ? cfg.slide : undefined;
    const arrow = slide && ARROW_DIRECTION[e.key];
    if (slide && arrow) {
      e.preventDefault();
      const by = slide.range?.step ?? KEY_STEP;
      const next = snap(slide, slide.value + arrow * by);
      slide.onChange(next);
      slide.onCommit?.(next);
    } else if ((e.key === "Enter" || e.key === " ") && cfg.tap) {
      e.preventDefault();
      cfg.tap();
    } else if ((e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) && cfg.hold) {
      e.preventDefault();
      cfg.hold.action();
      ctx?.onHeld();
    }
  };

  const claim = () => {
    const cfg = config();
    const tokens = [
      cfg.tap && TAP_CLAIM,
      cfg.hold && HOLD_CLAIM,
      row?.slideKeys && cfg.slide && SLIDE_KEYS_CLAIM,
      spent() && SPENT_CLAIM,
    ];
    return tokens.filter(Boolean).join(" ") || undefined;
  };

  const steps = createMemo(() => {
    const slide = wired().slide;
    return !!slide && notchSize(slide) > 0;
  });
  let lastStep: { target: number; at: number } | undefined;
  let wheelEnd: TimerHandle | undefined;
  const step = (notches: number) => {
    const slide = wired().slide;
    if (!slide || !steps()) return;
    const now = Date.now();
    const base = lastStep && now - lastStep.at < STEP_GRACE_MS ? lastStep.target : slide.value;
    const target = snap(slide, base + notches * notchSize(slide));
    lastStep = { target, at: now };
    if (target === slide.value) return;
    slide.onChange(target);
    systemClock.clearTimeout(wheelEnd);
    wheelEnd = systemClock.setTimeout(() => slide.onCommit?.(target), SLIDE_PACE_MS);
  };
  onSettled(() => () => {
    // Up, not cancel: the hold's own action may unmount the widget, and its release stays spent.
    press.up();
    systemClock.clearTimeout(priming);
    systemClock.clearTimeout(wheelEnd);
    resizeObserver?.disconnect();
    resizeObserver = null;
    observedElement = null;
    cachedRect = null;
    locator?.disconnect();
    locator = null;
  });

  return {
    step,
    steps,
    onKeyDown,
    claim,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerEnter,
    bindElement,
    touchAction,
    hold,
    sliding,
    holds: () => !!wired().hold || !!ctx,
  };
}

/** What an element of the widget's own answers: the same tap, hold and slide `<Widget>` takes. */
export interface WidgetGestures {
  tap?: () => void;
  hold?: () => void;
  slide?: WidgetSlide;
}

/** Binds tap, hold and slide gestures to an element and returns the ref that wires them. */
export function useWidgetGestures(
  config: () => WidgetGestures,
  orientation?: () => GestureOrientation,
): (el: HTMLElement) => void {
  const slide = createWidgetSlide(() => config().slide);
  return bindGestures(
    useGestureBag(() => {
      const { tap, hold } = config();
      return { tap, hold: hold && { action: hold }, slide: slide.config() };
    }, orientation),
  );
}

/** The gestures of one sheet row: the same engine as a widget's, with arrow keys on a slide and no fallback hold. */
export function useRowGestures(config: () => GestureConfig): (el: HTMLElement) => void {
  return bindGestures(useGestureBag(config, undefined, { slideKeys: true }));
}

function bindGestures(bag: GestureHandlers): (el: HTMLElement) => void {
  const listeners: [string, EventListener][] = [
    ["pointerenter", bag.onPointerEnter as EventListener],
    ["pointerdown", bag.onPointerDown as EventListener],
    ["pointermove", bag.onPointerMove as EventListener],
    ["pointerup", bag.onPointerUp as EventListener],
    ["pointercancel", bag.onPointerCancel as EventListener],
    ["keydown", bag.onKeyDown as EventListener],
  ];
  const [root, setRoot] = createSignal<HTMLElement>();
  let bound: HTMLElement | undefined;
  const detach = () => {
    if (bound) for (const [type, fn] of listeners) bound.removeEventListener(type, fn);
    bound = undefined;
  };
  const ref = (el: HTMLElement) => {
    detach();
    bag.bindElement(el);
    for (const [type, fn] of listeners) el.addEventListener(type, fn);
    bound = el;
    setRoot(el);
  };
  createRenderEffect(
    () => {
      const el = root();
      return el && { el, claim: bag.claim(), touchAction: bag.touchAction() };
    },
    (view) => {
      if (!view) return;
      view.el.tabIndex = 0;
      if (view.claim) view.el.dataset.claim = view.claim;
      else delete view.el.dataset.claim;
      view.el.style.touchAction = view.touchAction;
    },
  );
  onCleanup(detach);
  return ref;
}
