import * as THREE from 'three';
import { footprint, sidePoints, toScene } from '../../data/geo.js';
import { box, slab } from '../gateGeometry.js';
import {
  pbrBrickwork,
  pbrCorrugated,
  pbrFoliage,
  pbrMetalRoughness,
  pbrOrganicSurface,
  pbrPaintedWall,
  pbrPebbleTiles,
  pbrPlasterMaps,
  pbrWaterNormal,
  pbrWoodBark,
} from '../pbrTextures.js';

// ---------------------------------------------------------------- random

export function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// ---------------------------------------------------------------- materials

export const foliageSunDir = new THREE.Vector3(-36, 13.5, 28).normalize();
/** Keep foliage golden-hour subsurface scattering synced with the sun direction. */
export function setFoliageSunDirection(dir) {
  foliageSunDir.copy(dir).normalize();
}

/** Shared wind clock for all foliage; advance it once per frame with updateFoliage(). */
const foliageWind = { uTime: { value: 0 }, uWind: { value: 1 } };
export function updateFoliage(time, strength = foliageWind.uWind.value) {
  foliageWind.uTime.value = time;
  foliageWind.uWind.value = strength;
}

const glslNum = (v) => Number(v).toFixed(4);
const MACRO_NOISE = /* glsl */ `
  float macroHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float macroNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(macroHash(i), macroHash(i + vec2(1.0, 0.0)), u.x), mix(macroHash(i + vec2(0.0, 1.0)), macroHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
`;

/**
 * Large-scale colour and roughness variation in world space, so tiled textures
 * stop repeating visibly from the air. Only the material's shading changes.
 */
export function addMacroVariation(mat, key, { scale = 0.02, strength = 0.1, tint = [1, 1, 1], tintStrength = 0, rough = 0.08 } = {}) {
  mat.customProgramCacheKey = () => `macro-${key}`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vMacroP;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      /* glsl */ `#include <project_vertex>
      vec4 macroWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        macroWorld = instanceMatrix * macroWorld;
      #endif
      vMacroP = (modelMatrix * macroWorld).xyz;`
    );
    shader.fragmentShader = 'varying vec3 vMacroP;\n' + MACRO_NOISE + shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        vec2 macroUv = vMacroP.xz + vMacroP.yy * vec2(0.61, -0.53);
        float macroN = macroNoise(macroUv * ${glslNum(scale)}) * 0.65 + macroNoise(macroUv * ${glslNum(scale * 3.7)} + 17.0) * 0.35;
        diffuseColor.rgb *= 1.0 + (macroN - 0.5) * ${glslNum(strength * 2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(${tint.map(glslNum).join(', ')}), smoothstep(0.55, 0.85, macroN) * ${glslNum(tintStrength)});`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (1.0 + (macroN - 0.5) * ${glslNum(rough * 2)}), 0.04, 1.0);`
      );
  };
  mat.needsUpdate = true;
  return mat;
}

let cachedFoliageMaps;
function foliageMaps() {
  return (cachedFoliageMaps ??= pbrFoliage({ w: 256, seed: 31 }));
}

