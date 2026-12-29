import type { GestureConfig } from "../types";

export type SlideConfig = NonNullable<GestureConfig["slide"]>;

const NOTCHES_PER_RANGE = 20;

export const rangeOf = (slide: SlideConfig) => {
  const min = slide.range?.min ?? 0;
  const max = slide.range?.max ?? 100;
  const step = slide.range?.step ?? 1;
  return { min, max, step: step > 0 ? step : 1 };
};

export const snap = (slide: SlideConfig, value: number) => {
  const { min, max, step } = rangeOf(slide);
  const snapped = Math.round((value - min) / step) * step + min;
  return Math.round(Math.max(min, Math.min(max, snapped)) * 1e6) / 1e6;
};

export const notchSize = (slide: SlideConfig) => {
  const { min, max, step } = rangeOf(slide);
  const twentieth = (max - min) / NOTCHES_PER_RANGE;
  return slide.scrollWheelStep ?? step * Math.max(1, Math.round(twentieth / step));
};
