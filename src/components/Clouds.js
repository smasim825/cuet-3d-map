import * as THREE from 'three';
import { makeRng, periodicFbm } from './pbrTextures.js';

/*
 * Low clouds over the campus, 60-140 m up, for flying through.
 *
 * Each cloud is a heap of round puffs facing the camera, carved by tiling
 * Perlin-Worley noise. All puffs are one instanced draw call, sorted far to near.
 * How much sun reaches each puff through its neighbours is marched once at load.
 * Puffs thin out as the camera nears them, so nothing pops when flying through.
 */
const BASE = 60;
const TOP = 140;
// drift area in scene x / z: above the flat campus, short of the hills
const AREA = { x0: -270, x1: 450, z0: -730, z1: 60 };
const COUNT = 13;
const WIND = new THREE.Vector2(1.3, -0.5); // m/s
// seen from above this height the clouds clear, so the map views show the campus
const CLEAR_FROM = 190;
const CLEAR_AT = 290;

/** Tiling noise: red = billows (Perlin-Worley), green = fine wisps (Worley). */
function cloudNoise(size = 256) {
  const worley = (cells, seed) => {
    const r = makeRng(seed);
    const pts = Array.from({ length: cells * cells }, () => [r(), r()]);
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [u, v] = [(x / size) * cells, (y / size) * cells];
        const [cu, cv] = [Math.floor(u), Math.floor(v)];
        let best = 2;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const p = pts[((cv + j + cells) % cells) * cells + ((cu + i + cells) % cells)];
            const [dx, dy] = [cu + i + p[0] - u, cv + j + p[1] - v];
            best = Math.min(best, dx * dx + dy * dy);
          }
        }
        out[y * size + x] = 1 - Math.min(1, Math.sqrt(best));
      }
    }
    return out;
  };
  const perlin = periodicFbm(size, size, 4, 5, 7301);
  const [a, b, c] = [worley(5, 71), worley(11, 72), worley(23, 73)];
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const cells = a[i] * 0.6 + b[i] * 0.28 + c[i] * 0.12;
    // Perlin gives the connected shape, Worley the cauliflower lobes
    data[i * 4] = 255 * Math.min(1, Math.max(0, cells * 0.68 + perlin[i] * 0.52 - 0.08));
    data[i * 4 + 1] = 255 * (b[i] * 0.55 + c[i] * 0.45);
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** One cloud: flat-bottomed heap of puffs around its own origin. */
function heap(r, sun) {
  const length = 26 + r() * 24;
  const width = 15 + r() * 11;
  const height = 24 + r() * 22;
  const base = BASE + r() * Math.max(0, TOP - BASE - height - 10);
  const turn = r() * Math.PI;
  const puffs = [];
  const n = Math.round(17 + (length * width) / 90);
  for (let i = 0; i < n; i++) {
    // wide at the bottom, one or two towers near the middle
    const a = r() * Math.PI * 2;
    const out = Math.sqrt(r());
    const up = r() ** 1.5 * (1 - out * 0.75);
    const radius = (8 + r() * 6) * (1.15 - out * 0.35);
    const [lx, lz] = [Math.cos(a) * out * length, Math.sin(a) * out * width];
    puffs.push({
      x: lx * Math.cos(turn) - lz * Math.sin(turn),
      y: Math.min(TOP - radius, base + radius * 0.8 + up * height),
      z: lx * Math.sin(turn) + lz * Math.cos(turn),
      radius,
      seed: r(),
      opacity: 0.62 + r() * 0.24,
      level: Math.min(1, (up * height + radius * 0.5) / (height * 0.75)),
    });
  }
  // sunlight left after crossing the puffs between a point and the sun
  const sunAt = (x, y, z) => {
    let depth = 0;
    for (const q of puffs) {
      const [dx, dy, dz] = [q.x - x, q.y - y, q.z - z];
      const along = dx * sun.x + dy * sun.y + dz * sun.z;
      const near2 = dx * dx + dy * dy + dz * dz - along * along;
      const reach = (q.radius * 0.8) ** 2 - near2;
      if (reach <= 0) continue;
      const half = Math.sqrt(reach);
      depth += Math.max(0, along + half) - Math.max(0, along - half);
    }
    return Math.exp(-depth * 0.034);
  };
  for (const p of puffs) {
    const k = p.radius * 0.75;
    p.front = sunAt(p.x + sun.x * k, p.y + sun.y * k, p.z + sun.z * k);
    p.back = sunAt(p.x - sun.x * k, p.y - sun.y * k, p.z - sun.z * k);
  }
  return puffs;
}

