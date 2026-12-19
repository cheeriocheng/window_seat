import type * as THREE from "three";
import type { GUI } from "three/addons/libs/lil-gui.module.min.js";
import type { RenderMesh } from "./cloud";

const WIREFRAME_AT_LOAD = false;
const RENDER_AT_LOAD: Render = "fluff";
const BLEND_RADIUS_RANGE = { min: 0, max: 0.8, step: 0.01 };
const NOISE_STRENGTH_RANGE = { min: 0, max: 1, step: 0.01 };
const NOISE_SCALE_RANGE = { min: 0.1, max: 3, step: 0.01 };
const EDGE_SOFTNESS_RANGE = { min: 0.01, max: 1, step: 0.01 };
const DENSITY_RANGE = { min: 0, max: 20, step: 0.1 };
const VIEW_STEPS_RANGE = { min: 8, max: 128, step: 1 };
const SUN_AZIMUTH_RANGE = { min: -180, max: 180, step: 1 };
const SUN_ELEVATION_RANGE = { min: -10, max: 90, step: 1 };
const SUN_BRIGHTNESS_RANGE = { min: 0, max: 3, step: 0.01 };
const SCATTER_RANGE = { min: 0, max: 0.9, step: 0.01 };
const SHADOW_STRENGTH_RANGE = { min: 0, max: 4, step: 0.01 };
const LIGHT_STEPS_RANGE = { min: 1, max: 12, step: 1 };
const ENVIRONMENT_RANGE = { min: 0, max: 1, step: 0.01 };

type Render = "fluff" | "solid";
type Range = { min: number; max: number; step: number };

/** A row of radio buttons. lil-gui has no radio control, so this builds one in its row style. */
function addRadio<T extends string>(gui: GUI, name: string, options: readonly T[], picked: T, onChange: (value: T) => void): void {
  const row = document.createElement("div");
  row.className = "controller";
  const label = document.createElement("div");
  label.className = "name";
  label.textContent = name;
  const widget = document.createElement("div");
  widget.className = "widget";
  widget.style.cssText = "flex-direction: column; align-items: flex-start; gap: 2px; padding: 2px 0;";
  for (const value of options) {
    const option = document.createElement("label");
    option.style.cssText = "display: flex; align-items: center; gap: 6px; cursor: pointer; white-space: nowrap;";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.checked = value === picked;
    input.style.cssText = "appearance: auto; width: 13px; height: 13px; flex: none; margin: 0;";
    input.addEventListener("change", () => onChange(value));
    option.append(input, value);
    widget.append(option);
  }
  row.append(label, widget);
  gui.$children.append(row);
}

/** The clouds folder of the menu. Wireframe and cloud checkboxes, render radio buttons, then one folder per render. */
export function createCloudsMenu(menu: GUI, sphereWireframe: THREE.Group, renders: Record<Render, RenderMesh>): GUI {
  const gui = menu.addFolder("clouds");
  sphereWireframe.visible = WIREFRAME_AT_LOAD;
  gui.add(sphereWireframe, "visible").name("wireframe");

  // Only the picked render is drawn, and only while "cloud" is ticked.
  const state = { cloud: true, render: RENDER_AT_LOAD };
  const show = () => {
    renders.fluff.visible = state.cloud && state.render === "fluff";
    renders.solid.visible = state.cloud && state.render === "solid";
  };
  show();
  gui.add(state, "cloud").onChange(show);
  addRadio(gui, "render", ["fluff", "solid"], state.render, (render) => {
    state.render = render;
    show();
  });

  const slider = (folder: GUI, render: Render, uniform: string, range: Range, name: string) =>
    folder.add(renders[render].material.uniforms[uniform]!, "value", range.min, range.max, range.step).name(name);
  const shapeSliders = (folder: GUI, render: Render) => {
    slider(folder, render, "blendRadius", BLEND_RADIUS_RANGE, "blend radius");
    slider(folder, render, "noiseStrength", NOISE_STRENGTH_RANGE, "noise strength");
    slider(folder, render, "noiseScale", NOISE_SCALE_RANGE, "noise scale");
  };

  const fluff = gui.addFolder("fluff");
  shapeSliders(fluff, "fluff");
  slider(fluff, "fluff", "edgeSoftness", EDGE_SOFTNESS_RANGE, "edge softness");
  slider(fluff, "fluff", "density", DENSITY_RANGE, "density");
  slider(fluff, "fluff", "viewSteps", VIEW_STEPS_RANGE, "view steps");

  // Three sources of color on the fluff render, each with its own on/off.
  const fluffUniforms = renders.fluff.material.uniforms;
  const sun = fluff.addFolder("sun");
  sun.add(fluffUniforms.sunOn!, "value").name("on");
  slider(sun, "fluff", "sunAzimuth", SUN_AZIMUTH_RANGE, "sun azimuth");
  slider(sun, "fluff", "sunElevation", SUN_ELEVATION_RANGE, "sun elevation");
  sun.addColor(fluffUniforms.sunColor!, "value").name("sun color");
  slider(sun, "fluff", "sunBrightness", SUN_BRIGHTNESS_RANGE, "sun brightness");
  sun.add(fluffUniforms.scatterOn!, "value").name("scatter on");
  slider(sun, "fluff", "scatter", SCATTER_RANGE, "scatter");

  const shadow = fluff.addFolder("shadow");
  shadow.add(fluffUniforms.shadowOn!, "value").name("on");
  shadow.addColor(fluffUniforms.shadowColor!, "value").name("shadow color");
  slider(shadow, "fluff", "shadowStrength", SHADOW_STRENGTH_RANGE, "shadow strength");
  slider(shadow, "fluff", "lightSteps", LIGHT_STEPS_RANGE, "light steps");

  const environment = fluff.addFolder("environment");
  environment.add(fluffUniforms.environmentOn!, "value").name("on");
  slider(environment, "fluff", "environment", ENVIRONMENT_RANGE, "amount");

  const solid = gui.addFolder("solid");
  shapeSliders(solid, "solid");
  solid.add(renders.solid.material.uniforms.shading!, "value").name("surface shading");
  fluff.close();
  solid.close();
  return gui;
}
