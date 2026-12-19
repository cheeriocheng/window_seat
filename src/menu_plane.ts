import { GUI } from "three/addons/libs/lil-gui.module.min.js";
import { SCROLL_SPEED_RANGE, type Scroll } from "./scroll";

const TITLE = "Plane";
const LEFT_MARGIN = "0px";

/** The plane menu: the flying controls. Sits top left; the cloud menu stays top right. */
export function createPlaneMenu(scroll: Scroll): GUI {
  const gui = new GUI({ title: TITLE });
  gui.domElement.style.left = LEFT_MARGIN;
  gui.domElement.style.right = "auto";

  gui.add(scroll, "on").name("scroll");
  gui.add(scroll, "speed", SCROLL_SPEED_RANGE.min, SCROLL_SPEED_RANGE.max, SCROLL_SPEED_RANGE.step).name("scroll speed");
  return gui;
}