const vertexShader = /* glsl */ `
  attribute vec4 aPuff;   // centre, radius
  attribute vec4 aLight;  // sun on the lit side, sun on the far side, height in cloud, opacity
  attribute float aSeed;
  varying vec2 vDisc;
  varying vec4 vLight;
  varying float vSeed;
  varying vec3 vRay;
  varying float vRadius;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vec4 mvPosition = viewMatrix * vec4(aPuff.xyz, 1.0);
    float depth = -mvPosition.z;
    // a puff melts away before its plane reaches the camera
    float fade = smoothstep(0.8, 0.8 + aPuff.w * 1.2, depth);
    vDisc = position.xy;
    vLight = vec4(aLight.xyz, max(0.0, aLight.w * fade - 0.025)); // very thin puffs cost as much as thick ones
    vSeed = aSeed;
    vRadius = aPuff.w;
    mvPosition.xy += position.xy * aPuff.w * 1.18;
    vRay = mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
    if (vLight.w <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // nothing to draw
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime, uClear;
  uniform vec3 uSunView, uUpView, uSunColor, uSkyColor, uShadeColor;
  varying vec2 vDisc;
  varying vec4 vLight;
  varying float vSeed;
  varying vec3 vRay;
  varying float vRadius;
  #include <common>
  #include <fog_pars_fragment>

  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  void main() {
    float r2 = dot(vDisc, vDisc);
    if (r2 >= 1.0) discard;
    float bulge = sqrt(1.0 - r2);

    // noise in metres, so every puff has lobes of the same size
    vec2 uv = vDisc * vRadius / 46.0 + vec2(vSeed * 7.3, vSeed * 3.1);
    vec4 big = texture2D(uNoise, uv + uTime * vec2(0.0016, 0.0009));
    vec4 fine = texture2D(uNoise, uv * 2.7 - uTime * vec2(0.0031, 0.0012));
    float carve = big.r * 0.78 + fine.g * 0.34;
    float density = smoothstep(0.02, 0.85, bulge * 1.15 - (1.0 - carve) * 0.95);
    float alpha = density * vLight.w * uClear;
    if (alpha < 0.004) discard;

    // one more look towards the sun: lobes shade the hollows behind them
    float ahead = texture2D(uNoise, uv + uSunView.xy * 0.045).r;
    float hollow = clamp(1.0 - (ahead - big.r) * 2.4, 0.45, 1.25);

    vec3 normal = normalize(vec3(vDisc + (big.rg - 0.5) * 0.5, bulge));
    float side = dot(normal, uSunView) * 0.5 + 0.5;
    float sun = mix(vLight.y, vLight.x, side) * (0.35 + 0.65 * side) * hollow;

    // thin edges between the camera and the sun light up
    float towards = max(dot(normalize(vRay), uSunView), 0.0);
    float rim = (pow(towards, 6.0) * 1.7 + 0.16) * (1.0 - density) * smoothstep(0.25, 0.95, r2 + (big.r - 0.5) * 0.7) * (0.12 + 0.88 * vLight.x);

    float up = dot(normal, uUpView) * 0.5 + 0.5;
    vec3 color = mix(uShadeColor, uSkyColor, clamp(up * 0.6 + vLight.z * 0.45, 0.0, 1.0));
    color += uSunColor * (sun * 0.9 + rim);

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
    // one step of noise hides the 8-bit bands that many thin layers would show
    gl_FragColor += (grain(gl_FragCoord.xy + vSeed * 61.0) - 0.5) / 255.0;
  }`;

