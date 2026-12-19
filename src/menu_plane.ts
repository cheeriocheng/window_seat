import type { GUI } from "three/addons/libs/lil-gui.module.min.js";
import { SCROLL_SPEED_RANGE, type Scroll } from "./scroll";
import { RESOLUTION_RANGE, type View } from "./view";

const TITLE = "plane";

/** The plane folder of the menu: the flying controls. */
export function createPlaneMenu(menu: GUI, scroll: Scroll, view: View, onResolution: (resolution: number) => void): GUI {
  const gui = menu.addFolder(TITLE);
  gui.add(scroll, "on").name("scroll");
  gui.add(scroll, "speed", SCROLL_SPEED_RANGE.min, SCROLL_SPEED_RANGE.max, SCROLL_SPEED_RANGE.step).name("scroll speed");
  // The direction toggle goes here.
  gui.add(view, "resolution", RESOLUTION_RANGE.min, RESOLUTION_RANGE.max, RESOLUTION_RANGE.step).onChange(onResolution);
  gui.add(view, "fps").name("frames per second").decimals(0).disable().listen();
  return gui;
}