/** Shared PBR foliage material with smoother leaf relief and subtle golden-hour translucency. */
export function createFoliageMaterial(extra = {}) {
  const { map, normalMap, roughnessMap } = foliageMaps();
  const mat = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap,
    roughness: 1.0,
    ...extra,
  });
  mat.customProgramCacheKey = () => 'foliage-sss-wind-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: foliageSunDir };
    shader.uniforms.uTime = foliageWind.uTime;
    shader.uniforms.uWind = foliageWind.uWind;
    // gentle sway: the top of each crown moves most, every tree on its own phase
    shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 swayRoot = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float swayPhase = swayRoot.x * 0.37 + swayRoot.z * 0.23;
        float swayW = clamp(transformed.y * 0.5 + 0.5, 0.0, 1.0);
        float gust = 0.6 + 0.6 * (sin(uTime * 0.45 + swayPhase * 0.2) * 0.5 + 0.5);
        transformed.x += (sin(uTime * 1.6 + swayPhase) * 0.035 + sin(uTime * 3.7 + swayPhase * 1.7) * 0.012) * swayW * uWind * gust;
        transformed.z += cos(uTime * 1.3 + swayPhase * 1.3) * 0.028 * swayW * uWind * gust;
      #endif`
    );
    shader.fragmentShader =
      'uniform vec3 uSunDir;\n' +
      shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        /* glsl */ `
        #include <lights_fragment_end>
        vec3 sunViewDir = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        float backLight = pow(clamp(dot(geometryViewDir, -sunViewDir), 0.0, 1.0), 3.0);
        float wrapSun = clamp(dot(geometryNormal, sunViewDir) * 0.5 + 0.5, 0.0, 1.0);
        float sss = (backLight * 0.55 + wrapSun * 0.22) * 0.34;
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.86, 0.48) * sss;
        `
      );
  };
  return mat;
}

