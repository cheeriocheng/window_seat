import * as THREE from "three";

const NOISE_SIZE = 64;
const NOISE_SEED = 1;
/** Each octave: how many random cells span the texture, and how much it counts. Weights sum to 1. */
const NOISE_OCTAVES = [
  { cells: 4, weight: 0.55 },
  { cells: 8, weight: 0.3 },
  { cells: 16, weight: 0.15 },
];

/** Small seeded random generator, so the noise is the same on every load. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One octave: random values on a grid of cells³ points, blended smoothly in between. Wraps at the edges. */
function createOctave(cells: number, random: () => number): (x: number, y: number, z: number) => number {
  const grid = Float32Array.from({ length: cells ** 3 }, random);
  const at = (x: number, y: number, z: number) => grid[(x % cells) + cells * ((y % cells) + cells * (z % cells))]!;
  const fade = (t: number) => t * t * (3 - 2 * t);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return (x, y, z) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
    const tx = fade(x - x0), ty = fade(y - y0), tz = fade(z - z0);
    return mix(
      mix(mix(at(x0, y0, z0), at(x0 + 1, y0, z0), tx), mix(at(x0, y0 + 1, z0), at(x0 + 1, y0 + 1, z0), tx), ty),
      mix(mix(at(x0, y0, z0 + 1), at(x0 + 1, y0, z0 + 1), tx), mix(at(x0, y0 + 1, z0 + 1), at(x0 + 1, y0 + 1, z0 + 1), tx), ty),
      tz,
    );
  };
}

/** A 3D texture of smooth noise, values 0 to 1. It tiles, so the shader can repeat it. */
export function createNoiseTexture(): THREE.Data3DTexture {
  const random = createRandom(NOISE_SEED);
  const octaves = NOISE_OCTAVES.map(({ cells, weight }) => ({ cells, weight, sample: createOctave(cells, random) }));
  const data = new Uint8Array(NOISE_SIZE ** 3);
  let i = 0;
  for (let z = 0; z < NOISE_SIZE; z++) {
    for (let y = 0; y < NOISE_SIZE; y++) {
      for (let x = 0; x < NOISE_SIZE; x++) {
        let value = 0;
        for (const { cells, weight, sample } of octaves) {
          const s = cells / NOISE_SIZE;
          value += weight * sample(x * s, y * s, z * s);
        }
        data[i++] = Math.round(value * 255);
      }
    }
  }
  const texture = new THREE.Data3DTexture(data, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE);
  texture.format = THREE.RedFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}
