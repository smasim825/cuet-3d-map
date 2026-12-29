import * as THREE from 'three';
import { academicBuildings, academicRoad } from '../../data/campusLayout.js';
import { Part, box, profile, rod, slab } from '../gateGeometry.js';
import { createBlockRing, hang, painter, picture, wallFacing, wallsOf } from './Blocks.js';
import { grow, instances, outlineOf, plan, ringSlab, rng, sign } from './kit.js';

const [N, S, W] = [[0, 1], [0, -1], [-1, 0]];
const near = (w, [e, n]) => {
  const [u, v] = w.legs[0].dir;
  return v * e - u * n > 0.8;
};

/** Blue enamel name board used by the departments. */
const board = (width, height, bangla, english) => sign(width, height, '#1c3f8c', [
  { text: 'চট্টগ্রাম প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয়', size: 0.14, y: 0.16, color: '#e8e3c8' },
  { text: bangla, size: 0.34, y: 0.47 },
  { text: english, size: 0.16, y: 0.83, color: '#cfe0ff' },
]);

/** Folding steel gate behind steps. */
function entrance(put, s, width, height, steps = 4) {
  put(s, 'greyRender', box(-width / 2 - 0.35, width / 2 + 0.35, 0, height + 0.3, 0, 0.7));
  put(s, 'darkGlass', box(-width / 2, width / 2, 0.55, height, 0.62, 0.74));
  for (let x = -width / 2; x <= width / 2 + 0.01; x += 0.22) put(s, 'shutter', box(x - 0.02, x + 0.02, 0.55, height, 0.74, 0.79));
  for (let i = 0; i < steps; i++) put(s, 'greyRender', box(-width / 2 - 0.5, width / 2 + 0.5, i * 0.14, (i + 1) * 0.14, 0.7, 0.7 + (steps - i) * 0.34));
}

/** Red-black hourglass painted on the north wall of the EME Building (folder 13). */
function drawHourglass(g, w, h) {
  g.fillStyle = '#c9cbc8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#4b4f52';
  g.fillRect(0, 0, w, h * 0.12);
  g.fillRect(0, h * 0.9, w, h * 0.1);
  g.fillStyle = '#f0f0ea';
  g.beginPath();
  g.moveTo(w * 0.1, h * 0.12);
  g.bezierCurveTo(w * 0.1, h * 0.45, w * 0.46, h * 0.42, w * 0.46, h * 0.52);
  g.bezierCurveTo(w * 0.46, h * 0.6, w * 0.1, h * 0.6, w * 0.1, h * 0.9);
  g.lineTo(w * 0.9, h * 0.9);
  g.bezierCurveTo(w * 0.9, h * 0.6, w * 0.54, h * 0.6, w * 0.54, h * 0.52);
  g.bezierCurveTo(w * 0.54, h * 0.42, w * 0.9, h * 0.45, w * 0.9, h * 0.12);
  g.fill();
  g.fillStyle = '#b81f2c';
  g.beginPath();
  g.moveTo(w * 0.15, h * 0.24);
  g.quadraticCurveTo(w * 0.3, h * 0.42, w * 0.48, h * 0.5);
  g.lineTo(w * 0.48, h * 0.78);
  g.quadraticCurveTo(w * 0.25, h * 0.82, w * 0.14, h * 0.9);
  g.lineTo(w * 0.86, h * 0.9);
  g.quadraticCurveTo(w * 0.7, h * 0.82, w * 0.52, h * 0.78);
  g.lineTo(w * 0.52, h * 0.5);
  g.quadraticCurveTo(w * 0.7, h * 0.42, w * 0.85, h * 0.24);
  g.fill();
}