/** Returns the cloud mesh; call `update(camera)` on it once per frame. */
export function createClouds(sunDir) {
  const r = makeRng(8841);
  const [w, d] = [AREA.x1 - AREA.x0, AREA.z1 - AREA.z0];
  const puffs = [];
  const clouds = Array.from({ length: COUNT }, (_, i) => {
    // spread evenly, with some disorder
    const cloud = { x: ((i * 0.618034 + 0.12 + r() * 0.08) % 1) * w, z: ((i + 0.2 + r() * 0.6) / COUNT) * d };
    for (const p of heap(r, sunDir)) puffs.push({ ...p, cloud });
    return cloud;
  });
  const n = puffs.length;

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = n;
  const attribute = (name, size) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const [aPuff, aLight, aSeed] = [attribute('aPuff', 4), attribute('aLight', 4), attribute('aSeed', 1)];

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uNoise: { value: cloudNoise() },
    uTime: { value: 0 },
    uClear: { value: 1 },
    uSunView: { value: new THREE.Vector3() },
    uUpView: { value: new THREE.Vector3() },
    uSunColor: { value: new THREE.Color(0xffcf94).multiplyScalar(1.05) },
    uSkyColor: { value: new THREE.Color(0x8c97b4) },
    uShadeColor: { value: new THREE.Color(0x4d5470) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'clouds',
    vertexShader,
    fragmentShader,
    uniforms,
    fog: true,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'clouds';
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  // The ambient-occlusion pass skips points; clouds must not leave their quads in it.
  mesh.isPoints = true;

  const depth = new Float32Array(n);
  const order = Uint16Array.from({ length: n }, (_, i) => i);
  const forward = new THREE.Vector3();
  const lastSortPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const lastSortFwd = new THREE.Vector3();
  let lastSortTime = -Infinity;
  const currentSunDir = sunDir.clone().normalize();
  let qualityEnabled = true;
  const wrap = (v, size) => ((v % size) + size) % size;

  mesh.setQualityEnabled = (enabled) => {
    qualityEnabled = Boolean(enabled);
    if (!qualityEnabled) mesh.visible = false;
  };

  mesh.applyLighting = (preset, nextSunDir) => {
    currentSunDir.copy(nextSunDir).normalize();
    uniforms.uSunColor.value.setHex(preset.clouds.sunColor).multiplyScalar(preset.clouds.sunScale);
    uniforms.uSkyColor.value.setHex(preset.clouds.skyColor);
    uniforms.uShadeColor.value.setHex(preset.clouds.shadeColor);
    lastSortTime = -Infinity;
  };

  mesh.update = (camera) => {
    if (!qualityEnabled) {
      mesh.visible = false;
      return;
    }
    uniforms.uClear.value = 1 - THREE.MathUtils.smoothstep(camera.position.y, CLEAR_FROM, CLEAR_AT);
    mesh.visible = uniforms.uClear.value > 0;
    if (!mesh.visible) return;
    const t = performance.now() / 1000;
    uniforms.uTime.value = t;
    camera.updateMatrixWorld();
    uniforms.uSunView.value.copy(currentSunDir).transformDirection(camera.matrixWorldInverse);
    uniforms.uUpView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);

    camera.getWorldDirection(forward);
    // Re-sort & upload puff buffers only when camera translates/rotates noticeably or every 0.25 s
    const needSort =
      t - lastSortTime > 0.25 ||
      camera.position.distanceToSquared(lastSortPos) > 6.25 ||
      forward.dot(lastSortFwd) < 0.9985;
    if (!needSort) return;

    lastSortTime = t;
    lastSortPos.copy(camera.position);
    lastSortFwd.copy(forward);

    for (const c of clouds) {
      const [x, z] = [wrap(c.x + WIND.x * t, w), wrap(c.z + WIND.y * t, d)];
      c.px = AREA.x0 + x;
      c.pz = AREA.z0 + z;
      // clouds form and dissolve at the ends of their path
      const edge = Math.min(x, w - x, z, d - z);
      c.fade = THREE.MathUtils.smoothstep(edge, 0, 70);
    }
    for (let i = 0; i < n; i++) {
      const p = puffs[i];
      depth[i] = (p.cloud.px + p.x) * forward.x + p.y * forward.y + (p.cloud.pz + p.z) * forward.z;
    }
    order.sort((a, b) => depth[b] - depth[a]);
    for (let k = 0; k < n; k++) {
      const p = puffs[order[k]];
      aPuff.array.set([p.cloud.px + p.x, p.y, p.cloud.pz + p.z, p.radius], k * 4);
      aLight.array.set([p.front, p.back, p.level, p.opacity * p.cloud.fade], k * 4);
      aSeed.array[k] = p.seed;
    }
    aPuff.needsUpdate = aLight.needsUpdate = aSeed.needsUpdate = true;
  };
  return mesh;
}
