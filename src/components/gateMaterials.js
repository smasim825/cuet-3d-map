import * as THREE from 'three';

// Every texture is drawn on a canvas at runtime. UVs are in metres, so each
// texture's `repeat` is 1 / (tile size in metres).

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function tiled(c, wM, hM, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / wM, 1 / hM);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function brick({ base, spread, mortar, cols = 4, rows = 12, bw = 0.24, bh = 0.08, seed = 7, soldier = false }) {
  const px = 128 / 0.24;
  const W = Math.round(cols * bw * px);
  const H = Math.round(rows * bh * px);
  const [c, g] = canvas(W, H);
  const [b, h] = canvas(W, H);
  const r = rng(seed);
  g.fillStyle = mortar;
  g.fillRect(0, 0, W, H);
  h.fillStyle = '#555';
  h.fillRect(0, 0, W, H);
  const w = W / cols;
  const t = H / rows;
  const m = 0.011 * px;
  for (let y = 0; y < rows; y++) {
    const shift = soldier || y % 2 === 0 ? 0 : -w / 2;
    for (let x = 0; x <= cols; x++) {
      const k = (r() - 0.5) * spread;
      const col = base.map((v) => Math.max(0, Math.min(255, v + k + (r() - 0.5) * 8)));
      // the brick that wraps over the tile edge must match on both sides
      if (shift && x === cols) {
        g.drawImage(c, 0, y * t, w / 2, t, W - w / 2, y * t, w / 2, t);
        h.fillStyle = '#ddd';
        h.fillRect(x * w + shift + m / 2, y * t + m / 2, w - m, t - m);
        continue;
      }
      g.fillStyle = `rgb(${col.map(Math.round)})`;
      g.fillRect(x * w + shift + m / 2, y * t + m / 2, w - m, t - m);
      h.fillStyle = '#ddd';
      h.fillRect(x * w + shift + m / 2, y * t + m / 2, w - m, t - m);
    }
  }
  return new THREE.MeshStandardMaterial({
    map: tiled(c, cols * bw, rows * bh),
    bumpMap: tiled(b, cols * bw, rows * bh, false),
    bumpScale: 1.2,
    roughness: 0.88,
  });
}

// Low planter walls: a soldier course on top of two running courses, 0.24 m high.
function planterBrick() {
  const [c, g] = canvas(768, 256);
  const r = rng(11);
  g.fillStyle = '#d3b3a5';
  g.fillRect(0, 0, 768, 256);
  const put = (x, y, w, h) => {
    const k = (r() - 0.5) * 34;
    g.fillStyle = `rgb(${[178, 104, 90].map((v) => Math.round(v + k))})`;
    g.fillRect(x + 3, y + 3, w - 6, h - 6);
  };
  for (let i = 0; i < 9; i++) put((i * 768) / 9, 0, 768 / 9, 128);
  for (let i = 0; i < 3; i++) put(i * 256, 128, 256, 64);
  for (let i = -1; i < 3; i++) put(i * 256 + 128, 192, 256, 64);
  const map = tiled(c, 0.72, 0.24);
  map.offset.y = 0.5; // courses line up with the 0.36 - 0.60 m band
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
}

function speckle({ base, spread, size, metres, seed = 3, count = 5000, roughness = 0.9 }) {
  const [c, g] = canvas(size, size);
  const r = rng(seed);
  g.fillStyle = `rgb(${base})`;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < count; i++) {
    const k = (r() - 0.5) * spread;
    g.fillStyle = `rgba(${base.map((v) => Math.round(v + k))},0.5)`;
    const s = 1 + r() * 3;
    g.fillRect(r() * size, r() * size, s, s);
  }
  return new THREE.MeshStandardMaterial({ map: tiled(c, metres, metres), roughness });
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
    concrete: speckle({ base: [234, 234, 238], spread: 16, size: 256, metres: 1.5, roughness: 0.72 }),
    brick: brick({ base: [206, 122, 88], spread: 24, mortar: '#efc3a4' }),
    planterBrick: planterBrick(),
    wallBrick: brick({ base: [198, 116, 84], spread: 26, mortar: '#dca383', seed: 19 }),
    wallSoldier: brick({ base: [190, 108, 78], spread: 26, mortar: '#d79c7c', cols: 12, rows: 1, bw: 0.08, bh: 0.16, soldier: true, seed: 23 }),
    plinth: speckle({ base: [200, 198, 188], spread: 50, size: 256, metres: 1.2, seed: 5 }),
    soil: speckle({ base: [84, 122, 50], spread: 90, size: 256, metres: 1.0, seed: 9, roughness: 1 }),
    ...metalsAndGlass(),
  };
}

function metalsAndGlass() {
  return {
    whiteMetal: flat(0xeeeef2, { roughness: 0.42, metalness: 0.1 }),
    blackMetal: flat(0x17191c, { roughness: 0.5, metalness: 0.3 }),
    rod: flat(0x4d5559, { roughness: 0.5, metalness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x9fb8b4, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.38,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    canopyGlass: new THREE.MeshStandardMaterial({
      color: 0xb9d3d2, roughness: 0.15, transparent: true, opacity: 0.45,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    gold: flat(0xffd23f, { metalness: 0.8, roughness: 0.18, envMapIntensity: 1.5 }),
    lampGlass: flat(0xf4efdc, { roughness: 0.3 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }),
    leafCore: flat(0x1f4416, { roughness: 1 }),
  };
}
