import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createSky } from "./sky";
import { spheres, createSphereWireframe } from "./spheres";
import { createFluff } from "./fluff";
import { createSolid } from "./solid";
import { createMenu } from "./menu";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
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
scene.add(sphereWireframe);

const fluff = createFluff(spheres, { top: skyColors.zenith!.value, horizon: skyColors.horizon!.value });
const solid = createSolid(spheres);
scene.add(fluff, solid);

createMenu(sphereWireframe, { fluff, solid });

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
});
