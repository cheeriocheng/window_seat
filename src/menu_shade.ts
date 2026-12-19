/** The menu shade: a panel that hangs from the top middle of the screen and pulls down like an airplane window shade. The math at the top has no DOM in it, so it runs in tests. */

export const LIP_HEIGHT = 32; // px, the part that shows while the shade is up
export const SHADE_COLOR = "#d9d9d6";
export const LIP_COLOR = "#b5b5b0";
export const GRIP_COLOR = "#8a8a85";
export const GRIP_SIZE = { width: 44, height: 4 }; // px
export const TAP_DISTANCE = 6; // px, less movement than this is a tap
export const TAP_SLIDE_MS = 200;
export const MAX_HEIGHT_SHARE = 0.8; // of the screen height; the menu scrolls inside when taller
export const CORNER_RADIUS = 12; // px, bottom corners

/** Keeps `pulled` (px the shade is down) between up (0) and fully down (`full`). */
export function clampPulled(pulled: number, full: number): number {
  return Math.min(Math.max(pulled, 0), Math.max(full, 0));
}

/** A press that moved less than the tap distance is a tap, not a drag. */
export function isTap(moved: number): boolean {
  return moved < TAP_DISTANCE;
}

/** Where a tap sends the shade: fully down when it is up, otherwise up. */
export function afterTap(pulled: number, full: number): number {
  return pulled > 0 ? 0 : Math.max(full, 0);
}

/** Where the shade sits after its height changes, as when a folder opens. Fully down stays fully down. */
export function afterResize(pulled: number, oldFull: number, newFull: number): number {
  if (oldFull > 0 && pulled >= oldFull) return Math.max(newFull, 0);
  return clampPulled(pulled, newFull);
}

export interface Shade {
  element: HTMLDivElement;
  /** The menu goes in here. */
  body: HTMLDivElement;
  lip: HTMLDivElement;
}

/** Builds the shade, up at load, and adds it to the page. Drag the lip, or tap it. */
export function createShade(): Shade {
  const element = document.createElement("div");
  element.style.cssText = `position: fixed; top: 0; left: 50%; z-index: 10; display: flex; flex-direction: column; max-height: ${MAX_HEIGHT_SHARE * 100}vh; overflow: hidden; background: ${SHADE_COLOR}; border-radius: 0 0 ${CORNER_RADIUS}px ${CORNER_RADIUS}px;`;
  const body = document.createElement("div");
  body.style.cssText = "flex: 1 1 auto; min-height: 0; overflow-y: auto; touch-action: pan-y;";
  const lip = document.createElement("div");
  lip.style.cssText = `flex: none; height: ${LIP_HEIGHT}px; display: flex; align-items: center; justify-content: center; background: ${LIP_COLOR}; cursor: grab; touch-action: none;`;
  const grip = document.createElement("div");
  grip.style.cssText = `width: ${GRIP_SIZE.width}px; height: ${GRIP_SIZE.height}px; border-radius: ${GRIP_SIZE.height / 2}px; background: ${GRIP_COLOR};`;
  lip.append(grip);
  element.append(body, lip);
  document.body.append(element);

  let pulled = 0;
  let full = 0;
  const place = (slide: boolean) => {
    element.style.transition = slide ? `transform ${TAP_SLIDE_MS}ms ease` : "none";
    element.style.transform = `translate(-50%, ${pulled - full}px)`;
  };
  new ResizeObserver(() => {
    const newFull = element.offsetHeight - LIP_HEIGHT;
    pulled = afterResize(pulled, full, newFull);
    full = newFull;
    place(false);
  }).observe(element);

  // The lip is its own element above the canvas, so these presses never reach the camera control.
  let drag: { startY: number; startPulled: number; moved: number } | undefined;
  lip.addEventListener("pointerdown", (event) => {
    lip.setPointerCapture(event.pointerId);
    drag = { startY: event.clientY, startPulled: pulled, moved: 0 };
  });
  lip.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dy = event.clientY - drag.startY;
    drag.moved = Math.max(drag.moved, Math.abs(dy));
    if (isTap(drag.moved)) return;
    pulled = clampPulled(drag.startPulled + dy, full);
    place(false);
  });
  const release = (event: PointerEvent) => {
    if (!drag) return;
    if (event.type === "pointerup" && isTap(drag.moved)) {
      pulled = afterTap(pulled, full);
      place(true);
    }
    drag = undefined;
  };
  lip.addEventListener("pointerup", release);
  lip.addEventListener("pointercancel", release);

  return { element, body, lip };
}
