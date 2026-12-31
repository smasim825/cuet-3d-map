import * as THREE from 'three';
import hillsUrl from '../assets/outer-hills.bin?url';
import { TERRAIN, unpackHeights } from '../data/terrain.js';
import { setHills } from '../data/ground.js';
import { campusMaterials } from './campus/kit.js';
import { addLift } from './drape.js';
import { pbrOrganicSurface } from './pbrTextures.js';

/*
 * Hills around the campus, from the heightmap baked by scripts/bake-terrain.mjs.
 * Only the hills have geometry: the campus keeps its own ground, and the hills
 * stand on it (`aLift` is the campus height below them). Fine gullies live in a normal texture, so the mesh can
 * stay coarse.
 */
const { centre, size, cells } = TERRAIN;
const N = cells + 1;
const M = size / cells;
const WEST = centre[0] - size / 2;
const NORTH = -(centre[1] + size / 2); // scene z of the northern edge
const STRIDE = 2; // the mesh uses every second height sample
const TILES = 10; // tiles along each side, so hills outside the view are skipped
const SINK = 0.06; // starts just under the campus ground plane

let heights = null;

/** Height of the hills above the campus ground; 0 on campus and until they load. */
function hillHeightAt(x, z) {
  if (!heights) return 0;
  const [u, v] = [(x - WEST) / M, (z - NORTH) / M];
  if (u < 0 || v < 0 || u >= cells || v >= cells) return 0;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b, k] = [u - i, v - j, j * N + i];
  return (heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + N] * (1 - a) + heights[k + N + 1] * a) * b;
}

