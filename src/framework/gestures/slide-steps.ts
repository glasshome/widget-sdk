import { systemClock, type TimerHandle } from "@glasshome/widget-contract/clock";
import { createMemo } from "solid-js";
import { notchSize, type SlideConfig, snap } from "./slide-range";
import { SLIDE_PACE_MS } from "./widget-slide";

// Widgets show the server's value again once the home reports, so a slow notch steps from the last target.
const STEP_GRACE_MS = 1500;
const KEY_STEP = 5;
const ARROW_DIRECTION: Record<string, 1 | -1 | undefined> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};

/** Moves a slide without a drag: by the scroll wheel's notches and by the arrow keys. */
export function createSlideSteps(slide: () => SlideConfig | undefined) {
  let last: { target: number; at: number } | undefined;
  let waiting: { timer: TimerHandle; commit: () => void } | undefined;

  /** Moves the slide at once and commits when a run of these rests; `leads` commits the first of a run too. */
  const nudge = (on: SlideConfig, by: number, leads: boolean) => {
    const now = systemClock.now();
    const since = last ? now - last.at : Number.POSITIVE_INFINITY;
    const base = last && since < STEP_GRACE_MS ? last.target : on.value;
    const target = snap(on, base + by);
    last = { target, at: now };
    if (target === base) return;
    on.onChange(target);
    const commit = () => {
      systemClock.clearTimeout(waiting?.timer);
      waiting = undefined;
      on.onCommit?.(target);
    };
    systemClock.clearTimeout(waiting?.timer);
    if (leads && since > SLIDE_PACE_MS) commit();
    else waiting = { timer: systemClock.setTimeout(commit, SLIDE_PACE_MS), commit };
  };

  const steps = createMemo(() => {
    const on = slide();
    return !!on && notchSize(on) > 0;
  });

  return {
    /** True while the slide answers the scroll wheel. */
    steps,
    /** Moves the slide by whole scroll wheel notches, up positive. */
    step: (notches: number) => {
      const on = slide();
      if (on && steps()) nudge(on, notches * notchSize(on), false);
    },
    /** Moves the slide by an arrow key; false for any other key. */
    press: (key: string) => {
      const on = slide();
      const way = ARROW_DIRECTION[key];
      if (!on || !way) return false;
      nudge(on, way * (on.range?.step ?? KEY_STEP), true);
      return true;
    },
    /** Commits what still waits and ends the run: a finger takes the slide, or the slide leaves. */
    settle: () => {
      last = undefined;
      waiting?.commit();
    },
  };
}
