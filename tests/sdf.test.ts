import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { sphereDistance, smoothMin, spheresSDF } from "../src/sdf.ts";
import { spheres } from "../src/spheres.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const at = (x: number, y: number, z: number) => ({ x, y, z });
const unit = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1);

test("sphereDistance: negative inside, zero on the surface, positive outside", () => {
  near(sphereDistance(at(0, 0, 0), unit), -1);
  near(sphereDistance(at(1, 0, 0), unit), 0);
  near(sphereDistance(at(0, 3, 0), unit), 2);
});

test("smoothMin: equals min when the inputs differ by k or more", () => {
  near(smoothMin(1, 2, 0.5), 1);
  near(smoothMin(2, 1, 1), 1);
});

test("smoothMin: never above min, deepest dip is k / 4 at equal inputs", () => {
  for (const [a, b] of [[0, 0], [0.1, 0.3], [-1, -0.9]] as const) {
    assert.ok(smoothMin(a, b, 0.4) <= Math.min(a, b));
  }
  near(smoothMin(1, 1, 0.4), 1 - 0.1);
});

test("smoothMin: symmetric, and k = 0 is a plain min", () => {
  near(smoothMin(0.2, 0.3, 0.4), smoothMin(0.3, 0.2, 0.4));
  near(smoothMin(0.2, 0.3, 0), 0.2);
});

test("spheresSDF: one sphere equals sphereDistance", () => {
  near(spheresSDF(at(0.5, 2, -1), [unit], 0.4), sphereDistance(at(0.5, 2, -1), unit));
});

test("spheresSDF: two touching spheres fuse at the seam", () => {
  const a = new THREE.Sphere(new THREE.Vector3(-1, 0, 0), 1);
  const b = new THREE.Sphere(new THREE.Vector3(1, 0, 0), 1);
  const seam = at(0, 0.3, 0);
  const hard = Math.min(sphereDistance(seam, a), sphereDistance(seam, b));
  assert.ok(hard > 0, "seam point is outside both spheres");
  assert.ok(spheresSDF(seam, [a, b], 0.4) < hard, "smooth union pulls the surface outward");
  near(spheresSDF(seam, [a, b], 0), hard);
});

test("spheresSDF: the cloud's spheres are solid at the origin and empty far away", () => {
  assert.ok(spheresSDF(at(0, 0, 0), spheres, 0.4) < 0);
  assert.ok(spheresSDF(at(10, 10, 10), spheres, 0.4) > 0);
});