let shared;
export function campusMaterials() {
  if (shared) return shared;
  const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const pbr = (maps, ns = 0.5, extra = {}) => new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(ns, ns),
    roughnessMap: maps.roughnessMap,
    roughness: 1.0,
    ...extra,
  });
  const plaster = pbrPlasterMaps({ w: 256, metres: 4, seed: 41, minR: 0.76, maxR: 0.94, normalStrength: 1.1 });
  const waterNormal = pbrWaterNormal({ w: 256, metres: 6, seed: 61 });
  const steelRough = pbrMetalRoughness({ w: 256, metres: 2, minR: 0.16, maxR: 0.34, seed: 67 });
  const darkMetalRough = pbrMetalRoughness({ w: 256, metres: 2, minR: 0.38, maxR: 0.6, seed: 71 });

  const paintedWall = (base, ns = 0.32, seed = 41, mottle = 0.06) =>
    pbr(pbrPaintedWall({ base, w: 256, metres: 5, seed, minR: 0.74, maxR: 0.94, normalStrength: 1.0, mottle }), ns);
  const roofMat = (base, ns = 0.44, seed = 43) =>
    pbr(pbrPaintedWall({ base, w: 256, metres: 6, seed, minR: 0.8, maxR: 0.96, normalStrength: 1.45, mottle: 0.09 }), ns);
  const renderMat = (color, ns = 0.3, extra = {}) => new THREE.MeshStandardMaterial({
    color,
    normalMap: plaster.normalMap,
    normalScale: new THREE.Vector2(ns, ns),
    roughnessMap: plaster.roughnessMap,
    roughness: 1.0,
    ...extra,
  });
  const glassMat = (color, roughness = 0.08, metalness = 0.45) => new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.5,
    reflectivity: 0.95,
    specularIntensity: 1.0,
    envMapIntensity: 1.7,
  });
  const waterMat = (color, roughness = 0.12, metalness = 0.18) => new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.38,
  });

  shared = {
    asphalt: pbr(pbrOrganicSurface({ base: [78, 80, 85], alt: [62, 64, 69], accent: [98, 100, 105], w: 512, metres: 9, freq: 6, microStrength: 0.3, normalStrength: 1.95, minR: 0.66, maxR: 0.94, asphaltWear: true, seed: 101 }), 0.68),
    concrete: pbr(pbrOrganicSurface({ base: [176, 166, 148], alt: [150, 142, 126], accent: [196, 186, 168], w: 512, metres: 7, freq: 5, microStrength: 0.18, normalStrength: 1.4, minR: 0.74, maxR: 0.94, seed: 102 }), 0.46),
    brickRoad: pbr(pbrBrickwork({ base: [158, 100, 82], spread: 20, mortar: '#7d5a4d', cols: 4, rows: 8, wMetres: 1.0, hMetres: 1.0, seed: 11 }), 0.85),
    pavers: pbr(pbrBrickwork({ base: [186, 138, 126], spread: 16, mortar: '#a07f75', cols: 4, rows: 8, wMetres: 0.9, hMetres: 0.9, seed: 13 }), 0.85),
    plaza: pbr(pbrBrickwork({ base: [172, 116, 100], spread: 16, mortar: '#8e6a5f', cols: 4, rows: 8, wMetres: 1.0, hMetres: 1.0, seed: 17 }), 0.85),
    earth: pbr(pbrOrganicSurface({ base: [157, 138, 112], alt: [128, 110, 86], accent: [178, 158, 128], w: 512, metres: 6, freq: 5, microStrength: 0.28, normalStrength: 1.9, minR: 0.86, maxR: 1.0, seed: 103 }), 0.6),
    grass: pbr(pbrOrganicSurface({ base: [86, 114, 58], alt: [64, 90, 44], accent: [112, 134, 68], w: 512, metres: 14, freq: 5, microStrength: 0.2, normalStrength: 1.55, minR: 0.82, maxR: 0.98, bladeStrokes: 4200, seed: 105 }), 0.42),
    redBrick: pbr(pbrBrickwork({ base: [146, 82, 70], spread: 18, mortar: '#96736a', cols: 4, rows: 8, wMetres: 0.96, hMetres: 0.6, seed: 19 }), 0.85),
    paleRender: paintedWall(0xd9d7cf, 0.3, 41, 0.055),
    white: paintedWall(0xeeeeea, 0.26, 42, 0.04),
    greyRender: paintedWall(0xb9bab6, 0.34, 44, 0.065),
    context: paintedWall(0xcfcac0, 0.34, 45, 0.065),
    contextRoof: roofMat(0xa9a69d, 0.44, 46),
    roof: roofMat(0x97938a, 0.44, 43),
    redTile: pbr(pbrCorrugated({ light: '#a4533f', dark: '#7f3b2c', wMetres: 0.5, hMetres: 0.5, minR: 0.66, maxR: 0.88, seed: 47 }), 0.78),
    tin: pbr(pbrCorrugated({ light: '#c3c6c6', dark: '#8f9494', wMetres: 0.5, hMetres: 0.5, minR: 0.3, maxR: 0.56, seed: 49 }), 0.78, { metalness: 0.58, envMapIntensity: 1.25 }),
    blueTin: pbr(pbrCorrugated({ light: '#4c95cf', dark: '#2f6fa6', wMetres: 0.5, hMetres: 0.5, minR: 0.32, maxR: 0.6, seed: 51 }), 0.78, { metalness: 0.48, envMapIntensity: 1.25 }),
    postBlue: paintedWall(0x9fb0c4, 0.28, 48, 0.05),
    glass: glassMat(0x5d9fd2, 0.09, 0.45),
    darkGlass: glassMat(0x26323b, 0.1, 0.5),
    recess: paintedWall(0xb7a58e, 0.36, 52, 0.06),
    steel: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.9, roughnessMap: steelRough, roughness: 1.0, envMapIntensity: 1.35 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x24272b, metalness: 0.45, roughnessMap: darkMetalRough, roughness: 1.0, envMapIntensity: 1.35 }),
    teal: std(0x25a5a8, 0.55),
    pink: paintedWall(0xd79aa3, 0.28, 54, 0.05),
    redPaint: std(0xb13427, 0.68),
    barrier: std(0xd9261c, 0.4),
    orangeBin: std(0xe8461c, 0.45),
    blueBin: std(0x1666c4, 0.42),
    shutter: std(0x5b3d2c, 0.58),
    timber: pbr(pbrWoodBark({ base: [96, 76, 58], dark: [44, 34, 26], wMetres: 1.2, hMetres: 2.0, seed: 53 }), 0.88),
    tile: pbr(pbrPebbleTiles({ w: 256, metres: 0.6, seed: 23 }), 0.65),
    water: waterMat(0x4a5a1e, 0.14, 0.16),
    lake: waterMat(0x5b6a5c, 0.1, 0.24),
    ditch: std(0x3c4429, 0.95),
    lawn: pbr(pbrOrganicSurface({ base: [96, 130, 56], alt: [74, 106, 44], accent: [122, 148, 68], w: 512, metres: 10, freq: 6, microStrength: 0.2, normalStrength: 1.55, minR: 0.78, maxR: 0.95, bladeStrokes: 4200, seed: 109 }), 0.42),
    court: pbr(pbrOrganicSurface({ base: [168, 98, 86], alt: [152, 88, 78], accent: [182, 110, 98], w: 512, metres: 9, freq: 5, microStrength: 0.12, normalStrength: 1.0, minR: 0.54, maxR: 0.74, seed: 113 }), 0.25),
    plinth: renderMat(0x7b8b98, 0.34),
    coping: renderMat(0xb0573f, 0.34),
    edgeBlock: renderMat(0xd9a184, 0.32),
    curtain: glassMat(0x5f7a74, 0.08, 0.55),
    mullion: std(0x3b4744, 0.44, { metalness: 0.45 }),
    tealGlass: glassMat(0x4f9c97, 0.1, 0.42),
    moss: pbr(pbrOrganicSurface({ base: [88, 128, 48], alt: [62, 98, 34], accent: [114, 150, 58], w: 256, metres: 4, freq: 6, microStrength: 0.3, normalStrength: 1.8, minR: 0.86, maxR: 1.0, seed: 127 }), 0.55),
    orangeWall: paintedWall(0xe08a2c, 0.32, 56, 0.055),
    redWall: paintedWall(0xc2482c, 0.32, 58, 0.055),
    terracotta: pbr(pbrOrganicSurface({ base: [205, 104, 52], alt: [178, 86, 42], accent: [222, 120, 66], w: 256, metres: 2.5, freq: 6, microStrength: 0.22, normalStrength: 1.6, minR: 0.74, maxR: 0.94, seed: 131 }), 0.55),
    stone: pbr(pbrOrganicSurface({ base: [128, 128, 122], alt: [102, 102, 96], accent: [152, 152, 146], w: 512, metres: 2.5, freq: 7, microStrength: 0.28, normalStrength: 2.0, minR: 0.7, maxR: 0.92, seed: 137 }), 0.65),
    figure: renderMat(0xd9d3c4, 0.26),
    hedge: createFoliageMaterial({ color: 0x5c8f3e }),
    frond: std(0x4c8c34, 0.68, { side: THREE.DoubleSide }),
    lampGlass: std(0xf4efdc, 0.25, { emissive: 0xfff0c8, emissiveIntensity: 1.55 }),
    yellowBin: std(0xf2bd14, 0.45),
    // north and east campus
    cream: paintedWall(0xe6dcbc, 0.3, 60, 0.07),
    paleBlue: paintedWall(0xd3dde2, 0.28, 62, 0.05),
    frameGrey: paintedWall(0xa9b2bb, 0.3, 64, 0.06),
    plinthDark: paintedWall(0x4a5159, 0.34, 66, 0.07),
    rawConcrete: paintedWall(0x9c978c, 0.5, 68, 0.1),
    roseBrick: pbr(pbrBrickwork({ base: [196, 128, 106], spread: 22, mortar: '#b59385', cols: 4, rows: 8, wMetres: 0.96, hMetres: 0.6, seed: 29 }), 0.85),
    hallBrick: pbr(pbrBrickwork({ base: [184, 84, 62], spread: 12, mortar: '#a8664f', cols: 4, rows: 8, wMetres: 0.96, hMetres: 0.6, seed: 37 }), 0.6),
    paintedBrick: pbr(pbrBrickwork({ base: [150, 40, 46], spread: 10, mortar: '#d8c4c0', cols: 4, rows: 8, wMetres: 1.2, hMetres: 0.75, seed: 39 }), 0.6),
    rebar: std(0x6b3f2c, 0.9),
    gravel: pbr(pbrOrganicSurface({ base: [150, 145, 136], alt: [112, 108, 100], accent: [184, 179, 168], w: 256, metres: 1.4, freq: 12, microStrength: 0.4, normalStrength: 2.4, minR: 0.84, maxR: 1.0, seed: 139 }), 0.9),
    brickChips: pbr(pbrOrganicSurface({ base: [166, 74, 48], alt: [132, 56, 38], accent: [192, 98, 66], w: 256, metres: 1.6, freq: 11, microStrength: 0.4, normalStrength: 2.2, minR: 0.88, maxR: 1.0, seed: 141 }), 0.85),
    bamboo: pbr(pbrWoodBark({ base: [178, 156, 116], dark: [120, 100, 70], wMetres: 0.6, hMetres: 2.0, seed: 57 }), 0.6),
    greenBin: std(0x0f9a86, 0.45),
    darkRoof: roofMat(0x5b6472, 0.44, 70),
  };

  // world-space variation: dry patches in the grass, worn tarmac, weathered walls and roofs
  const vary = (keys, options) => keys.forEach((k) => addMacroVariation(shared[k], k, options));
  vary(['grass'], { scale: 0.018, strength: 0.13, tint: [1.08, 1.0, 0.78], tintStrength: 0.35, rough: 0.06 });
  vary(['lawn', 'moss'], { scale: 0.022, strength: 0.1, tint: [1.06, 1.0, 0.8], tintStrength: 0.25, rough: 0.06 });
  vary(['asphalt'], { scale: 0.03, strength: 0.06, tint: [0.92, 0.92, 0.95], tintStrength: 0.2, rough: 0.12 });
  vary(['earth', 'concrete', 'gravel'], { scale: 0.035, strength: 0.07, rough: 0.08 });
  vary(['brickRoad', 'pavers', 'plaza'], { scale: 0.05, strength: 0.05, rough: 0.06 });
  vary(['paleRender', 'white', 'greyRender', 'context', 'cream', 'paleBlue', 'rawConcrete', 'redBrick', 'roseBrick', 'hallBrick', 'orangeWall', 'redWall'], { scale: 0.08, strength: 0.035, rough: 0.05 });
  vary(['roof', 'contextRoof', 'darkRoof', 'redTile', 'tin', 'blueTin'], { scale: 0.06, strength: 0.06, rough: 0.1 });
  // panes are never perfectly flat: each catches the sky a little differently
  vary(['glass', 'darkGlass', 'curtain', 'tealGlass'], { scale: 0.35, strength: 0.07, rough: 0.35 });
  return shared;
}

