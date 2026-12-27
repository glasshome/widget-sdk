/**
 * Widget Gestures Hook — tap, hold and slide on every pointer type.
 *
 * Touch slide vs page scroll is split per axis: `touch-action` cedes the
 * cross axis to the browser, and a press only commits to sliding when
 * movement is dominantly on the slide axis.
 */

import { createHold } from "@glasshome/ui/solid";
import { createRenderEffect, createSignal, onCleanup, onSettled, useContext } from "solid-js";
import { WidgetCtx } from "../hooks/use-widget-context";
import { dialogOpeners, sheetState } from "../hooks/sheet-state";
import { hostContextOf } from "../hooks/widget-registry";
import { vouched, withinPress } from "../sheet/press-turn";
import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import type { GestureConfig } from "../types";

type GestureOrientation = "horizontal" | "vertical" | "square";
import { cursors } from "./cursors";
import { createElementBox } from "./element-box";
import { haptics } from "./haptics";
import { rangeOf, snap } from "./slide-range";
import { createSlideSteps } from "./slide-steps";
import { createWidgetSlide, type WidgetSlide } from "./widget-slide";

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

/** What of a press is the element's: all of it, the hold alone when a control was pressed, or nothing. */
function takenBy(cfg: BagConfig, e: PointerEvent): "all" | "hold" | undefined {
  if (e.pointerType === "touch" && !e.isPrimary) return;
  if (e.button !== 0 || ownerOfPress(e, TEXT_ENTRY)) return;
  if (ownerOfPress(e, `${INTERACTIVE}, .glasshome-widget-controls`)) return cfg.hold && "hold";
  if (cfg.tap || cfg.hold || cfg.slide) return "all";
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

// Movement past this is no tap.
const TAP_SLOP_PX = 10;

const TAP_CLAIM = "self:Enter self:Space";
const SLIDE_KEYS_CLAIM = "self:ArrowLeft self:ArrowRight self:ArrowUp self:ArrowDown";
const HOLD_CLAIM = "self:ContextMenu press:contextmenu";
// A fired hold's release: its compat mouse events and click belong to the hold.
const SPENT_CLAIM = "prevent:touchend prevent:click stop:click";

interface HoldFlood {
  x: number;
  y: number;
  /** Radius that reaches the farthest corner, so the fill ends as the hold fires, as a share of the element's diagonal. */
  reach: number;
  fired: boolean;
}

interface GestureState {
  isDown: boolean;
  /** The pointer that pressed. Another finger's moves and lift are no part of the press. */
  pointerId: number | undefined;
  isTouch: boolean;
  startX: number;
  startY: number;
  hasMoved: boolean;
  /** True for mouse/pen once user starts dragging — drives slide path. */
  sliding: boolean;
  /** Pressed on a control: the control keeps taps and drags, the widget only holds. */
  holdOnly: boolean;
  /** The slide value when the press began, restored if a second finger takes the press away. */
  startValue: number | undefined;
  /** The last value a slide move produced. */
  lastValue: number | undefined;
}

const AT_REST: GestureState = {
  isDown: false,
  pointerId: undefined,
  isTouch: false,
  startX: 0,
  startY: 0,
  hasMoved: false,
  sliding: false,
  holdOnly: false,
  startValue: undefined,
  lastValue: undefined,
};

/** What an element other than `<Widget>` asks of the bag. */
interface BagOptions {
  /** Arrow keys move the slide. */
  slideKeys?: boolean;
  /** No hold of its own is no hold: the widget's sheet does not stand in. */
  ownHold?: boolean;
}

export function useGestureBag(
  wired: () => BagConfig,
  orientation?: () => GestureOrientation,
  { slideKeys, ownHold }: BagOptions = {},
): GestureHandlers {
  // Every widget answers a hold: its own, else its sheet, else its settings. A sheet row answers only its own.
  const ctx = useContext(WidgetCtx);
  const config = (): BagConfig => {
    const c = wired();
    if (c.hold || !ctx || ownHold) return c;
    return { ...c, hold: { action: () => dialogOpeners.get(hostContextOf(ctx))?.() } };
  };
  const ownSheet = () =>
    ctx && !ownHold && !wired().hold && dialogOpeners.has(hostContextOf(ctx))
      ? sheetState(ctx)
      : undefined;

  const state: GestureState = { ...AT_REST };
  const box = createElementBox();
  const [sliding, setSliding] = createSignal(false);
  const stepper = createSlideSteps(() => wired().slide);
  const [hold, setHold] = createSignal<HoldFlood | null>(null);
  const [spent, setSpent] = createSignal(false);

  let priming: TimerHandle | undefined;
  const press = createHold({
    // Read at each press, so a config that changes its delay is honoured.
    get delayMs() {
      return config().hold?.delay;
    },
    slopPx: TAP_SLOP_PX,
    onArm: (at) => {
      const sheet = ownSheet();
      // A task of its own, so the fill reaches the screen before the build takes the thread.
      if (sheet) priming = systemClock.setTimeout(() => sheet.prime(), 0);
      const place = box.place();
      const size = place ?? box.size();
      if (!size) return;
      const x = place ? at.x - place.left : size.width / 2;
      const y = place ? at.y - place.top : size.height / 2;
      const r = Math.hypot(Math.max(x, size.width - x), Math.max(y, size.height - y));
      setHold({ x, y, reach: r / Math.hypot(size.width, size.height), fired: false });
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

  /** The way the slide runs: as it asks, else along the element's longer side. */
  const slideAxis = (cfg: BagConfig): "horizontal" | "vertical" => {
    const asked = cfg.slide?.orientation;
    if (asked === "horizontal" || asked === "vertical") return asked;
    const tall = box.tall() ?? (orientation?.() ?? "horizontal") !== "horizontal";
    return tall ? "vertical" : "horizontal";
  };

  const onPointerDown = (e: PointerEvent) => {
    const cfg = config();
    const taken = takenBy(cfg, e);
    if (!taken) return;
    const el = e.currentTarget as HTMLElement;
    box.watch(el);
    if (cfg.hold) box.locate(el);
    if (taken === "all") stepper.settle();
    Object.assign(state, AT_REST, {
      isDown: true,
      pointerId: e.pointerId,
      holdOnly: taken === "hold",
      isTouch: e.pointerType === "touch",
      startX: e.clientX,
      startY: e.clientY,
      startValue: cfg.slide?.value,
    });

    if (cfg.hold && (!ctx || vouched(ctx, e))) press.down(e);

    // Touch pointers are implicitly captured; mouse/pen needs it explicit.
    if (!state.isTouch && cfg.slide && taken === "all") {
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  /** Moves the slide by the way a press has come along its axis. */
  const slideBy = (e: PointerEvent, cfg: BagConfig, dx: number, dy: number) => {
    const { slide } = cfg;
    if (!slide) return;
    const vertical = slideAxis(cfg) === "vertical";
    const along = vertical ? -dy : dx;
    const across = vertical ? dx : dy;
    // Cross-axis touch swipes belong to the browser (page scroll).
    if (state.isTouch && !state.sliding && Math.abs(along) < Math.abs(across)) return;
    state.sliding = true;
    setSliding(true);
    const size = box.size();
    if (!size) return;
    const { min, max } = rangeOf(slide);
    const share = along / (vertical ? size.height : size.width);
    const next = snap(slide, (state.startValue ?? slide.value) + share * (max - min));
    state.lastValue = next;
    slide.onChange(next);
    e.preventDefault();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!state.isDown || e.pointerId !== state.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (Math.hypot(dx, dy) > TAP_SLOP_PX) {
      press.up();
      state.hasMoved = true;
    }
    if (!state.hasMoved || state.holdOnly) return;

    slideBy(e, config(), dx, dy);
  };

  const endPress = (e: PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // never captured on touch path — fine
    }
    Object.assign(state, AT_REST);
    setSliding(false);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== state.pointerId) return;
    const cfg = config();
    const wasDown = state.isDown;
    press.up();

    // Tap: still down (hold didn't fire), no real movement. Same rule on touch and mouse.
    if (wasDown && !state.hasMoved && !state.holdOnly) cfg.tap?.();
    if (state.sliding && state.lastValue !== undefined) cfg.slide?.onCommit?.(state.lastValue);
    endPress(e);
  };

  // The browser or the page took the press (a scroll, a second finger), so the slide never happened.
  const onPointerCancel = (e: PointerEvent) => {
    press.up();
    const slide = config().slide;
    if (state.sliding && slide && state.startValue !== undefined) {
      if (slide.onCancel) slide.onCancel(state.startValue);
      else slide.onChange(state.startValue);
    }
    endPress(e);
  };

  const cursorFor = (cfg: BagConfig) => {
    if (cfg.slide)
      return slideAxis(cfg) === "vertical" ? cursors.slideVertical : cursors.slideHorizontal;
    if (cfg.tap) return cursors.tap;
    return cfg.hold && cursors.hold;
  };

  const onPointerEnter = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    box.watch(el);
    el.style.cursor = cursorFor(config())?.css ?? "";
  };

  const touchAction = (): string => {
    const cfg = config();
    if (cfg.slide) return slideAxis(cfg) === "vertical" ? "pan-x" : "pan-y";
    if (cfg.tap || cfg.hold) return "manipulation";
    return "auto";
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const cfg = config();
    if (slideKeys && stepper.press(e.key)) {
      e.preventDefault();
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
      slideKeys && cfg.slide && SLIDE_KEYS_CLAIM,
      spent() && SPENT_CLAIM,
    ];
    return tokens.filter(Boolean).join(" ") || undefined;
  };

  onSettled(() => () => {
    // Up, not cancel: the hold's own action may unmount the widget, and its release stays spent.
    press.up();
    systemClock.clearTimeout(priming);
    box.drop();
    stepper.settle();
  });

  return {
    step: stepper.step,
    steps: stepper.steps,
    onKeyDown,
    claim,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerEnter,
    bindElement: box.watch,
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

/** Binds tap, hold and slide gestures to an element, arrow keys on the slide included, and returns the ref that wires them. */
export function useWidgetGestures(
  config: () => WidgetGestures,
  orientation?: () => GestureOrientation,
): (el: HTMLElement) => void {
  const slide = createWidgetSlide(() => config().slide);
  const wired = () => {
    const { tap, hold } = config();
    return { tap, hold: hold && { action: hold }, slide: slide.config() };
  };
  return bindGestures(useGestureBag(wired, orientation, { slideKeys: true }));
}

/** The gestures of one sheet row: the same engine as a widget's, with arrow keys on a slide and no fallback hold. */
export function useRowGestures(config: () => GestureConfig) {
  const bag = useGestureBag(config, undefined, { slideKeys: true, ownHold: true });
  return { ref: bindGestures(bag), sliding: bag.sliding };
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
    (view, before) => {
      if (!view) return;
      if (view.claim) {
        view.el.tabIndex = 0;
        view.el.dataset.claim = view.claim;
      } else if (before?.el === view.el && before.claim) {
        view.el.removeAttribute("tabindex");
        delete view.el.dataset.claim;
      }
      view.el.style.touchAction = view.touchAction;
    },
  );
  onCleanup(detach);
  return ref;
}
