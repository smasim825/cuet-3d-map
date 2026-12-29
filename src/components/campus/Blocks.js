import * as THREE from 'three';
import { Part, box, slab } from '../gateGeometry.js';
import { grow, outlineOf, plan, ringSlab, sidesOf, walk } from './kit.js';

/*
 * Multi-storey blocks for the north and east campus. A block has an outline,
 * an optional open court, and one painter for its faces. Painters work in face
 * space: s metres along the wall, y up, z outwards.
 */

export const circle = ([e, n], r, k = 48) => Array.from({ length: k }, (_, i) => [e + r * Math.cos((i / k) * 2 * Math.PI), n + r * Math.sin((i / k) * 2 * Math.PI)]);

/** Outer walls of a block, anticlockwise, each a walk() with +z outwards. */
export const wallsOf = (b) => sidesOf(b).map((s) => walk(s.pts)).filter((w) => w.length > 0.3);

/** The wall that looks most directly towards `bearing`, favouring long walls. */
export function wallFacing(b, [e, n]) {
  let best;
  for (const w of wallsOf(b)) {
    const [u, v] = w.legs[0].dir;
    const score = (v * e - u * n) * Math.sqrt(w.length);
    if (!best || score > best.score) best = { score, w };
  }
  return best.w;
}

/** Adds geometry in the face space of a wall. */
export const painter = (part, w) => (s, material, ...geos) => {
  const m = w.at(s);
  part.add(material, ...geos.map((g) => g.applyMatrix4(m)));
};

/** Hangs a mesh on a wall. */
export function hang(mesh, w, s, y, out = 0.06) {
  mesh.applyMatrix4(w.at(s).multiply(new THREE.Matrix4().makeTranslation(0, y, out)));
  return mesh;
}

/** Flat facets, so brick courses map cleanly onto a curved wall. */
export function faceted(g) {
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

const spread = (length, pitch) => {
  const n = Math.max(1, Math.round(length / pitch));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * length) / n);
};

/** Pair of narrow casements with a small light above, as on the older blocks. */
function casements(put, s, y, trim = 'greyRender') {
  for (const x of [-0.62, 0.62]) {
    put(s + x, trim, box(-0.52, 0.52, y - 0.08, y + 2.0, 0, 0.05));
    put(s + x, 'darkGlass', box(-0.44, -0.02, y, y + 1.36, 0, 0.08), box(0.02, 0.44, y, y + 1.36, 0, 0.08), box(-0.44, 0.44, y + 1.48, y + 1.92, 0, 0.08));
  }
}

export const PAINT = {
  plain() {},

  // white wall, window pairs, and concrete hoods hanging in two staggered rows
  fins(put, { length, storey, floors, height, brick, mural }) {
    const bays = spread(length, 3.5);
    bays.forEach((s, i) => {
      if (length < 2.4) return;
      if (brick && i % 4 === 1) {
        put(s, 'redBrick', box(-1.5, 1.5, 0.9, height - 0.9, 0, 0.06));
      }
      // a mural takes the place of the windows and hoods behind it
      const covered = mural && s > mural.from - 1.6 && s < mural.to + 1.6;
      for (let f = 0; f < floors; f++) {
        if (covered && f === 0) continue;
        casements(put, s, f * storey + 1.15);
        const top = (f + 1) * storey;
        put(s - 0.62, 'white', box(-0.5, 0.5, top - 0.5, top + 0.62, 0, 0.62));
        put(s + 0.62, 'white', box(-0.5, 0.5, top - 0.24, top + (f === floors - 1 ? 0.3 : 0.86), 0, 0.42));
      }
      const rib = s + bays[0];
      put(rib, 'white', box(-0.13, 0.13, mural && rib > mural.from && rib < mural.to ? mural.top : 0, height, 0, 0.2));
    });
  },

  finsBrick(put, info) {
    PAINT.fins(put, { ...info, brick: true });
  },

  // open galleries behind a grey concrete frame with brick parapets (Academic Building 5)
  frame(put, { length, storey, floors, height }) {
    if (length < 3) return;
    const n = Math.max(1, Math.round(length / 3.4));
    const w = length / n;
    for (let f = 0; f < floors; f++) {
      const y = f * storey;
      const mid = length / 2;
      put(mid, 'recess', box(-mid, mid, y + 0.1, y + storey - 0.4, 0, 0.04));
      put(mid, 'frameGrey', box(-mid, mid, y + storey - 0.42, y + storey, 0, 1.15));
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) * w;
        put(s, 'darkGlass', box(-w * 0.36, w * 0.1, y + 1.1, y + 2.5, 0, 0.09));
        put(s, 'shutter', box(w * 0.18, w * 0.38, y + 0.1, y + 2.3, 0, 0.08));
        if (f) {
          put(s, 'roseBrick', box(-w / 2, w / 2, y + 0.02, y + 0.92, 0.85, 1.0));
          put(s, 'frameGrey', box(-w / 2, w / 2, y + 0.92, y + 1.02, 0.8, 1.06), box(-0.05, 0.05, y + 1.02, y + storey - 0.4, 0.86, 0.98));
        }
      }
    }
    for (let i = 0; i <= n; i++) put(Math.min(length - 0.01, i * w), 'frameGrey', box(-0.17, 0.17, 0, height, 0, 1.3));
  },

  // brick or white residential halls: single windows over vertical recesses
  hall(put, { length, storey, floors, height, trim = 'white' }) {
    for (const s of spread(length, 3.6)) {
      if (length < 3) return;
      put(s, 'greyRender', box(-0.62, 0.62, 0.9, height - 1.1, 0, 0.03));
      for (let f = 0; f < floors; f++) {
        const y = f * storey + 1;
        put(s, trim, box(-0.68, 0.68, y - 0.1, y, 0, 0.14), box(-0.68, 0.68, y + 1.6, y + 1.7, 0, 0.3));
        put(s, 'darkGlass', box(-0.55, -0.03, y, y + 1.6, 0, 0.07), box(0.03, 0.55, y, y + 1.6, 0, 0.07));
      }
    }
    for (let f = 1; f < floors; f++) put(length / 2, trim, box(-length / 2, length / 2, f * storey - 0.07, f * storey + 0.07, 0, 0.05));
  },
};

