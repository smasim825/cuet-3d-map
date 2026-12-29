import * as THREE from 'three';
import { footprint, sidePoints, toScene } from '../../data/geo.js';
import { box, slab } from '../gateGeometry.js';

// ---------------------------------------------------------------- random

export function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// ---------------------------------------------------------------- materials

function texture(w, h, wMetres, hMetres, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / wMetres, 1 / hMetres); // UVs are in metres
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function brickwork([R, G, B], mortar, wMetres, hMetres, spread = 16) {
  const r = rng(11);
  return texture(256, 256, wMetres, hMetres, (g, w, h) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, w, h);
    const [bw, bh] = [w / 4, h / 8];
    for (let y = 0; y < 8; y++) {
      for (let x = -1; x < 4; x++) {
        const k = (r() - 0.5) * 2 * spread;
        g.fillStyle = `rgb(${R + k},${G + k * 0.7},${B + k * 0.6})`;
        g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 1.5, y * bh + 1.5, bw - 3, bh - 3);
      }
    }
  });
}

const speckled = (base, metres, spread, count = 9000) => {
  const r = rng(5);
  return texture(256, 256, metres, metres, (g, w, h) => {
    g.fillStyle = `rgb(${base})`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      const k = (r() - 0.5) * 2 * spread;
      g.fillStyle = `rgba(${base.map((v) => v + k)},0.55)`;
      const s = 1 + r() * 3;
      g.fillRect(r() * w, r() * h, s, s);
    }
  });
};

/** Mottled foliage; mapped onto the crowns' own 0-1 UVs. */
export const leafTexture = () => {
  const r = rng(31);
  return texture(256, 256, 1 / 5, 1 / 3, (g, w, h) => {
    g.fillStyle = '#9a9a9a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const k = 90 + r() * 165;
      g.fillStyle = `rgb(${k},${k},${k * 0.9})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 3 + r() * 5, 2 + r() * 2, r() * 6.3, 0, 7);
      g.fill();
    }
  });
};

/** Blue-and-white pebble tiles on the octagonal pond. */
const pebbleTiles = () => {
  const r = rng(23);
  return texture(256, 256, 0.6, 0.6, (g, w, h) => {
    g.fillStyle = '#eef0f1';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        g.fillStyle = ['#53637f', '#8d97a8', '#2f3d5c'][Math.floor(r() * 3)];
        g.beginPath();
        g.ellipse((x + 0.5) * 64 + r() * 14 - 7, (y + 0.5) * 64 + r() * 10 - 5, 22 + r() * 9, 11 + r() * 8, r() * 1.2 - 0.6, 0, 7);
        g.fill();
      }
    }
  });
};

const corrugated = (light, dark) => texture(64, 4, 0.5, 0.5, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 4; i++) s.addColorStop(i / 4, i % 2 ? dark : light);
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
});

let shared;
export function campusMaterials() {
  if (shared) return shared;
  const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const map = (t, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ map: t, roughness, ...extra });
  shared = {
    asphalt: map(speckled([84, 86, 90], 3, 16), 0.95),
    concrete: map(speckled([176, 166, 146], 4, 14), 0.95),
    brickRoad: map(brickwork([158, 100, 82], '#7d5a4d', 1.0, 1.0, 14), 0.9),
    pavers: map(brickwork([186, 138, 126], '#a07f75', 0.9, 0.9, 10), 0.92),
    plaza: map(brickwork([172, 116, 100], '#8e6a5f', 1.0, 1.0, 10), 0.92),
    earth: map(speckled([157, 138, 112], 5, 16), 1),
    grass: map(speckled([96, 128, 66], 4, 22), 1),
    redBrick: map(brickwork([146, 82, 70], '#96736a', 0.96, 0.6, 12), 0.92),
    paleRender: std(0xd9d7cf),
    white: std(0xeeeeea, 0.7),
    greyRender: std(0xb9bab6),
    context: std(0xcfcac0, 0.95),
    contextRoof: std(0xa9a69d, 0.95),
    roof: std(0x97938a, 0.95),
    redTile: map(corrugated('#a4533f', '#7f3b2c'), 0.85),
    tin: map(corrugated('#c3c6c6', '#8f9494'), 0.55, { metalness: 0.35 }),
    blueTin: map(corrugated('#4c95cf', '#2f6fa6'), 0.5, { metalness: 0.3 }),
    postBlue: std(0x9fb0c4),
    glass: std(0x5d9fd2, 0.16, { metalness: 0.45 }),
    darkGlass: std(0x26323b, 0.18, { metalness: 0.5 }),
    recess: std(0xb7a58e, 0.95),
    steel: std(0xc9ccd0, 0.25, { metalness: 0.9 }),
    darkMetal: std(0x24272b, 0.5, { metalness: 0.4 }),
    teal: std(0x25a5a8, 0.6),
    pink: std(0xd79aa3, 0.8),
    redPaint: std(0xb13427, 0.8),
    barrier: std(0xd9261c, 0.42),
    orangeBin: std(0xe8461c, 0.5),
    blueBin: std(0x1666c4, 0.45),
    shutter: std(0x5b3d2c, 0.7),
    timber: std(0x5c4632, 0.95),
    tile: map(pebbleTiles(), 0.35),
    water: std(0x4a5a1e, 0.22),
    lake: std(0x5b6a5c, 0.12, { metalness: 0.2 }),
    ditch: std(0x3c4429, 0.95),
    lawn: map(speckled([112, 156, 62], 3, 22), 1),
    court: map(speckled([176, 104, 92], 4, 12), 0.95),
    plinth: std(0x7b8b98, 0.85),
    coping: std(0xb0573f, 0.9),
    edgeBlock: std(0xd9a184, 0.9),
    curtain: std(0x5f7a74, 0.12, { metalness: 0.55 }),
    mullion: std(0x3b4744, 0.5, { metalness: 0.4 }),
    tealGlass: std(0x4f9c97, 0.2, { metalness: 0.4 }),
    moss: map(speckled([88, 128, 48], 2, 34), 1),
    orangeWall: std(0xe08a2c, 0.85),
    redWall: std(0xc2482c, 0.85),
    terracotta: map(speckled([205, 104, 52], 1.5, 12), 0.95),
    stone: map(speckled([128, 128, 122], 1.2, 26), 0.95),
    figure: std(0xd9d3c4, 0.8),
    hedge: map(speckled([74, 116, 52], 0.8, 44, 5000), 1),
    frond: std(0x4c8c34, 0.75, { side: THREE.DoubleSide }),
    yellowBin: std(0xf2bd14, 0.5),
  };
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