// ---------------------------------------------------------------- plan helpers

/** Plan points -> the (x, z) vectors that slab() extrudes. */
export const plan = (pts) => pts.map((p) => {
  const { x, z } = toScene(p);
  return new THREE.Vector2(x, z);
});

const area = (p) => p.reduce((s, [a, b], i) => {
  const [c, d] = p[(i + 1) % p.length];
  return s + a * d - c * b;
}, 0) / 2;

/** Move an anticlockwise outline outwards by d metres. */
export function grow(poly, d) {
  const k = poly.length;
  return poly.map((p, i) => {
    const [a, b] = [poly[(i + k - 1) % k], poly[(i + 1) % k]];
    const unit = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l]; };
    const [m, n] = [unit(a, p), unit(p, b)];
    const s = d / Math.max(0.4, 1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * s, p[1] + (m[1] + n[1]) * s];
  });
}

/** Sides of a building, anticlockwise, each { face, pts }. */
export function sidesOf(b) {
  if (b.sides) return b.sides.map((s) => ({ face: s.face, pts: sidePoints(s) }));
  const o = area(b.outline) < 0 ? [...b.outline].reverse() : b.outline;
  return o.map((p, i) => ({ face: 'plain', pts: [p, o[(i + 1) % o.length]] }));
}
export const outlineOf = (b) => {
  const o = footprint(b);
  return area(o) < 0 ? [...o].reverse() : o;
};

