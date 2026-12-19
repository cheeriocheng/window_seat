import * as THREE from "three";
import { createNoiseTexture } from "./noise";
import { MAX_SPHERES, sdfShader } from "./sdf";

const BOX_PADDING = 1.0;

/** The three values that shape the cloud. Each render owns its own set. */
export interface Shape {
  blendRadius: number;
  noiseStrength: number;
  noiseScale: number;
}

export type RenderMesh = THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;

/** One noise texture, shared by every render. */
let noiseTexture: THREE.Data3DTexture | undefined;

/** Shader code shared by every render: the SDF with noise, and where a ray crosses the box. */
const shapeShader = /* glsl */ `
  precision highp sampler3D;
  ${sdfShader}
  uniform sampler3D noiseTexture;
  uniform float noiseStrength;
  uniform float noiseScale;
  uniform vec3 boxMin;
  uniform vec3 boxMax;
  // Cloud space: the cloud's own coordinates, where it sits at rest however far it has moved.
  // Both the point on the box and the camera arrive in cloud space, so the noise travels with the cloud.
  varying vec3 vWorldPosition;
  varying vec3 vCloudCamera;
  #define cameraPosition vCloudCamera

  // The spheres' SDF plus noise. Noise is shifted to -0.5..0.5, so it pushes the surface out and in.
  float cloudSDF(vec3 p) {
    return spheresSDF(p) + (texture(noiseTexture, p * noiseScale).r - 0.5) * noiseStrength;
  }

  // Where the ray enters and leaves the box, as distances along the ray.
  vec2 boxRange(vec3 origin, vec3 direction) {
    vec3 t0 = (boxMin - origin) / direction;
    vec3 t1 = (boxMax - origin) / direction;
    vec3 tNear = min(t0, t1);
    vec3 tFar = max(t0, t1);
    return vec2(max(max(tNear.x, tNear.y), max(tNear.z, 0.0)), min(min(tFar.x, tFar.y), tFar.z));
  }
`;

/**
 * Builds one render of the cloud: a box mesh around the spheres whose shader raymarches the shape.
 * The render supplies its own shader code, uniforms and defines. The shape code above is added for it.
 */
export function createRenderMesh(
  spheres: THREE.Sphere[],
  shape: Shape,
  render: { fragmentShader: string; uniforms: Record<string, THREE.IUniform>; defines?: Record<string, number> },
): RenderMesh {
  const box = new THREE.Box3();
  for (const sphere of spheres) box.union(sphere.getBoundingBox(new THREE.Box3()));
  box.expandByScalar(BOX_PADDING);

  const sphereUniform = Array.from({ length: MAX_SPHERES }, (_, i) => {
    const sphere = spheres[i];
    return sphere
      ? new THREE.Vector4(sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius)
      : new THREE.Vector4();
  });

  noiseTexture ??= createNoiseTexture();

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    // Blend the cloud over the sky by its alpha. Colors are written already multiplied by alpha.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    defines: { MAX_SPHERES, ...render.defines },
    uniforms: {
      spheres: { value: sphereUniform },
      sphereCount: { value: Math.min(spheres.length, MAX_SPHERES) },
      blendRadius: { value: shape.blendRadius },
      noiseTexture: { value: noiseTexture },
      noiseStrength: { value: shape.noiseStrength },
      noiseScale: { value: shape.noiseScale },
      boxMin: { value: box.min },
      boxMax: { value: box.max },
      ...render.uniforms,
    },
    vertexShader: /* glsl */ `
      uniform vec3 boxMin;
      uniform vec3 boxMax;
      varying vec3 vWorldPosition;
      varying vec3 vCloudCamera;
      void main() {
        // How far the cloud has moved from rest. Taking it off puts the camera in cloud space.
        vec3 boxCenter = (boxMin + boxMax) * 0.5;
        vec3 cloudOffset = modelMatrix[3].xyz - boxCenter;
        vWorldPosition = position + boxCenter;
        vCloudCamera = cameraPosition - cloudOffset;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: shapeShader + render.fragmentShader,
  });

  const size = box.getSize(new THREE.Vector3());
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
  box.getCenter(mesh.position);
  mesh.renderOrder = 1;
  return mesh;
}
