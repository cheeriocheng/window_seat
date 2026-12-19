/** The view settings: how many pixels the picture is drawn with, and the measured frames per second. No three.js here, so the math runs in tests. */

export const RESOLUTION_AT_LOAD = 1; // real pixels per screen point; iPad's own is 2
export const RESOLUTION_RANGE = { min: 0.5, max: 2, step: 0.1 };
export const FPS_SMOOTHING = 0.9; // share of the old reading kept each frame, so the number is readable

export interface View {
  resolution: number;
  fps: number;
}

export function createView(): View {
  return { resolution: RESOLUTION_AT_LOAD, fps: 0 };
}

/** Folds one frame's time into the frames-per-second reading. */
export function smoothFps(fps: number, seconds: number): number {
  if (seconds <= 0) return fps;
  return fps === 0 ? 1 / seconds : fps * FPS_SMOOTHING + (1 / seconds) * (1 - FPS_SMOOTHING);
}