/**
 * Walks a polyline. `at(s)` gives a matrix whose origin is s metres along it,
 * +x forward, +y up and +z to the right (outwards on an anticlockwise outline).
 */
export function walk(pts) {
  const legs = [];
  let length = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    legs.push({ a, dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], from: length, length: l });
    length += l;
  }
  const at = (s) => {
    const leg = legs.find((q) => s <= q.from + q.length + 1e-6) ?? legs[legs.length - 1];
    const t = s - leg.from;
    const { x, z } = toScene([leg.a[0] + leg.dir[0] * t, leg.a[1] + leg.dir[1] * t]);
    return new THREE.Matrix4().makeRotationY(Math.atan2(leg.dir[1], leg.dir[0])).setPosition(x, 0, z);
  };
  return { length, legs, at };
}

/** A long box following a polyline: walls, kerbs, coping. */
export function run(pts, y0, y1, z0, z1) {
  const w = walk(pts);
  const lap = Math.min(0.05, Math.abs(z1 - z0) / 2);
  return w.legs.map((l) => box(-lap, l.length + lap, y0, y1, z0, z1).applyMatrix4(w.at(l.from + 1e-5)));
}

/** Flat strip along [e, n, width] points. */
export function ribbon(path, y) {
  const pos = [];
  const edge = path.map((p, i) => {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [u, v] = [((b[1] - a[1]) / l) * p[2] / 2, (-(b[0] - a[0]) / l) * p[2] / 2];
    return [[p[0] - u, y, -(p[1] - v)], [p[0] + u, y, -(p[1] + v)]];
  });
  for (let i = 0; i < edge.length - 1; i++) {
    const [[l0, r0], [l1, r1]] = [edge[i], edge[i + 1]];
    pos.push(...l0, ...r0, ...r1, ...l0, ...r1, ...l1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Ring-shaped slab between two plan outlines. */
export function ringSlab(outer, inner, y0, y1) {
  const v = (pts) => plan(pts).map((p) => new THREE.Vector2(p.x, -p.y));
  const shape = new THREE.Shape(v(outer));
  shape.holes.push(new THREE.Path(v(inner)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

export const flat = (pts, y, thickness = 0.01) => slab(plan(pts), y - thickness, y);

/** Place a component group at a plan position, turned anticlockwise by `deg`. */
export function place(group, at, deg = 0, y = 0) {
  const { x, z } = toScene(at);
  group.position.set(x, y, z);
  group.rotation.y = (deg * Math.PI) / 180;
  return group;
}

/** Many copies of one geometry. `matrices` is a list of Matrix4. */
export function instances(name, geometry, material, matrices, shadows = true) {
  const m = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((q, i) => m.setMatrixAt(i, q));
  m.name = name;
  m.castShadow = m.receiveShadow = shadows;
  return m;
}

export const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// ---------------------------------------------------------------- signs

/** Painted sign facing +z. `lines` are { text, size (0-1 of height), y (0-1), color, x, align }. */
export function sign(width, height, background, lines) {
  const c = document.createElement('canvas');
  const px = Math.min(256, 2048 / width);
  c.width = Math.round(width * px);
  c.height = Math.round(height * px);
  const g = c.getContext('2d');
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.textBaseline = 'middle';
  for (const l of lines) {
    g.fillStyle = l.color ?? '#fff';
    g.textAlign = l.align ?? 'center';
    g.font = `${l.weight ?? 600} ${l.size * c.height}px "Noto Sans Bengali", "Bangla Sangam MN", "Nirmala UI", Vrinda, Helvetica, Arial, sans-serif`;
    g.fillText(l.text, (l.x ?? 0.5) * c.width, l.y * c.height, c.width * 0.94);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: !background }),
  );
  m.name = 'sign';
  return m;
}
