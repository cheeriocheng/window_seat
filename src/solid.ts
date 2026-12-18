import * as THREE from "three";
import { createRenderMesh, type RenderMesh, type Shape } from "./cloud";

const SHAPE: Shape = { blendRadius: 0.23, noiseStrength: 0.5, noiseScale: 0.47 };
const COLOR = "#ffffff";
const SHADING_DIRECTION = new THREE.Vector3(0.4, 0.7, 0.6).normalize();
const MAX_STEPS = 128;
const STEP_SCALE = 0.5;
const HIT_DISTANCE = 0.002;

/** The solid render: the cloud as a solid surface, found by a raymarch and shaded by its normal. */
export function createSolid(spheres: THREE.Sphere[]): RenderMesh {
  return createRenderMesh(spheres, SHAPE, {
    defines: { MAX_STEPS },
    uniforms: {
      shading: { value: true },
      color: { value: new THREE.Color(COLOR) },
      shadingDirection: { value: SHADING_DIRECTION },
      stepScale: { value: STEP_SCALE },
      hitDistance: { value: HIT_DISTANCE },
    },
    fragmentShader: /* glsl */ `
      uniform bool shading;
      uniform vec3 color;
      uniform vec3 shadingDirection;
      uniform float stepScale;
      uniform float hitDistance;

      // Surface normal: the direction in which the SDF grows fastest.
      vec3 surfaceNormal(vec3 p) {
        vec2 e = vec2(0.001, 0.0);
        return normalize(vec3(
          cloudSDF(p + e.xyy) - cloudSDF(p - e.xyy),
          cloudSDF(p + e.yxy) - cloudSDF(p - e.yxy),
          cloudSDF(p + e.yyx) - cloudSDF(p - e.yyx)
        ));
      }

      void main() {
        vec3 origin = cameraPosition;
        vec3 direction = normalize(vWorldPosition - cameraPosition);
        vec2 range = boxRange(origin, direction);
        if (range.y <= range.x) discard;

        // Surface raymarch: step forward by the SDF value until the surface is reached.
        // Noise makes the SDF less exact, so each step is shortened by stepScale.
        float t = range.x;
        bool hit = false;
        for (int i = 0; i < MAX_STEPS; i++) {
          if (t > range.y) break;
          float d = cloudSDF(origin + direction * t);
          if (d < hitDistance) { hit = true; break; }
          t += d * stepScale;
        }
        if (!hit) discard;

        float shade = 1.0;
        if (shading) {
          vec3 normal = surfaceNormal(origin + direction * t);
          shade = 0.35 + 0.65 * max(dot(normal, shadingDirection), 0.0);
        }
        gl_FragColor = vec4(color * shade, 1.0);
      }
    `,
  });
}
