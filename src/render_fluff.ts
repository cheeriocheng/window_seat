import * as THREE from "three";
import { createRenderMesh, type RenderMesh, type Shape } from "./cloud";

const SHAPE: Shape = { blendRadius: 0, noiseStrength: 1, noiseScale: 0.5 };
const EDGE_SOFTNESS = 0.3;
const DENSITY = 4;
const VIEW_STEPS = 48;
const MAX_VIEW_STEPS = 128;
const COLOR = "#ffffff";

// Sun. Azimuth 0 is from behind the camera, 90 is from the right. Elevation 0 is level, 90 is overhead.
const SUN_ON = true;
const SUN_AZIMUTH = 70;
const SUN_ELEVATION = 15;
const SUN_COLOR = "#f7ead9";
const SUN_BRIGHTNESS = 1;
// Scatter: how strongly droplets deflect sunlight forward. 0 is the same brightness from every angle.
const SCATTER_ON = true;
const SCATTER = 0.05;

// Shadow: how sunlight fades on its way through the cloud.
const SHADOW_ON = true;
const SHADOW_COLOR = "#8f8aa8";
const SHADOW_STRENGTH = 0.35;
const LIGHT_STEPS = 6;
const MAX_LIGHT_STEPS = 12;
const LIGHT_REACH = 1.2;

// Environment: tint from the sky.
const ENVIRONMENT_ON = true;
const ENVIRONMENT = 0.3;

/** A color whose numbers are used as written, the same way the sky shader uses its colors. */
const rawColor = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

/** The fluff render: the cloud as a soft volume, drawn by a density raymarch and lit by sun, shadow and sky. */
export function createFluff(spheres: THREE.Sphere[], sky: { top: THREE.Color; horizon: THREE.Color }): RenderMesh {
  return createRenderMesh(spheres, SHAPE, {
    defines: { MAX_VIEW_STEPS, MAX_LIGHT_STEPS },
    uniforms: {
      edgeSoftness: { value: EDGE_SOFTNESS },
      density: { value: DENSITY },
      viewSteps: { value: VIEW_STEPS },
      color: { value: rawColor(COLOR) },
      sunOn: { value: SUN_ON },
      sunAzimuth: { value: SUN_AZIMUTH },
      sunElevation: { value: SUN_ELEVATION },
      sunColor: { value: rawColor(SUN_COLOR) },
      sunBrightness: { value: SUN_BRIGHTNESS },
      scatterOn: { value: SCATTER_ON },
      scatter: { value: SCATTER },
      shadowOn: { value: SHADOW_ON },
      shadowColor: { value: rawColor(SHADOW_COLOR) },
      shadowStrength: { value: SHADOW_STRENGTH },
      lightSteps: { value: LIGHT_STEPS },
      lightReach: { value: LIGHT_REACH },
      environmentOn: { value: ENVIRONMENT_ON },
      environment: { value: ENVIRONMENT },
      skyTop: { value: sky.top },
      skyHorizon: { value: sky.horizon },
    },
    fragmentShader: /* glsl */ `
      uniform float edgeSoftness;
      uniform float density;
      uniform int viewSteps;
      uniform vec3 color;
      uniform bool sunOn;
      uniform float sunAzimuth;
      uniform float sunElevation;
      uniform vec3 sunColor;
      uniform float sunBrightness;
      uniform bool scatterOn;
      uniform float scatter;
      uniform bool shadowOn;
      uniform vec3 shadowColor;
      uniform float shadowStrength;
      uniform int lightSteps;
      uniform float lightReach;
      uniform bool environmentOn;
      uniform float environment;
      uniform vec3 skyTop;
      uniform vec3 skyHorizon;

      // Density from an SDF value: 0 outside the surface, rising to full over edgeSoftness of depth inside.
      float densityFrom(float sdf) {
        return smoothstep(0.0, edgeSoftness, -sdf) * density;
      }

      // A different number from 0 to 1 for every pixel.
      float pixelRandom() {
        return fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      }

      // Direction pointing from the cloud toward the sun.
      vec3 sunDirection() {
        float azimuth = radians(sunAzimuth);
        float elevation = radians(sunElevation);
        return vec3(sin(azimuth) * cos(elevation), sin(elevation), cos(azimuth) * cos(elevation));
      }

      // Light raymarch: the share of sunlight that reaches p, from 0 to 1.
      // Walks a short way toward the sun and adds up the cloud in the way.
      float sunReaching(vec3 p, vec3 toSun) {
        float stepSize = lightReach / float(lightSteps);
        float inTheWay = 0.0;
        for (int i = 0; i < MAX_LIGHT_STEPS; i++) {
          if (i >= lightSteps) break;
          inTheWay += densityFrom(cloudSDF(p + toSun * (float(i) + 0.5) * stepSize));
        }
        return exp(-inTheWay * stepSize * shadowStrength);
      }

      // Phase function (Henyey-Greenstein): how bright scattered sunlight looks from this viewing angle.
      // facingSun is 1 when looking straight toward the sun, -1 when looking straight away from it.
      // Scaled so that scatter 0 gives 1 from every angle.
      float phase(float facingSun) {
        float g = scatter;
        return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * facingSun, 1.5);
      }

      // Color of the cloud at one sample, from the three sources that are switched on.
      vec3 sampleColor(vec3 p, float sdf, vec3 toSun, vec3 viewDirection) {
        vec3 result = color;
        float lit = 0.0;
        if (sunOn) {
          result = sunColor * sunBrightness;
          if (scatterOn) result *= phase(dot(viewDirection, toSun));
          lit = 1.0;
        }
        if (shadowOn) {
          if (sunOn) lit = sunReaching(p, toSun);
          result = mix(shadowColor, result, lit);
        }
        if (environmentOn) {
          // How much this spot faces up: the SDF grows upward on top of the cloud, shrinks upward underneath.
          float facingUp = clamp((cloudSDF(p + vec3(0.0, 0.2, 0.0)) - sdf) / 0.2, -1.0, 1.0);
          vec3 skyColor = mix(skyHorizon, skyTop, 0.5 + 0.5 * facingUp);
          result = mix(result, skyColor, environment * (1.0 - 0.7 * lit));
        }
        return result;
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
        vec3 toSun = sunDirection();
        float transmittance = 1.0;
        vec3 sum = vec3(0.0);
        for (int i = 0; i < MAX_VIEW_STEPS; i++) {
          if (i >= viewSteps || transmittance < 0.01) break;
          vec3 p = origin + direction * (range.x + (float(i) + jitter) * stepSize);
          float sdf = cloudSDF(p);
          float here = densityFrom(sdf);
          if (here <= 0.0) continue;
          // This sample hides a share of what is behind it, and adds that share of its own color.
          float kept = exp(-here * stepSize);
          sum += transmittance * (1.0 - kept) * sampleColor(p, sdf, toSun, direction);
          transmittance *= kept;
        }
        gl_FragColor = vec4(sum, 1.0 - transmittance);
      }
    `,
  });
}
