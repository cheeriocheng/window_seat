import type * as THREE from "three";

type Point = { x: number; y: number; z: number };

/** Signed distance from point p to one sphere's surface. Negative inside. */
export function sphereDistance(p: Point, sphere: THREE.Sphere): number {
  const dx = p.x - sphere.center.x;
  const dy = p.y - sphere.center.y;
  const dz = p.z - sphere.center.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - sphere.radius;
}

/** Soft minimum of two distances. Equals min(a, b) when they differ by k or more. */
export function smoothMin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** The SDF: smooth union of every sphere's distance. k is the blend radius. */
export function spheresSDF(p: Point, spheres: THREE.Sphere[], k: number): number {
  let d = Infinity;
  for (const sphere of spheres) d = smoothMin(d, sphereDistance(p, sphere), k);
  return d;
}

/** Largest sphere count the shader accepts. */
export const MAX_SPHERES = 16;

/** The same SDF as shader code. Must stay in step with the functions above. */
export const sdfShader = /* glsl */ `
  uniform vec4 spheres[MAX_SPHERES]; // xyz = center, w = radius
  uniform int sphereCount;
  uniform float blendRadius;

  float smoothMin(float a, float b, float k) {
    if (k <= 0.0) return min(a, b);
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }

  float spheresSDF(vec3 p) {
    float d = 1e9;
    for (int i = 0; i < MAX_SPHERES; i++) {
      if (i >= sphereCount) break;
      d = smoothMin(d, length(p - spheres[i].xyz) - spheres[i].w, blendRadius);
    }
    return d;
  }
`;
