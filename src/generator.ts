import * as THREE from "three";

/** The cloud generator: a recipe turns random numbers into a cloud. Same seed, same sequence of clouds. */

export const SEED = 1;
export const GENERATED_CLOUDS = 7;

type Range = { min: number; max: number };

// Recipe: how many spheres of each kind. The three counts add up to 6 to 15.
export const BASE_COUNT: Range = { min: 3, max: 6 }; // the row sharing the flat base
export const TOP_COUNT: Range = { min: 2, max: 6 }; // smaller spheres stacked on top
export const DEPTH_COUNT: Range = { min: 1, max: 3 }; // spheres pushed front or back

// Recipe: sizes.
export const CLOUD_WIDTH: Range = { min: 3, max: 6 }; // units, edge to edge
export const RADIUS: Range = { min: 0.5, max: 1.1 }; // every sphere stays inside this
export const BASE_Y = -0.9; // the flat base, same height as cloud 1
const END_RADIUS: Range = { min: 0.5, max: 0.8 }; // the two ends of the base row
const MIDDLE_RADIUS: Range = { min: 0.75, max: 1.1 }; // the rest of the base row
const TOP_RADIUS: Range = { min: 0.5, max: 0.8 };
const DEPTH_RADIUS: Range = { min: 0.6, max: 1.0 };

// Recipe: placement of each sphere against its neighbor. 1 would mean just touching.
const BASE_SPACING: Range = { min: 0.6, max: 0.85 };
const TOP_REACH: Range = { min: 0.5, max: 0.7 };
const TOP_TILT: Range = { min: -0.6, max: 0.6 }; // radians off straight up
const TOP_ON_TOP_CHANCE = 0.3; // how often a top sphere sits on another top sphere
const DEPTH_PUSH: Range = { min: 0.5, max: 0.7 }; // units front or back
const DEPTH_JITTER: Range = { min: -0.2, max: 0.2 };

// Where a generated cloud sits in the sky.
export const HEIGHT: Range = { min: -2, max: 2 }; // y
export const DISTANCE: Range = { min: -4, max: 5 }; // z; the camera is at z 10, so +5 is nearest
export const SLOT_NUDGE: Range = { min: -1.5, max: 1.5 }; // x, off the cloud's even slot, so clouds do not march in a row

// How far a generated cloud's settings stray from the menu sliders.
// Blend radius is added to the slider value. The rest multiply it.
export const VARIATION = {
  blendRadius: { min: 0, max: 0.1 },
  noiseStrength: { min: 0.9, max: 1.1 },
  noiseScale: { min: 0.9, max: 1.1 },
  edgeSoftness: { min: 0.9, max: 1.1 },
  density: { min: 0.9, max: 1.1 },
} satisfies Record<string, Range>;

export type Setting = keyof typeof VARIATION;
export type Variation = Record<Setting, number>;
export type Random = () => number;

export interface GeneratedCloud {
  spheres: THREE.Sphere[];
  y: number;
  z: number;
  variation: Variation;
  /** How far the cloud sits from its even slot along x. */
  nudge: number;
}

const MAX_TRIES = 200;

/** Seeded random numbers from 0 up to 1 (mulberry32). The same seed always gives the same sequence. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: Random, range: Range) => range.min + random() * (range.max - range.min);
const whole = (random: Random, range: Range) => range.min + Math.floor(random() * (range.max - range.min + 1));
const pick = <T>(random: Random, list: T[]): T => list[Math.floor(random() * list.length)]!;

/** Left and right edges of a set of spheres. */
export function extentX(spheres: THREE.Sphere[]): Range {
  return {
    min: Math.min(...spheres.map((s) => s.center.x - s.radius)),
    max: Math.max(...spheres.map((s) => s.center.x + s.radius)),
  };
}

/** True when every sphere can be reached from the first through overlapping neighbors. No stray puffs. */
export function isConnected(spheres: THREE.Sphere[]): boolean {
  const reached = new Set([0]);
  const queue = [0];
  while (queue.length > 0) {
    const a = spheres[queue.pop()!]!;
    spheres.forEach((b, i) => {
      if (!reached.has(i) && a.center.distanceTo(b.center) < a.radius + b.radius) {
        reached.add(i);
        queue.push(i);
      }
    });
  }
  return reached.size === spheres.length;
}

