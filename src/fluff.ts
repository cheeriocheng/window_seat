import * as THREE from "three";
import { createRenderMesh, type RenderMesh, type Shape } from "./cloud";

const SHAPE: Shape = { blendRadius: 0, noiseStrength: 1, noiseScale: 0.5 };
const EDGE_SOFTNESS = 0.3;
const DENSITY = 4;
const VIEW_STEPS = 48;
const MAX_VIEW_STEPS = 128;
const COLOR = "#ffffff";

/** The fluff render: the cloud as a soft volume, drawn by a density raymarch. */
export function createFluff(spheres: THREE.Sphere[]): RenderMesh {
  return createRenderMesh(spheres, SHAPE, {
    defines: { MAX_VIEW_STEPS },
    uniforms: {
      edgeSoftness: { value: EDGE_SOFTNESS },
      density: { value: DENSITY },
      viewSteps: { value: VIEW_STEPS },
      color: { value: new THREE.Color(COLOR) },
    },
    fragmentShader: /* glsl */ `
      uniform float edgeSoftness;
      uniform float density;
      uniform int viewSteps;
      uniform vec3 color;

      // Density at a point: 0 outside the surface, rising to full over edgeSoftness of depth inside.
      float cloudDensity(vec3 p) {
        return smoothstep(0.0, edgeSoftness, -cloudSDF(p)) * density;
      }

      // A different number from 0 to 1 for every pixel.
      float pixelRandom() {
        return fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec3 origin = cameraPosition;
        vec3 direction = normalize(vWorldPosition - cameraPosition);
        vec2 range = boxRange(origin, direction);
        if (range.y <= range.x) discard;

        // Density raymarch: walk through the box in equal steps.
        // transmittance is the share of the sky still visible through the cloud so far.
        float stepSize = (range.y - range.x) / float(viewSteps);
        float jitter = pixelRandom();
        float transmittance = 1.0;
        for (int i = 0; i < MAX_VIEW_STEPS; i++) {
          if (i >= viewSteps || transmittance < 0.01) break;
          vec3 p = origin + direction * (range.x + (float(i) + jitter) * stepSize);
          transmittance *= exp(-cloudDensity(p) * stepSize);
        }
        float alpha = 1.0 - transmittance;
        gl_FragColor = vec4(color * alpha, alpha);
      }
    `,
  });
}
