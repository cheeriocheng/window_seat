/** The scroll motion: the cloud slides right to left and wraps. No three.js here, so the math runs in tests. */

export const SCROLL_AT_LOAD = true;
export const SCROLL_SPEED = 0.1; // units per second
export const SCROLL_SPEED_RANGE = { min: 0, max: 1, step: 0.01 };
export const WRAP_SPAN = 32; // units; x runs from +16 down to -16
export const MAX_FRAME_GAP = 0.1; // seconds; a longer gap between frames counts as this much

/** Keeps x inside the span centered on 0. Past the left end it comes back in at the right end. */
export function wrap(x: number, span: number): number {
  const half = span / 2;
  return ((((x + half) % span) + span) % span) - half;
}

/** Where the cloud is after one frame: moved left by speed × time, then wrapped. */
export function advance(x: number, speed: number, seconds: number, span: number = WRAP_SPAN): number {
  const gap = Math.min(Math.max(seconds, 0), MAX_FRAME_GAP);
  return wrap(x - speed * gap, span);
}

/** Where cloud number `index` of `count` starts along the span. The clouds are spread evenly. */
export function slotOffset(index: number, count: number, span: number = WRAP_SPAN): number {
  return (index * span) / count;
}

/** A cloud's x: the shared scroll position plus the cloud's own slot, wrapped. */
export function cloudX(scrollX: number, slot: number, span: number = WRAP_SPAN): number {
  return wrap(scrollX + slot, span);
}

/** True when a cloud just jumped from the left end back to the right end. */
export function didWrap(xBefore: number, xAfter: number): boolean {
  return xAfter > xBefore;
}

export interface Scroll {
  on: boolean;
  speed: number;
  /** The cloud's x offset from its rest position. */
  x: number;
  /** Moves the cloud for one frame. Does nothing while scroll is off, so the cloud freezes where it is. */
  update(seconds: number): void;
}

export function createScroll(): Scroll {
  return {
    on: SCROLL_AT_LOAD,
    speed: SCROLL_SPEED,
    x: 0,
    update(seconds) {
      if (this.on) this.x = advance(this.x, this.speed, seconds);
    },
  };
}
