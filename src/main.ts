import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createSky } from "./sky";
import { spheres, createSphereWireframe } from "./spheres";
import { createFluff } from "./render_fluff";
import { createSolid } from "./render_solid";
import { createSun } from "./render_sun";
import { createMenu } from "./menu";
import { createScroll, slotOffset, cloudX, didWrap } from "./scroll";
import { SEED, GENERATED_CLOUDS, createRandom, generateCloud, vary, edgeSoftnessAt, type GeneratedCloud, type Setting, type Variation } from "./generator";
import type { RenderMesh } from "./cloud";
import { createView, smoothFps } from "./view";

const renderer = new THREE.WebGLRenderer({ antialias: true });
const view = createView();
renderer.setPixelRatio(view.resolution);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 0, 10);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.update();

const sky = createSky();
scene.add(sky);
const skyColors = (sky.material as THREE.ShaderMaterial).uniforms;

const sphereWireframe = createSphereWireframe(spheres);
sphereWireframe.renderOrder = 2;

const fluff = createFluff(spheres, { top: skyColors.zenith!.value, horizon: skyColors.horizon!.value });
const solid = createSolid(spheres);

// The sun is drawn from the fluff render's own light values, so there is one sun.
const fluffLight = fluff.material.uniforms;
scene.add(createSun({ sunOn: fluffLight.sunOn!, sunAzimuth: fluffLight.sunAzimuth!, sunElevation: fluffLight.sunElevation!, sunColor: fluffLight.sunColor! }));

// The cloud: wireframe and both renders in one group, so scroll moves them together.
const cloud = new THREE.Group();
cloud.add(sphereWireframe, fluff, solid);
scene.add(cloud);
const scroll = createScroll();

// Generated clouds. Each has its own spheres, wireframe and renders, its own slot along the wrap span, and a nudge off that slot.
interface GeneratedSkyCloud {
  group: THREE.Group;
  wireframe: THREE.Group;
  fluff: RenderMesh;
  solid: RenderMesh;
  slot: number;
  slotX: number;
  nudge: number;
  variation: Variation;
}
const random = createRandom(SEED);
const OWN_UNIFORMS = new Set(["spheres", "sphereCount", "boxMin", "boxMax"]);

/** Makes a render of a generated cloud read cloud 1's values, so the cloud menu drives it too. */
function followCloud1(mesh: RenderMesh, cloud1: RenderMesh, variation: Variation): void {
  for (const name of Object.keys(mesh.material.uniforms)) {
    if (!OWN_UNIFORMS.has(name) && !(name in variation)) mesh.material.uniforms[name] = cloud1.material.uniforms[name]!;
  }
}

/** Builds the wireframe and both renders for one generated cloud. */
function buildParts(made: GeneratedCloud) {
  const fluffPart = createFluff(made.spheres, { top: skyColors.zenith!.value, horizon: skyColors.horizon!.value });
  const solidPart = createSolid(made.spheres);
  followCloud1(fluffPart, fluff, made.variation);
  followCloud1(solidPart, solid, made.variation);
  return { wireframe: createSphereWireframe(made.spheres), fluff: fluffPart, solid: solidPart, variation: made.variation, nudge: made.nudge };
}

/** Puts freshly built parts into the cloud's group, at the generated height and distance. */
function place(target: GeneratedSkyCloud, made: GeneratedCloud): void {
  target.group.add(target.wireframe, target.fluff, target.solid);
  target.group.position.y = made.y;
  target.group.position.z = made.z;
}

/** Gives a generated cloud a new shape, place and variation. Runs on each wrap, while the cloud is off-screen. */
function reshape(target: GeneratedSkyCloud): void {
  for (const mesh of [target.fluff, target.solid, target.wireframe.children[0] as THREE.Mesh]) {
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
  target.group.clear();
  const made = generateCloud(random);
  Object.assign(target, buildParts(made));
  place(target, made);
}

const generated: GeneratedSkyCloud[] = [];
for (let i = 1; i <= GENERATED_CLOUDS; i++) {
  const made = generateCloud(random);
  const slot = slotOffset(i, GENERATED_CLOUDS + 1);
  const target: GeneratedSkyCloud = { group: new THREE.Group(), slot, slotX: cloudX(scroll.x, slot), ...buildParts(made) };
  place(target, made);
  target.group.position.x = target.slotX + target.nudge;
  scene.add(target.group);
  generated.push(target);
}

/** Per frame: a generated cloud shows the same render as cloud 1, at the slider values plus its own variation. */
function matchCloud1(target: GeneratedSkyCloud): void {
  target.wireframe.visible = sphereWireframe.visible;
  const distance = target.group.position.distanceTo(camera.position);
  for (const [mesh, cloud1] of [[target.fluff, fluff], [target.solid, solid]] as const) {
    mesh.visible = cloud1.visible;
    for (const setting of Object.keys(target.variation) as Setting[]) {
      const uniform = mesh.material.uniforms[setting];
      if (!uniform) continue;
      const value = vary(setting, cloud1.material.uniforms[setting]!.value, target.variation);
      uniform.value = setting === "edgeSoftness" ? edgeSoftnessAt(value, distance) : value;
    }
  }
}

/** Farther clouds are drawn first, nearer ones over them. Each wireframe is drawn just after its own cloud. */
const drawOrder = [{ group: cloud, wireframe: sphereWireframe }, ...generated];
function sortDrawOrder(): void {
  const farFirst = [...drawOrder].sort((a, b) => b.group.position.distanceToSquared(camera.position) - a.group.position.distanceToSquared(camera.position));
  farFirst.forEach((entry, rank) => {
    entry.group.renderOrder = rank + 1;
    entry.wireframe.renderOrder = rank + 1.5;
  });
}

createMenu({ scroll, view, onResolution: (resolution) => renderer.setPixelRatio(resolution), sphereWireframe, renders: { fluff, solid } });

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime: number | undefined;
renderer.setAnimationLoop((time) => {
  const seconds = lastTime === undefined ? 0 : (time - lastTime) / 1000;
  lastTime = time;
  view.fps = smoothFps(view.fps, seconds);
  scroll.update(seconds);
  cloud.position.x = cloudX(scroll.x, 0);
  for (const target of generated) {
    const slotX = cloudX(scroll.x, target.slot);
    if (didWrap(target.slotX, slotX)) reshape(target);
    target.slotX = slotX;
    target.group.position.x = slotX + target.nudge;
    matchCloud1(target);
  }
  sortDrawOrder();
  renderer.render(scene, camera);
});
