import * as THREE from "three";

/** The spheres for the one cloud. Bottom row first: those four share a base at y = -0.9. */
export const spheres: THREE.Sphere[] = [
  new THREE.Sphere(new THREE.Vector3(-1.3, -0.15, 0.0), 0.75),
  new THREE.Sphere(new THREE.Vector3(-0.5, 0.0, 0.2), 1.05),
  new THREE.Sphere(new THREE.Vector3(0.4, -0.05, 0.0), 0.85),
  new THREE.Sphere(new THREE.Vector3(1.25, -0.2, 0.1), 0.7),
  new THREE.Sphere(new THREE.Vector3(-0.7, 0.65, -0.1), 0.7),
  new THREE.Sphere(new THREE.Vector3(0.1, 1.3, 0.0), 0.7),
  new THREE.Sphere(new THREE.Vector3(0.8, 0.5, -0.2), 0.6),
  new THREE.Sphere(new THREE.Vector3(-0.1, 0.2, 0.6), 0.7),
  new THREE.Sphere(new THREE.Vector3(-0.2, .1, -0.6), 1),
];

const WIREFRAME_COLOR = "#ffffff";
const WIREFRAME_SEGMENTS = { width: 16, height: 12 };

/** One wireframe mesh per sphere, grouped so they show or hide together. */
export function createSphereWireframe(spheres: THREE.Sphere[]): THREE.Group {
  const material = new THREE.MeshBasicMaterial({ color: WIREFRAME_COLOR, wireframe: true });
  const unitSphere = new THREE.SphereGeometry(1, WIREFRAME_SEGMENTS.width, WIREFRAME_SEGMENTS.height);
  const group = new THREE.Group();
  for (const sphere of spheres) {
    const mesh = new THREE.Mesh(unitSphere, material);
    mesh.position.copy(sphere.center);
    mesh.scale.setScalar(sphere.radius);
    group.add(mesh);
  }
  return group;
}