/**
 * Body, roof, parapet and dark base course, with a painter on every wall.
 * `faces(wall, index)` may name another painter for one wall.
 */
export function createBlockRing(b, materials, { body = 'white', paint = 'plain', faces, courtPaint = paint, mural, skirt = 'plinthDark', cap = 'white', base = 0, trim } = {}) {
  const shape = b.round ? { ...b, outline: circle(b.round.centre, b.round.radius) } : b;
  const part = new Part(b.id, materials);
  const outline = outlineOf(shape);
  const court = b.court && outlineOf({ outline: b.court });
  const solid = (grown, y0, y1) => (court ? ringSlab(grow(outline, grown), grow(court, -grown), y0, y1) : slab(plan(grow(outline, grown)), y0, y1));
  const storey = (b.height - base - 0.8) / b.levels;
  part.add(body, solid(0, base, b.height - 0.7));
  part.add('roof', solid(-0.2, b.height - 0.7, b.height - 0.66));
  part.add(cap, ringSlab(grow(outline, 0.12), grow(outline, -0.2), b.height - 0.8, b.height));
  if (court) part.add(cap, ringSlab(grow(court, 0.2), grow(court, -0.12), b.height - 0.8, b.height));
  if (skirt && !base) part.add(skirt, ringSlab(grow(outline, 0.07), grow(outline, -0.2), 0, 0.75));

  const walls = wallsOf(shape);
  const inner = court ? wallsOf({ outline: court }).map((w) => {
    const [a, c] = [w.legs[0], w.legs[w.legs.length - 1]];
    const end = [c.a[0] + c.dir[0] * c.length, c.a[1] + c.dir[1] * c.length];
    return walk([end, a.a]); // reversed, so +z looks into the court
  }) : [];
  const info = (w) => ({ length: w.length, legs: w.legs, storey, floors: b.levels, height: b.height - base, trim });
  const up = (put) => (s, m, ...gs) => put(s, m, ...gs.map((g) => (base ? g.translate(0, base, 0) : g)));
  walls.forEach((w, i) => PAINT[faces?.(w, i) ?? paint](up(painter(part, w)), { ...info(w), mural: mural?.(w) }));
  for (const w of inner) PAINT[courtPaint](up(painter(part, w)), info(w));
  return { part, walls, storey };
}

/** Drawing on a canvas, as a plane facing +z. */
export function picture(width, height, draw, { transparent = false, px = 160 } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(width * px);
  c.height = Math.round(height * px);
  draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, transparent }));
  m.name = 'picture';
  m.receiveShadow = true;
  return m;
}
