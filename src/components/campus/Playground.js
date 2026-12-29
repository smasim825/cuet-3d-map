import * as THREE from 'three';
import { gymnasium, playground as site } from '../../data/campusLayout.js';
import { Part, box, profile, rod, slab } from '../gateGeometry.js';
import { painter, wallsOf } from './Blocks.js';
import { grow, outlineOf, place, plan, run, sign } from './kit.js';

/* Central Field and the gymnasium beside it (tour folders 18 and 19). */

function createField(materials) {
  const p = new Part('centralFieldNorth', materials);
  for (const [e, n, w] of site.goals) {
    const [a, b, z] = [e - w / 2, e + w / 2, -n];
    p.add('white', rod([a, 0, z], [a, 2.44, z], 0.06), rod([b, 0, z], [b, 2.44, z], 0.06), rod([a, 2.44, z], [b, 2.44, z], 0.06));
    for (const x of [a, b]) p.add('white', rod([x, 2.44, z], [x, 0, z + (n > 540 ? -1.6 : 1.6)], 0.03));
  }
  for (const { path, height } of site.walls) p.add('rawConcrete', ...run(path, 0, height, -0.15, 0.15));
  for (const [e, n] of site.floodlights.at) {
    p.add('greyRender', new THREE.CylinderGeometry(0.06, 0.1, 7, 10).translate(e, 3.5, -n));
    p.add('darkMetal', box(e - 0.5, e + 0.5, 7, 7.06, -n - 0.4, -n + 0.4), box(e, e + 1.3, 6.4, 6.46, -n - 0.04, -n + 0.04), box(e + 0.9, e + 1.5, 6.34, 6.42, -n - 0.12, -n + 0.12));
  }
  for (const [e, n] of site.bins.red) p.add('coping', box(e - 0.35, e + 0.35, 0.1, 1.35, -n - 0.35, -n + 0.35)), p.add('white', box(e - 0.38, e + 0.38, 1.35, 1.6, -n - 0.38, -n + 0.38));
  for (const [e, n] of site.bins.blue) p.add('blueBin', box(e - 0.28, e + 0.28, 0.1, 1.0, -n - 0.3, -n + 0.3), box(e - 0.32, e + 0.32, 1.0, 1.1, -n - 0.35, -n + 0.35));

  const post = new Part('fieldSignpost', materials);
  post.add('coping', new THREE.CylinderGeometry(0.09, 0.09, 2.9, 12).translate(0, 1.45, 0));
  post.add('white', new THREE.SphereGeometry(0.14, 14, 10).translate(0, 3.02, 0));
  const s = new THREE.Group();
  s.name = 'signpost';
  s.add(post.build());
  site.signpost.lines.forEach((text, i) => {
    const board = sign(1.6, 0.34, '#e9e9e4', [{ text, size: 0.6, y: 0.54, color: '#26282b' }]);
    board.position.set(-0.9, 2.6 - i * 0.5, 0.02);
    s.add(board);
  });
  const g = new THREE.Group();
  g.name = 'playground';
  g.add(p.build(), place(s, site.signpost.at, site.signpost.yaw));
  return g;
}

/** Brick lattice: a plain panel with a grid of recessed holes and projecting headers. */
function lattice(put, s0, s1, y0, y1) {
  const mid = (s0 + s1) / 2;
  put(mid, 'roseBrick', box(s0 - mid, s1 - mid, y0, y1, 0, 0.12));
  for (let y = y0 + 0.25, row = 0; y < y1 - 0.15; y += 0.32, row++) {
    for (let s = s0 + 0.22 + (row % 2) * 0.18; s < s1 - 0.15; s += 0.36) {
      put(s, 'plinthDark', box(-0.075, 0.075, y, y + 0.13, 0.05, 0.127));
      put(s, 'hallBrick', box(-0.075, 0.075, y - 0.07, y, 0.1, 0.19));
    }
  }
}

/** White folded upper volume over perforated brick, glazed towards the field. */
export function createGymnasium(materials) {
  const { height: H, split } = gymnasium;
  const p = new Part('gymnasium', materials);
  const outline = outlineOf(gymnasium);
  p.add('recess', slab(plan(grow(outline, -1.3)), 0, split + 0.6));
  p.add('white', slab(plan(outline), split + 0.6, H));
  p.add('darkRoof', slab(plan(grow(outline, 0.1)), H, H + 0.18));
  p.add('concrete', slab(plan(grow(outline, -0.6)), 0, 0.35));

  // sides in order: south, east (field), north, west
  wallsOf(gymnasium).forEach((w, i) => {
    const put = painter(p, w);
    const L = w.length;
    const face = (s, mat, ...gs) => put(s, mat, ...gs.map((g) => g.translate(0, 0, -1.25)));
    // lower edge of the white volume folds down over most of the wall and rises at one end
    const rise = L * 0.7;
    const fold = profile([[0, split], [rise - 2.6, split], [rise, split + 1.3], [L, split + 0.9], [L, split + 2.4], [0, split + 2.4]].map(([x, y]) => new THREE.Vector2(x, y)), 0.06, -0.35);
    p.add('white', fold.applyMatrix4(w.at(1e-3)));
    // piers and lattice bays
    const bays = i % 2 ? 5 : 4;
    const b = (L - 2.6) / bays;
    face(1.3, 'white', box(-0.9, 0.9, 0, split + 0.6, -0.4, 0.5));
    for (let k = 0; k < bays; k++) {
      const s0 = 2.3 + k * b;
      const s1 = s0 + b - 0.55;
      if (i === 1 && k === bays - 1) {
        face((s0 + s1) / 2, 'tealGlass', box(-0.85, 0.85, 0.35, 2.9, 0, 0.16));
        face((s0 + s1) / 2, 'white', box(-1, 1, 2.9, 3.05, 0, 0.2), box(-1, -0.85, 0.35, 3, 0, 0.2), box(0.85, 1, 0.35, 3, 0, 0.2));
      } else lattice(face, s0, s1, 0.35, split + 0.5);
      face(s1 + 0.27, 'white', box(-0.25, 0.25, 0, split + 1, -0.2, 0.3));
    }
    if (i !== 1) return;
    // curtain wall and terrace on the field side
    const [g0, g1] = [2.2, L - 3.4];
    const gm = (g0 + g1) / 2;
    put(gm, 'curtain', box(g0 - gm, g1 - gm, split + 1.5, H - 0.4, 0, 0.09));
    for (let s = g0; s <= g1 + 0.01; s += (g1 - g0) / 14) put(s, 'darkMetal', box(-0.03, 0.03, split + 1.5, H - 0.4, 0.08, 0.13));
    for (let y = split + 1.5; y < H - 0.3; y += (H - split - 1.9) / 4) put(gm, 'darkMetal', box(g0 - gm, g1 - gm, y - 0.03, y + 0.03, 0.08, 0.13));
    put(L / 2, 'concrete', box(-L / 2 + 0.5, L / 2 - 0.2, 0, 0.42, -1.3, 1.5), box(L / 2 - 6, L / 2 - 0.2, 0, 0.21, 1.5, 1.9));
  });
  return p.build();
}

export function createPlayground(materials) {
  const g = new THREE.Group();
  g.name = 'playgroundAndGymnasium';
  g.add(createField(materials), createGymnasium(materials));
  return g;
}
