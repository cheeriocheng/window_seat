import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRandom, generateSpheres, generateCloud, isConnected, extentX, vary, edgeSoftnessAt, REFERENCE_DISTANCE,
  BASE_COUNT, TOP_COUNT, DEPTH_COUNT, CLOUD_WIDTH, RADIUS, BASE_Y, HEIGHT, DISTANCE, SLOT_NUDGE, VARIATION, type Setting,
} from "../src/generator.ts";
import { MAX_SPHERES } from "../src/sdf.ts";
import * as THREE from "three";

const flat = (spheres: THREE.Sphere[]) => spheres.flatMap((s) => [s.center.x, s.center.y, s.center.z, s.radius]);

test("generator: the same seed gives the same spheres", () => {
  assert.deepEqual(flat(generateSpheres(createRandom(1))), flat(generateSpheres(createRandom(1))));
});

test("generator: different seeds give different spheres", () => {
  assert.notDeepEqual(flat(generateSpheres(createRandom(1))), flat(generateSpheres(createRandom(2))));
});

test("generator: one seed gives a sequence of different clouds", () => {
  const random = createRandom(1);
  assert.notDeepEqual(flat(generateSpheres(random)), flat(generateSpheres(random)));
});

test("generator: the recipe counts add up to 6 to 15 and fit the shader limit", () => {
  assert.equal(BASE_COUNT.min + TOP_COUNT.min + DEPTH_COUNT.min, 6);
  assert.equal(BASE_COUNT.max + TOP_COUNT.max + DEPTH_COUNT.max, 15);
  assert.ok(15 <= MAX_SPHERES);
});

test("generator: 1000 seeds all give a valid cloud", () => {
  const counts = new Set<number>();
  for (let seed = 1; seed <= 1000; seed++) {
    const spheres = generateSpheres(createRandom(seed));
    counts.add(spheres.length);
    assert.ok(spheres.length >= 6 && spheres.length <= 15, `seed ${seed}: ${spheres.length} spheres`);
    for (const s of spheres) {
      assert.ok(s.radius >= RADIUS.min && s.radius <= RADIUS.max, `seed ${seed}: radius ${s.radius}`);
      assert.ok(s.center.y - s.radius >= BASE_Y - 1e-9, `seed ${seed}: sphere below the base`);
    }
    const lowest = Math.min(...spheres.map((s) => s.center.y - s.radius));
    assert.ok(Math.abs(lowest - BASE_Y) < 1e-9, `seed ${seed}: base at ${lowest}`);
    const extent = extentX(spheres);
    const width = extent.max - extent.min;
    assert.ok(width >= CLOUD_WIDTH.min && width <= CLOUD_WIDTH.max + 1e-9, `seed ${seed}: width ${width}`);
    assert.ok(Math.abs(extent.min + extent.max) < 1e-9, `seed ${seed}: not centered`);
    assert.ok(isConnected(spheres), `seed ${seed}: stray sphere`);
  }
  assert.ok(counts.has(6) && counts.has(15), "both ends of the count range show up");
});

test("generator: one seed can feed 5000 clouds in a row", () => {
  const random = createRandom(1);
  for (let i = 0; i < 5000; i++) {
    const cloud = generateCloud(random);
    assert.ok(cloud.y >= HEIGHT.min && cloud.y <= HEIGHT.max);
    assert.ok(cloud.z >= DISTANCE.min && cloud.z <= DISTANCE.max);
    assert.ok(cloud.nudge >= SLOT_NUDGE.min && cloud.nudge <= SLOT_NUDGE.max);
    for (const setting of Object.keys(VARIATION) as Setting[]) {
      const v = cloud.variation[setting];
      assert.ok(v >= VARIATION[setting].min && v <= VARIATION[setting].max, `${setting} ${v}`);
    }
  }
});

test("isConnected: spots a stray sphere", () => {
  const a = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1);
  const b = new THREE.Sphere(new THREE.Vector3(1.5, 0, 0), 1);
  const far = new THREE.Sphere(new THREE.Vector3(9, 0, 0), 1);
  assert.ok(isConnected([a, b]));
  assert.ok(!isConnected([a, b, far]));
});

test("vary: blend radius is added, the rest are within 10% of the slider value", () => {
  const { variation } = generateCloud(createRandom(1));
  const blend = vary("blendRadius", 0, variation);
  assert.ok(blend >= 0 && blend <= 0.1);
  for (const setting of ["noiseStrength", "noiseScale", "edgeSoftness", "density"] as const) {
    const value = vary(setting, 4, variation);
    assert.ok(value >= 3.6 - 1e-9 && value <= 4.4 + 1e-9, `${setting} ${value}`);
    assert.equal(vary(setting, 0, variation), 0);
  }
});

test("edgeSoftnessAt: the slider value at cloud 1's distance, half at half the distance", () => {
  assert.equal(edgeSoftnessAt(0.3, REFERENCE_DISTANCE), 0.3);
  assert.equal(edgeSoftnessAt(0.3, REFERENCE_DISTANCE / 2), 0.15);
  assert.ok(Math.abs(edgeSoftnessAt(0.3, REFERENCE_DISTANCE * 1.4) - 0.42) < 1e-9);
});

test("nudge: stays within 1.5 units of the slot", () => {
  assert.deepEqual(SLOT_NUDGE, { min: -1.5, max: 1.5 });
});
