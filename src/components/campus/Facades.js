import { Part, box, slab } from '../gateGeometry.js';
import { grow, outlineOf, plan, ringSlab, sidesOf, walk } from './kit.js';

/*
 * Multi-storey blocks: brick body, white floor bands, and one treatment per
 * side ('windows', 'grid', 'gallery', 'panel' or 'plain', see campusLayout.js).
 */
function windowGroup(put, s, y, { count = 3, w = 1.25, h = 1.5, gap = 0.22 }) {
  const total = count * w + (count - 1) * gap;
  for (let i = 0; i < count; i++) {
    const x = s - total / 2 + w / 2 + i * (w + gap);
    put(x, 'white', box(-w / 2 - 0.07, w / 2 + 0.07, y - 0.07, y + h + 0.07, 0, 0.05));
    put(x, 'darkGlass', box(-w / 2, -0.03, y, y + h, 0, 0.08), box(0.03, w / 2, y, y + h, 0, 0.08));
  }
}

const FACES = {
  plain() {},

  // even run of window groups on every floor
  windows(put, { length, storey, floors }) {
    const n = Math.max(1, Math.floor((length - 0.8) / 5));
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < n; i++) windowGroup(put, ((i + 0.5) * length) / n, f * storey + 1.0, {});
    }
  },

  // the west wing's south front: two window bays, four white uprights, blank top floor
  grid(put, { length, storey, floors, height }) {
    for (const t of [0.07, 0.4, 0.51, 0.91]) put(t * length, 'white', box(-0.2, 0.2, 0, height, 0, 0.16));
    for (let f = 0; f < floors - 1; f++) {
      windowGroup(put, 0.235 * length, f * storey + 1.0, { w: 1.35 });
      windowGroup(put, 0.71 * length, f * storey + 1.0, { w: 1.7, gap: 0.4 });
    }
  },

  // curved front: white ribs, long window strips on one half, brick on the other,
  // set-back ground floor
  drum(put, { legs, length, storey, floors, height }) {
    for (const l of legs) {
      const mid = l.from + l.length / 2;
      const half = l.length / 2 + 0.05;
      put(mid, 'recess', box(-half, half, 0, storey - 0.3, 0, 0.03));
      if (mid > length * 0.55) continue;
      for (let f = 1; f < floors; f++) put(mid, 'tealGlass', box(-half, half, f * storey + 1.5, f * storey + 2.9, 0, 0.06));
    }
    const ribs = Math.round(length / 5);
    for (let i = 0; i <= ribs; i++) put(Math.min(length - 0.01, (i / ribs) * length), 'white', box(-0.22, 0.22, 0, height, 0, 0.3));
  },

  // blank brick end wall framed in white
  panel(put, { length, height }) {
    for (const x of [0.25, length - 0.25]) put(x, 'white', box(-0.25, 0.25, 0, height, 0, 0.14));
  },

  // open access galleries: shaded wall behind a brick parapet on each floor
  gallery(put, { legs, length, storey, floors }) {
    for (let f = 0; f < floors; f++) {
      const y = f * storey;
      for (const l of legs) {
        const mid = l.from + l.length / 2;
        const half = l.length / 2 + 0.05;
        put(mid, 'recess', box(-half, half, y + 0.2, y + storey - 0.5, 0, 0.03));
        put(mid, 'redBrick', box(-half, half, y - 0.25, y + 1.0, 0.8, 0.95), box(-half, half, y + storey - 0.55, y + storey - 0.2, 0, 0.95));
        put(mid, 'white', box(-half, half, y + 1.0, y + 1.08, 0.76, 0.99));
      }
      const doors = Math.max(1, Math.round(length / 4));
      for (let i = 0; i < doors; i++) {
        const s = ((i + 0.5) * length) / doors;
        put(s, 'shutter', box(-1.2, -0.3, y + 0.2, y + 2.3, 0, 0.06));
        put(s, 'darkGlass', box(0.2, 1.4, y + 1.1, y + 2.3, 0, 0.06));
      }
    }
  },
};

export function createBlock(b, materials, { body = 'redBrick', bands = 'white', faces } = {}) {
  const part = new Part(b.id, materials);
  const outline = outlineOf(b);
  const storey = (b.height - 0.9) / b.levels; // the last 0.9 m is the parapet
  part.add(body, slab(plan(outline), 0, b.height - 0.1));
  part.add('roof', slab(plan(grow(outline, -0.2)), b.height - 0.1, b.height - 0.06));
  if (bands) {
    for (let f = 1; f <= b.levels; f++) part.add(bands, slab(plan(grow(outline, 0.09)), f * storey - 0.28, f * storey + 0.18));
    part.add(bands, ringSlab(grow(outline, 0.14), grow(outline, -0.25), b.height - 0.16, b.height));
  }
  for (const side of sidesOf(b)) {
    const w = walk(side.pts);
    const put = (s, mat, ...gs) => {
      const m = w.at(s);
      part.add(mat, ...gs.map((g) => g.applyMatrix4(m)));
    };
    FACES[faces ?? side.face](put, { length: w.length, legs: w.legs, storey, floors: b.levels, height: b.height });
  }
  return part.build();
}
