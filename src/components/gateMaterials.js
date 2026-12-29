import * as THREE from 'three';
import {
  canvasTex,
  heightToNormalMap,
  makeRng,
  pbrBrickwork,
  pbrOrganicSurface,
  valuesToRoughnessMap,
} from './pbrTextures.js';

// Every texture is drawn on a canvas at runtime. UVs are in metres, so each
// texture's `repeat` is 1 / (tile size in metres).

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function brickMat(opts) {
  const { cols = 4, rows = 12, bw = 0.24, bh = 0.08, soldier = false, base, spread, mortar, seed = 7 } = opts;
  const maps = pbrBrickwork({
    base,
    spread: spread * 0.55,
    mortar,
    cols,
    rows,
    wMetres: cols * bw,
    hMetres: rows * bh,
    w: 512,
    h: 512,
    soldier,
    seed,
  });
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: maps.roughnessMap,
    roughness: 1.0,
  });
}

// Low planter walls: a soldier course on top of two running courses, 0.24 m high.
function planterBrick() {
  const W = 768;
  const H = 256;
  const [c, g] = canvas(W, H);
  const [hc, hg] = canvas(W, H);
  const r = makeRng(11);
  g.fillStyle = '#d3b3a5';
  g.fillRect(0, 0, W, H);
  hg.fillStyle = '#2e2e2e';
  hg.fillRect(0, 0, W, H);

  const height = new Float32Array(W * H);
  const rough = new Float32Array(W * H);
  height.fill(0.18);
  rough.fill(0.95);

  const put = (x, y, w, h) => {
    const k = (r() - 0.5) * 34;
    const brickRough = 0.72 + r() * 0.14;
    g.fillStyle = `rgb(${[178, 104, 90].map((v) => Math.round(v + k))})`;
    g.fillRect(x + 3, y + 3, w - 6, h - 6);
    hg.fillStyle = '#dcdcdc';
    hg.fillRect(x + 3, y + 3, w - 6, h - 6);

    const sx = Math.max(0, Math.floor(x + 3));
    const ex = Math.min(W, Math.ceil(x + w - 3));
    const sy = Math.max(0, Math.floor(y + 3));
    const ey = Math.min(H, Math.ceil(y + h - 3));
    for (let py = sy; py < ey; py++) {
      for (let px = sx; px < ex; px++) {
        height[py * W + px] = 0.86;
        rough[py * W + px] = brickRough;
      }
    }
  };
  for (let i = 0; i < 9; i++) put((i * W) / 9, 0, W / 9, 128);
  for (let i = 0; i < 3; i++) put(i * 256, 128, 256, 64);
  for (let i = -1; i < 3; i++) put(i * 256 + 128, 192, 256, 64);

  const map = canvasTex(c, 0.72, 0.24, true);
  const normalMap = heightToNormalMap(height, W, H, 2.4, 0.72, 0.24);
  const roughnessMap = valuesToRoughnessMap(rough, W, H, 0, 1, 0.72, 0.24);
  map.offset.y = 0.5; // courses line up with the 0.36 - 0.60 m band
  normalMap.offset.y = 0.5;
  roughnessMap.offset.y = 0.5;
  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap,
    roughness: 1.0,
  });
}

function organicMat({ base, spread, metres, seed = 3, minR = 0.78, maxR = 0.95, normalScale = 0.45, normalStrength = 1.5, bladeStrokes = 0 }) {
  const delta = spread * 0.45;
  const maps = pbrOrganicSurface({
    base,
    alt: base.map((v) => Math.max(0, v - delta)),
    accent: base.map((v) => Math.min(255, v + delta)),
    w: 256,
    metres,
    freq: 6,
    microStrength: 0.22,
    normalStrength,
    minR,
    maxR,
    bladeStrokes,
    seed,
  });
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: maps.roughnessMap,
    roughness: 1.0,
  });
}

const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

export function createGateMaterials(blockout = false) {
  if (blockout) {
    const m = {
      concrete: flat(0xe9e9ec), brick: flat(0xc4683f), planterBrick: flat(0xa85a4c),
      wallBrick: flat(0xbb6340), wallSoldier: flat(0xb55d3b), plinth: flat(0xc9c8c0), soil: flat(0x55713a),
    };
    return { ...m, ...metalsAndGlass() };
  }
  return {
    concrete: organicMat({ base: [234, 234, 238], spread: 16, metres: 1.5, minR: 0.72, maxR: 0.9, normalScale: 0.38, normalStrength: 1.35, seed: 3 }),
    brick: brickMat({ base: [206, 122, 88], spread: 24, mortar: '#efc3a4' }),
    planterBrick: planterBrick(),
    wallBrick: brickMat({ base: [198, 116, 84], spread: 26, mortar: '#dca383', seed: 19 }),
    wallSoldier: brickMat({ base: [190, 108, 78], spread: 26, mortar: '#d79c7c', cols: 12, rows: 1, bw: 0.08, bh: 0.16, soldier: true, seed: 23 }),
    plinth: organicMat({ base: [200, 198, 188], spread: 50, metres: 1.2, minR: 0.76, maxR: 0.94, normalScale: 0.58, normalStrength: 1.9, seed: 5 }),
    soil: organicMat({ base: [84, 122, 50], spread: 90, metres: 1.0, minR: 0.86, maxR: 1.0, normalScale: 0.5, normalStrength: 1.7, bladeStrokes: 1200, seed: 9 }),
    ...metalsAndGlass(),
  };
}

function metalsAndGlass() {
  return {
    whiteMetal: flat(0xeeeef2, { roughness: 0.42, metalness: 0.1 }),
    blackMetal: flat(0x17191c, { roughness: 0.5, metalness: 0.3 }),
    rod: flat(0x4d5559, { roughness: 0.5, metalness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9fb8b4, roughness: 0.06, metalness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.05,
      ior: 1.5, reflectivity: 0.9, envMapIntensity: 1.45, transparent: true, opacity: 0.38,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    canopyGlass: new THREE.MeshPhysicalMaterial({
      color: 0xb9d3d2, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.08,
      ior: 1.5, reflectivity: 0.9, envMapIntensity: 1.45, transparent: true, opacity: 0.45,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    gold: flat(0xffd23f, { metalness: 0.8, roughness: 0.18, envMapIntensity: 1.5 }),
    lampGlass: flat(0xf4efdc, { roughness: 0.25, emissive: 0xfff0c8, emissiveIntensity: 1.55 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, side: THREE.DoubleSide }),
    leafCore: flat(0x1f4416, { roughness: 1 }),
  };
}