/** One go at the recipe. The result may be too wide or too narrow. generateSpheres checks and retries. */
function tryRecipe(random: Random): THREE.Sphere[] {
  // 1. The base row: spheres side by side along x, all resting on the flat base.
  const base: THREE.Sphere[] = [];
  const baseCount = whole(random, BASE_COUNT);
  let x = 0;
  for (let i = 0; i < baseCount; i++) {
    const radius = between(random, i === 0 || i === baseCount - 1 ? END_RADIUS : MIDDLE_RADIUS);
    if (i > 0) x += (base[i - 1]!.radius + radius) * between(random, BASE_SPACING);
    base.push(new THREE.Sphere(new THREE.Vector3(x, BASE_Y + radius, between(random, DEPTH_JITTER)), radius));
  }
  // A row that came out too wide is squeezed along x. Squeezing only adds overlap.
  const first = base[0]!;
  const last = base[baseCount - 1]!;
  if (last.center.x + last.radius + first.radius > CLOUD_WIDTH.max) {
    const squeeze = (CLOUD_WIDTH.max - last.radius - first.radius) / last.center.x;
    for (const sphere of base) sphere.center.x *= squeeze;
  }
  const inner = baseCount > 2 ? base.slice(1, -1) : base;

  // 2. Top spheres: each leans on a base sphere, or now and then on another top sphere.
  const tops: THREE.Sphere[] = [];
  const stacked: THREE.Sphere[] = [];
  const topCount = whole(random, TOP_COUNT);
  for (let i = 0; i < topCount; i++) {
    const onTop = tops.length > 0 && random() < TOP_ON_TOP_CHANCE;
    const parent = pick(random, onTop ? tops : inner);
    const radius = between(random, TOP_RADIUS);
    const tilt = between(random, TOP_TILT);
    const reach = (parent.radius + radius) * between(random, TOP_REACH);
    const center = parent.center.clone().add(new THREE.Vector3(Math.sin(tilt) * reach, Math.cos(tilt) * reach, between(random, DEPTH_JITTER)));
    (onTop ? stacked : tops).push(new THREE.Sphere(center, radius));
  }

  // 3. Depth spheres: pushed toward or away from the camera, so the cloud is not a flat cutout.
  const depth: THREE.Sphere[] = [];
  const depthCount = whole(random, DEPTH_COUNT);
  for (let i = 0; i < depthCount; i++) {
    const parent = pick(random, inner);
    const radius = between(random, DEPTH_RADIUS);
    const side = random() < 0.5 ? -1 : 1;
    const center = new THREE.Vector3(
      parent.center.x + between(random, DEPTH_JITTER),
      Math.max(BASE_Y + radius, parent.center.y + between(random, DEPTH_JITTER)),
      parent.center.z + side * between(random, DEPTH_PUSH),
    );
    depth.push(new THREE.Sphere(center, radius));
  }

  // Center the cloud on x = 0.
  const spheres = [...base, ...tops, ...stacked, ...depth];
  const extent = extentX(spheres);
  const shift = (extent.min + extent.max) / 2;
  for (const sphere of spheres) sphere.center.x -= shift;
  return spheres;
}

/** A set of spheres from the recipe: right width, all connected. */
export function generateSpheres(random: Random): THREE.Sphere[] {
  for (let i = 0; i < MAX_TRIES; i++) {
    const spheres = tryRecipe(random);
    const extent = extentX(spheres);
    const width = extent.max - extent.min;
    if (width >= CLOUD_WIDTH.min && width <= CLOUD_WIDTH.max && isConnected(spheres)) return spheres;
  }
  throw new Error("generator: no valid cloud after " + MAX_TRIES + " tries");
}

/** One whole generated cloud: its spheres, where it sits, and how its settings stray from the sliders. */
export function generateCloud(random: Random): GeneratedCloud {
  const spheres = generateSpheres(random);
  const y = between(random, HEIGHT);
  const z = between(random, DISTANCE);
  const variation = {} as Variation;
  for (const setting of Object.keys(VARIATION) as Setting[]) variation[setting] = between(random, VARIATION[setting]);
  const nudge = between(random, SLOT_NUDGE);
  return { spheres, y, z, variation, nudge };
}

/** A generated cloud's value for one setting, from the slider value and the cloud's own variation. */
export function vary(setting: Setting, sliderValue: number, variation: Variation): number {
  return setting === "blendRadius" ? sliderValue + variation[setting] : sliderValue * variation[setting];
}

// Sharp near clouds. Cloud 1 rests this far from the camera, and the edge softness slider is tuned there.
export const REFERENCE_DISTANCE = 10;

/** Edge softness for a cloud at some distance from the camera. Closer means a thinner soft edge, so it looks the same width on screen. */
export function edgeSoftnessAt(edgeSoftness: number, distance: number): number {
  return (edgeSoftness * distance) / REFERENCE_DISTANCE;
}
