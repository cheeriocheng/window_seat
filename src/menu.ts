import type * as THREE from "three";
import { GUI } from "three/addons/libs/lil-gui.module.min.js";
import type { RenderMesh } from "./cloud";
import type { Scroll } from "./scroll";
import type { View } from "./view";
import { createShade } from "./menu_shade";
import { createPlaneMenu } from "./menu_plane";
import { createCloudsMenu } from "./menu_clouds";

const WIDTH = 380; // px
const COLORS = {
  background: "#d9d9d6",
  text: "#2b2b2b",
  widget: "#f2f2ef",
  hover: "#ffffff",
  number: "#1f5fa8",
  string: "#3b6b1f",
};

/** lil-gui sets its colors on every folder, so the light colors need a rule of their own. */
function lightColors(): void {
  const style = document.createElement("style");
  style.textContent = `.shade-menu.lil-gui, .shade-menu .lil-gui { --background-color: ${COLORS.background}; --text-color: ${COLORS.text}; --title-background-color: ${COLORS.background}; --title-text-color: ${COLORS.text}; --widget-color: ${COLORS.widget}; --hover-color: ${COLORS.hover}; --focus-color: ${COLORS.hover}; --number-color: ${COLORS.number}; --string-color: ${COLORS.string}; }`;
  document.head.append(style);
}

/** The one menu, inside the shade: a "plane" folder, then a "clouds" folder. */
export function createMenu(parts: {
  scroll: Scroll;
  view: View;
  onResolution: (resolution: number) => void;
  sphereWireframe: THREE.Group;
  renders: Record<"fluff" | "solid", RenderMesh>;
}): GUI {
  const shade = createShade();
  lightColors();
  const gui = new GUI({ container: shade.body, width: WIDTH });
  gui.domElement.classList.add("shade-menu");
  gui.$title.style.display = "none"; // the lip is the only handle
  createPlaneMenu(gui, parts.scroll, parts.view, parts.onResolution);
  createCloudsMenu(gui, parts.sphereWireframe, parts.renders);
  return gui;
}