const MAKE = {
  fins(b, m) {
    const { mural } = academicRoad;
    const wall = b.id === mural.building && wallFacing(b, mural.bearing);
    const on = (w) => wall && Math.abs(w.length - wall.length) < 0.01 && near(w, mural.bearing) && { ...mural, top: 0.75 + mural.height };
    return [createBlockRing(b, m, { paint: 'fins', mural: on }).part.build()];
  },

  finsBrick(b, m) {
    const hourglass = (w) => b.signs === 'eme' && near(w, N) && w.length > 30 && { from: w.length - 9.9, to: w.length - 8.1, top: 3.6 };
    const { part, walls } = createBlockRing(b, m, { paint: 'fins', faces: (w) => (near(w, W) ? 'finsBrick' : 'fins'), mural: hourglass });
    const west = walls.reduce((a, w) => (near(w, W) && w.length > (a?.length ?? 0) ? w : a), null);
    const put = painter(part, west);
    const extra = [];
    if (b.signs === 'eme') {
      // the wall runs north to south; the EEE door is near its north end, ME near the south
      entrance(put, 12.5, 3.4, 3.1);
      entrance(put, west.length - 17, 3.0, 3.1);
      extra.push(
        hang(board(3.9, 1.3, 'তড়িৎ ও ইলেকট্রনিক কৌশল বিভাগ', 'Department of Electrical and Electronic Engineering'), west, 12.5, 4.05, 0.82),
        hang(board(3.5, 1.15, 'যন্ত্রকৌশল বিভাগ', 'Department of Mechanical Engineering'), west, west.length - 17, 3.98, 0.82),
      );
      const north = walls.find((w) => near(w, N) && w.length > 30);
      extra.push(hang(picture(1.7, 2.7, drawHourglass), north, north.length - 9, 2.2, 0.1));
    } else {
      // brick end panels facing the road junction, and the department's name
      put(west.length - 5.5, 'redBrick', box(-4.6, 4.6, 0.9, b.height - 0.9, 0, 0.72));
      for (const y of [3.9, 7.4]) put(west.length - 5.5, 'white', box(-4.7, 4.7, y, y + 0.6, 0, 0.8));
      entrance(put, west.length * 0.46, 3.2, 3.1);
    }
    return [part.build(), ...extra];
  },

  // single-storey lecture theatres behind a white veranda
  gallery(b, m) {
    const p = new Part(b.id, m);
    const south = wallFacing(b, S);
    p.add('white', slab(plan(outlineOf(b)), 0, b.height));
    p.add('roof', slab(plan(grow(outlineOf(b), -0.2)), b.height, b.height + 0.04));
    const put = painter(p, south);
    const L = south.length;
    put(L / 2, 'concrete', box(-L / 2, L / 2, 0, 0.3, 0, 2.6));
    put(L / 2, 'white', box(-L / 2 - 0.2, L / 2 + 0.2, 3.3, 3.55, 0, 2.9));
    for (let s = 0.4; s <= L; s += (L - 0.8) / 8) put(s, 'white', box(-0.13, 0.13, 0.3, 3.3, 2.25, 2.5));
    for (let i = 0; i < 8; i++) {
      const s = ((i + 0.5) * L) / 8;
      if (i % 3 === 1) put(s, 'shutter', box(-0.55, 0.55, 0.3, 2.5, 0, 0.07));
      else put(s, 'shutter', box(-0.9, 0.9, 2.2, 2.8, 0, 0.07));
    }
    for (let i = 0; i < 3; i++) put(L / 2, 'concrete', box(-1.4, 1.4, 0, 0.3 - i * 0.1, 2.6 + i * 0.34, 2.94 + i * 0.34));
    return [p.build()];
  },

  // machine shop: rows of north-light sheds
  sawtooth(b, m) {
    const p = new Part(b.id, m);
    p.add('white', slab(plan(outlineOf(b)), 0, b.height - 1.4));
    p.add('plinthDark', ringSlab(grow(outlineOf(b), 0.06), grow(outlineOf(b), -0.2), 0, 0.6));
    const south = wallFacing(b, S);
    const depth = 36.4;
    const teeth = 9;
    const pitch = depth / teeth;
    for (let i = 0; i < teeth; i++) {
      const z = -(i + 1) * pitch;
      const tooth = profile([[0, 0], [pitch, 0], [0, 1.7]].map(([x, y]) => new THREE.Vector2(x, y)), 0, -south.length);
      // section along -z of the wall, length along +x
      tooth.rotateY(-Math.PI / 2).translate(0, b.height - 1.4, z);
      p.add('darkRoof', tooth.applyMatrix4(south.at(1e-3)));
    }
    for (const w of wallsOf(b)) {
      const put = painter(p, w);
      for (let s = 3; s < w.length - 1.5; s += 4.6) {
        put(s, 'darkGlass', box(-1.3, 1.3, 1.5, 2.9, 0, 0.07));
        for (const x of [-0.65, 0, 0.65]) put(s + x, 'white', box(-0.03, 0.03, 1.5, 2.9, 0.05, 0.1));
      }
    }
    return [p.build()];
  },

  // new library: cream frame, brick fin beside a recessed entrance, ribbon windows
  library(b, m) {
    const { part, walls, storey } = createBlockRing(b, m, { body: 'cream', cap: 'cream' });
    const south = walls.find((w) => near(w, S)); // runs west to east
    const put = painter(part, south);
    const L = south.length;
    put(1.6, 'darkGlass', box(-0.9, 0.9, 1, 10.6, 0, 0.08));
    for (let y = 1; y < 10.6; y += 1.2) put(1.6, 'white', box(-0.95, 0.95, y, y + 0.08, 0, 0.12));
    put(4.4, 'redBrick', box(-1.5, 1.5, 0, b.height + 0.5, 0, 1.6));
    // entrance bay in the shade of the upper floors
    put(8, 'recess', box(-2.1, 2.1, 0.2, storey * 2 - 0.3, 0, 0.05));
    put(8, 'darkGlass', box(-1.7, 1.7, 0.3, 2.9, 0, 0.12), box(-1.8, 1.8, storey + 0.7, storey * 2 - 0.5, 0, 0.12));
    put(8, 'concrete', box(-3, 3, 0, 0.2, 0, 3.4));
    for (let f = 1; f < b.levels; f++) {
      const y = f * storey;
      const from = f === 1 ? 10.2 : 6;
      const half = (L - from) / 2;
      const mid = from + half;
      put(mid, 'cream', box(-half, half, y - 0.35, y + 0.85, 0, 2.3), box(-half, half, y + storey - 0.5, y + storey, 0, 2.3));
      put(mid, 'darkGlass', box(-half + 0.1, half - 0.1, y + 0.85, y + storey - 0.5, 0, 2.15));
      for (let s = from + 0.1; s < L; s += 1.05) put(s, 'white', box(-0.035, 0.035, y + 0.85, y + storey - 0.5, 2.1, 2.22));
      put(mid, 'white', box(-half, half, y + 1.7, y + 1.76, 2.1, 2.22));
    }
    for (let s = 10.4; s < L; s += 5.1) put(s, 'cream', box(-0.25, 0.25, 0, b.height - 0.6, 1.9, 2.5));
    for (let s = 13; s < L - 2; s += 5.1) put(s, 'darkGlass', box(-1.6, 1.6, 1, 2.8, 0, 0.08));
    for (const w of walls) {
      if (w === south) continue;
      const q = painter(part, w);
      for (let s = 2.6; s < w.length - 1; s += 4.4) for (let f = 0; f < b.levels; f++) q(s, 'darkGlass', box(-1.1, 1.1, f * storey + 1, f * storey + 2.7, 0, 0.08));
    }
    const name = sign(3.2, 0.5, '#5a1f1c', [{ text: 'CENTRAL LIBRARY', size: 0.66, y: 0.54, color: '#f4efe4' }]);
    return [part.build(), hang(name, south, 8, 3.3, 0.4)];
  },

  // cream hall with a deep portico on round columns
  auditorium(b, m) {
    const p = new Part(b.id, m);
    const block = (o, y1, rim) => {
      const a = outlineOf({ outline: o });
      p.add('cream', slab(plan(a), 0, y1));
      p.add('plinthDark', ringSlab(grow(a, 0.06), grow(a, -0.2), 0, 0.9));
      p.add('greyRender', slab(plan(grow(a, rim)), y1, y1 + 0.55));
      p.add('roof', slab(plan(grow(a, rim - 0.3)), y1 + 0.55, y1 + 0.6));
    };
    block(b.hall, b.height - 0.6, 0.3);
    block(b.foyer, 4.6, 0.8);
    const porch = outlineOf({ outline: b.porch });
    p.add('cream', slab(plan(grow(porch, 0.6)), 4.5, 4.75));
    p.add('greyRender', slab(plan(grow(porch, 0.8)), 4.75, 5.15));
    p.add('pavers', slab(plan(porch), 0, 0.72));
    const west = wallFacing({ outline: b.porch }, W);
    const put = painter(p, west);
    for (let i = 0; i < 5; i++) put(west.length / 2, 'pavers', box(-west.length / 2, west.length / 2, 0, 0.6 - i * 0.12, i * 0.36, (i + 1) * 0.36));
    for (const s of [0.6, west.length / 2, west.length - 0.6]) for (const z of [-0.6, -4.6]) {
      put(s, 'cream', new THREE.CylinderGeometry(0.24, 0.24, 3.8, 16).translate(0, 2.6, z));
      put(s, 'plinthDark', new THREE.CylinderGeometry(0.26, 0.26, 0.35, 16).translate(0, 0.9, z));
    }
    // doors and terracotta relief panels on the wall behind the columns
    for (const [t, mat, w, h] of [[0.12, 'terracotta', 0.8, 1.9], [0.27, 'darkMetal', 0.8, 2.4], [0.5, 'terracotta', 1.1, 1.9], [0.73, 'darkMetal', 0.8, 2.4], [0.88, 'terracotta', 0.8, 1.9]]) {
      put(west.length * t, mat, box(-w, w, mat === 'darkMetal' ? 0.72 : 1.2, mat === 'darkMetal' ? 0.72 + h : 1.2 + h, -9.05, -8.95));
    }
    const foyer = wallFacing({ outline: b.foyer }, W);
    for (const t of [0.12, 0.86]) painter(p, foyer)(foyer.length * t, 'shutter', box(-1, 1, 1.4, 3.2, 0, 0.07));
    for (const side of [N, S]) {
      const w = wallFacing({ outline: b.hall }, side);
      for (let s = 2; s < w.length; s += 5) painter(p, w)(s, 'greyRender', box(-0.25, 0.25, 0, b.height - 0.6, 0, 0.35));
    }
    return [p.build()];
  },

  // U-shaped block round a planted court
  frame(b, m) {
    const { part, walls } = createBlockRing(b, m, { body: 'paleRender', skirt: null, cap: 'frameGrey', paint: 'frame', faces: (w) => (w.length < 15 && near(w, W) ? 'plain' : 'frame') });
    // brick end walls of the two wings, framed in pale concrete
    for (const w of walls) {
      if (!(near(w, W) && w.length < 17)) continue;
      const put = painter(part, w);
      for (let f = 0; f < b.levels; f++) put(w.length / 2, 'roseBrick', box(-w.length / 2 + 0.7, w.length / 2 - 0.7, f * 3.28 + 0.4, f * 3.28 + 2.9, 0, 0.08));
      put(w.length * 0.72, 'darkGlass', box(-0.5, 0.5, 1, b.height - 1.4, 0, 0.12));
    }
    const back = walls.find((w) => near(w, W) && w.length > 17);
    const put = painter(part, back);
    const mid = back.length / 2;
    put(mid, 'frameGrey', box(-mid, mid, 3.0, 3.75, 1, 3.4));
    put(mid, 'concrete', box(-mid, mid, 0, 0.3, 0, 4), box(-mid, mid, 0, 0.15, 4, 4.4));
    for (let s = 1; s < back.length; s += 3.6) put(s, 'frameGrey', box(-0.17, 0.17, 0.3, 3, 2.9, 3.2));
    const name = sign(5.4, 0.55, null, [{ text: 'ACADEMIC BUILDING-5', size: 0.78, y: 0.54, color: '#f3f1ea' }]);

    // two posts carrying stretched fabric sails
    const poles = b.canopyPoles.map(([e, n]) => new THREE.Vector3(e, 0, -n));
    for (const q of poles) part.add('white', box(q.x - 0.2, q.x + 0.2, 0, 6.4, q.z - 0.2, q.z + 0.2));
    const [u, v] = poles;
    for (const [y, dx, tilt] of [[5.8, 2.6, 0.7], [5.2, -2.4, -0.6], [4.8, 3.4, 0.3]]) {
      const c = [(u.x + v.x) / 2 + dx, y - 0.5, (u.z + v.z) / 2 + tilt];
      const tri = new THREE.BufferGeometry();
      const quad = [u.x, y, u.z, ...c, v.x, y - 0.3, v.z];
      tri.setAttribute('position', new THREE.Float32BufferAttribute([...quad, ...quad.slice(6), ...quad.slice(3, 6), ...quad.slice(0, 3)], 3));
      tri.computeVertexNormals();
      part.add('white', tri);
      part.add('steel', rod([u.x, y, u.z], c, 0.012), rod([v.x, y - 0.3, v.z], c, 0.012));
    }
    // kerbs of the brick path and clipped shrubs on both sides
    const r = rng(1010);
    const shrubs = [];
    for (const [n, from, to] of [[258.2, 318, 347], [263.3, 320, 346]]) {
      part.add('concrete', box(from, to, 0, 0.18, -n - 0.12, -n + 0.12));
      for (let e = from + 0.5; e < to; e += 1.15) {
        const s = 0.42 + r() * 0.25;
        shrubs.push(new THREE.Matrix4().makeScale(s * 1.2, s, s * 1.2).setPosition(e, s * 0.8, -n + (n < 260 ? 0.9 : -0.9)));
      }
    }
    return [part.build(), hang(name, back, mid, 3.38, 3.44), instances('courtShrubs', new THREE.IcosahedronGeometry(1, 1), m.hedge, shrubs)];
  },
};

/** Academic blocks along Academic Road, from the galleries to the EME Building. */
export function createAcademicBuildings(materials) {
  const all = new THREE.Group();
  all.name = 'academicBuildings';
  for (const b of academicBuildings) {
    const g = new THREE.Group();
    g.name = b.id;
    g.add(...MAKE[b.style](b, materials));
    all.add(g);
  }
  return all;
}