/** Slope in the red and green channels, sunlight (hills shading hills) in blue. */
function surfaceTexture(sunDir) {
  const data = new Uint8Array(N * N * 4);
  // sun visibility on a coarser grid: walk towards the sun and look for higher ground
  const C = cells / 4 + 1;
  const lit = new Float32Array(C * C).fill(1);
  const flat = Math.hypot(sunDir.x, sunDir.z);
  const [sx, sz, rise] = [sunDir.x / flat, sunDir.z / flat, sunDir.y / flat];
  for (let j = 0; j < C; j++) {
    for (let i = 0; i < C; i++) {
      const [x, z] = [WEST + i * 4 * M, NORTH + j * 4 * M];
      const y = heights[j * 4 * N + i * 4];
      let clear = 1;
      for (let d = 14; d < 390 && clear > 0; d += 12 + d * 0.06) {
        const gap = y + 1 + d * rise - hillHeightAt(x + sx * d, z + sz * d);
        clear = Math.min(clear, 0.5 + (gap / d) * 14);
      }
      lit[j * C + i] = Math.max(0, clear);
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const dx = (heights[k + (i < cells ? 1 : 0)] - heights[k - (i ? 1 : 0)]) / (2 * M);
      const dz = (heights[k + (j < cells ? N : 0)] - heights[k - (j ? N : 0)]) / (2 * M);
      const l = 1 / Math.hypot(dx, 1, dz);
      const [u, v] = [Math.min(C - 1.001, i / 4), Math.min(C - 1.001, j / 4)];
      const [p, q] = [Math.floor(u), Math.floor(v)];
      const [a, b, c] = [u - p, v - q, q * C + p];
      const sun = (lit[c] * (1 - a) + lit[c + 1] * a) * (1 - b) + (lit[c + C] * (1 - a) + lit[c + C + 1] * a) * b;
      data[k * 4] = 127.5 - dx * l * 127.5;
      data[k * 4 + 1] = 127.5 - dz * l * 127.5;
      data[k * 4 + 2] = sun * 255;
      data[k * 4 + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, N, N);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Grass at the foot, green vegetation on gentle slopes, red-brown soil on steep ones. */
function hillMaterial(surface) {
  const green = pbrOrganicSurface({ base: [70, 116, 42], alt: [36, 76, 26], accent: [112, 150, 56], w: 512, metres: 1, freq: 9, microStrength: 0.42, seed: 211 }).map;
  const soil = pbrOrganicSurface({ base: [132, 80, 56], alt: [84, 52, 40], accent: [168, 128, 98], w: 256, metres: 1, freq: 6, microStrength: 0.5, seed: 223 }).map;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  mat.name = 'outerHills';
  const surfaceUniform = { value: surface };
  mat.userData.surfaceUniform = surfaceUniform;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uSurface: surfaceUniform,
      uGreen: { value: green },
      uSoil: { value: soil },
      uGrass: { value: campusMaterials().grass.map },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLift;\nvarying vec3 vHill;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHill = position;\ntransformed.y += aLift;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vHill;
        uniform sampler2D uSurface, uGreen, uSoil, uGrass;
        const float MEAN_GREEN = 0.17; // average of the linear green channel of uGreen
        vec3 triplanar(sampler2D t, vec3 p, vec3 w) {
          return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z;
        }`)
      .replace('#include <map_fragment>', `
        vec2 hillUv = (vHill.xz - vec2(${WEST.toFixed(1)}, ${NORTH.toFixed(1)})) / ${size.toFixed(1)};
        vec4 hill = texture2D(uSurface, (hillUv * ${cells.toFixed(1)} + 0.5) / ${N.toFixed(1)});
        vec3 hillNormal = vec3(hill.r, 0.0, hill.g) * 2.0 - 1.0;
        hillNormal.y = sqrt(max(0.05, 1.0 - dot(hillNormal.xz, hillNormal.xz)));
        hillNormal = normalize(hillNormal);
        // hill shadows fade at the foot, where the campus ground takes over
        float sunlit = mix(1.0, mix(0.12, 1.0, hill.b), smoothstep(0.0, 12.0, vHill.y));
        vec3 w = pow(abs(hillNormal), vec3(4.0));
        w /= w.x + w.y + w.z;
        // the same texture at a much larger scale breaks up the repeats
        float patches = texture2D(uGreen, vHill.zx / 173.0).g / MEAN_GREEN;
        vec3 greenery = triplanar(uGreen, vHill / 23.0, w) * (0.42 + 0.44 * patches);
        greenery *= 0.6 + 0.4 * texture2D(uGreen, vHill.xz / 5.7).g / MEAN_GREEN;
        vec3 earth = triplanar(uSoil, vHill / vec3(17.0, 9.0, 17.0), w);
        // weathered soil: broad stains, and scrub that keeps a hold in places
        float scrub = triplanar(uGreen, vHill / 61.0, w).g / MEAN_GREEN;
        earth *= 0.62 + 0.24 * patches + 0.05 * sin(vHill.y * 0.7 + scrub * 5.0);
        float bare = smoothstep(0.82, 0.72, hillNormal.y + (patches - 1.0) * 0.05 + (scrub - 1.0) * 0.07);
        vec3 lawn = texture2D(uGrass, vec2(vHill.x + 1200.0, 1200.0 - vHill.z) / 14.0).rgb;
        greenery = mix(lawn, greenery, smoothstep(0.5, 9.0, vHill.y));
        diffuseColor.rgb = mix(greenery, earth, bare * smoothstep(1.0, 6.0, vHill.y));`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(hillNormal, 0.0)).xyz);')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse *= sunlit;\nreflectedLight.directSpecular *= sunlit;')
      // the far rim dissolves into the haze instead of ending in a line
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        vec2 rim = min(hillUv, 1.0 - hillUv);
        gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, smoothstep(0.0, 0.1, min(rim.x, rim.y)));`);
  };
  return mat;
}

function hillTile(ti, tj, material) {
  const Q = cells / STRIDE / TILES; // quads along a tile
  const [pos, nor, idx] = [[], [], []];
  const sample = (i, j) => heights[Math.max(0, Math.min(cells, j)) * N + Math.max(0, Math.min(cells, i))];
  for (let j = 0; j <= Q; j++) {
    for (let i = 0; i <= Q; i++) {
      const [a, b] = [(ti * Q + i) * STRIDE, (tj * Q + j) * STRIDE];
      const h = sample(a, b);
      pos.push(WEST + a * M, h - SINK, NORTH + b * M);
      const n = new THREE.Vector3(sample(a - 1, b) - sample(a + 1, b), 2 * M, sample(a, b - 1) - sample(a, b + 1)).normalize();
      nor.push(n.x, n.y, n.z);
      if (i === Q || j === Q) continue;
      // leave out ground that is flat: the campus plane is already there
      if (!h && !sample(a + STRIDE, b) && !sample(a, b + STRIDE) && !sample(a + STRIDE, b + STRIDE)) continue;
      const k = j * (Q + 1) + i;
      idx.push(k, k + Q + 1, k + 1, k + 1, k + Q + 1, k + Q + 2);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, material);
  addLift(mesh);
  mesh.name = `hills:${ti},${tj}`;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** Loads the baked heightmap and builds the hills. */
export async function loadOuterHills(sunDir) {
  const res = await fetch(hillsUrl);
  if (!res.ok) throw new Error(`outer hills: HTTP ${res.status}`);
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const start = performance.now();
  heights = unpackHeights(new Uint8Array(raw));
  setHills(hillHeightAt);
  const material = hillMaterial(surfaceTexture(sunDir));
  const g = new THREE.Group();
  g.name = 'outerHills';
  for (let j = 0; j < TILES; j++) for (let i = 0; i < TILES; i++) { const m = hillTile(i, j, material); if (m) g.add(m); }
  g.setSunDirection = (nextSunDir) => {
    const prev = material.userData.surfaceUniform.value;
    material.userData.surfaceUniform.value = surfaceTexture(nextSunDir);
    prev?.dispose();
  };
  g.userData.buildMs = performance.now() - start;
  return g;
}
