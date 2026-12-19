import * as THREE from "three";

const DISC_SIZE = 1.0; // degrees, radius of the bright disc
const GLOW_SIZE = 7.0; // degrees, how far the glow reaches before it has faded to about a third
const GLOW_STRENGTH = 0.45;
const SUN_SPHERE_RADIUS = 450; // inside the sky sphere (500), far outside the clouds

/** The light values the sun is drawn from. These are the fluff render's own uniforms, so its menu sliders move the drawn sun too. */
type SunLight = Record<"sunOn" | "sunAzimuth" | "sunElevation" | "sunColor", THREE.IUniform>;

/** The sun render: a bright disc and a soft glow, added on top of the sky at the sun direction. */
export function createSun(light: SunLight): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    // Added to the sky color behind it, so the sky still shows through the glow.
    blending: THREE.AdditiveBlending,
    uniforms: {
      sunOn: light.sunOn,
      sunAzimuth: light.sunAzimuth,
      sunElevation: light.sunElevation,
      sunColor: light.sunColor,
      discSize: { value: DISC_SIZE },
      glowSize: { value: GLOW_SIZE },
      glowStrength: { value: GLOW_STRENGTH },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform bool sunOn;
      uniform float sunAzimuth;
      uniform float sunElevation;
      uniform vec3 sunColor;
      uniform float discSize;
      uniform float glowSize;
      uniform float glowStrength;
      varying vec3 vWorldPosition;

      // Direction pointing toward the sun. Same formula as sunDirection in render_fluff.ts.
      vec3 sunDirection() {
        float azimuth = radians(sunAzimuth);
        float elevation = radians(sunElevation);
        return vec3(sin(azimuth) * cos(elevation), sin(elevation), cos(azimuth) * cos(elevation));
      }

      void main() {
        if (!sunOn) discard;
        // Angle, in degrees, between this sky pixel and the sun.
        vec3 direction = normalize(vWorldPosition - cameraPosition);
        float angle = degrees(acos(clamp(dot(direction, sunDirection()), -1.0, 1.0)));
        float disc = 1.0 - smoothstep(discSize * 0.85, discSize, angle);
        float glow = exp(-angle / glowSize) * glowStrength;
        gl_FragColor = vec4(sunColor * (disc + glow), 1.0);
      }
    `,
  });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_SPHERE_RADIUS, 32, 16), material);
  sun.frustumCulled = false;
  sun.renderOrder = 0.5; // after the sky (0), before the clouds (1)
  return sun;
}
