import * as THREE from 'three';
import { buildings, incubator, street } from '../../data/campusLayout.js';
import { Part, box, profile, slab } from '../gateGeometry.js';
import { createBlock } from './Facades.js';
import { grow, outlineOf, plan, sidesOf, sign, walk } from './kit.js';

/** Longest side whose outward face looks towards `bearing` (plan vector). */
function sideFacing(b, [e, n]) {
  let best;
  for (const s of sidesOf(b)) {
    const w = walk(s.pts);
    const [u, v] = w.legs[0].dir;
    const score = (v * e - u * n) * w.length;
    if (!best || score > best.score) best = { score, w };
  }
  return best.w;
}

const attach = (mesh, w, s, y, out = 0.06) => {
  mesh.applyMatrix4(w.at(s).multiply(new THREE.Matrix4().makeTranslation(0, y, out)));
  return mesh;
};

/** Low gabled sheet roof over a rectangular building, ridge along `w`. */
function gable(w, depth, eaves, rise, over = 0.6) {
  const mid = -depth / 2;
  const g = profile([[-over - 0.0, eaves], [-mid, eaves + rise], [depth + over, eaves], [depth + over, eaves + 0.08], [-mid, eaves + rise + 0.08], [-over, eaves + 0.08]]
    .map(([u, y]) => new THREE.Vector2(u, y)), w.length + over, -over);
  g.rotateY(Math.PI / 2); // section now runs along -z, length along +x
  return g.applyMatrix4(w.at(1e-4));
}

const depthOf = (b, w) => {
  const o = outlineOf(b);
  const inv = w.at(1e-4).invert();
  return Math.max(...o.map(([e, n]) => -new THREE.Vector3(e, 0, -n).applyMatrix4(inv).z));
};

function shed(b, materials, wall, roof) {
  const p = new Part(b.id, materials);
  p.add(wall, slab(plan(outlineOf(b)), 0, b.height - 0.4));
  const front = sideFacing(b, [0, 1]);
  p.add(roof, gable(front, depthOf(b, front), b.height - 0.45, 1.1));
  return { p, front };
}

/** Sonali Bank: white single-storey range, purple signs, ATM lobby at its west end. */
function createBank(b, materials) {
  const { p, front } = shed(b, materials, 'white', 'tin');
  const L = front.length; // s runs west along the front that faces PME Road
  const put = (s, mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(front.at(s))));
  put(5.5, 'shutter', box(-1.1, 1.1, 0.25, 2.4, 0, 0.06));
  put(10.4, 'shutter', box(-0.5, 0.5, 1, 2.2, 0, 0.05));
  // ATM lobby: blue and orange surround on three steps
  put(L - 2, 'darkGlass', box(-1, 1, 0.5, 2.5, 0, 0.35));
  for (let i = 0; i < 6; i++) {
    const m = i % 2 ? 'orangeBin' : 'blueBin';
    put(L - 2, m, box(-1.5, -1, 0.5 + i * 0.36, 0.86 + i * 0.36, 0, 0.45), box(1, 1.5, 0.5 + i * 0.36, 0.86 + i * 0.36, 0, 0.45), box(-1.5 + i * 0.5, -1 + i * 0.5, 2.5, 2.95, 0, 0.6));
  }
  for (let i = 0; i < 3; i++) put(L - 2, 'greyRender', box(-1.7, 1.7, i * 0.16, (i + 1) * 0.16, 0, 1.6 - i * 0.35));
  const g = p.build();
  const purple = '#2c2358';
  g.add(
    attach(sign(5.2, 0.95, purple, [{ text: 'সোনালী ব্যাংক পিএলসি', size: 0.42, y: 0.4 }, { text: 'চুয়েট, চট্টগ্রাম', size: 0.2, y: 0.8 }]), front, 5.5, 2.62, 0.12),
    attach(sign(3.6, 0.85, purple, [{ text: 'সোনালী ব্যাংক পিএলসি', size: 0.3, y: 0.28, x: 0.4 }, { text: 'Sonali Bank PLC', size: 0.28, y: 0.68, x: 0.4 }, { text: 'ATM', size: 0.42, y: 0.5, x: 0.87 }]), front, L - 2, 3.4, 0.66),
  );
  return g;
}

function createPostOffice(b, materials) {
  const { p, front } = shed(b, materials, 'postBlue', 'tin');
  for (const t of [0.25, 0.75]) p.add('darkGlass', box(-0.55, 0.55, 1, 2.1, 0, 0.05).applyMatrix4(front.at(t * front.length)));
  p.add('shutter', box(-0.5, 0.5, 0, 2.1, 0, 0.05).applyMatrix4(front.at(0.5 * front.length)));
  // red pillar box by the road
  const [e, n] = street.postBox.at;
  p.add('barrier', box(e - 0.3, e + 0.3, 0.12, 1.5, -n - 0.25, -n + 0.25), box(e - 0.36, e + 0.36, 1.5, 1.62, -n - 0.31, -n + 0.31));
  p.add('greyRender', box(e - 0.6, e + 0.6, 0, 0.12, -n - 0.5, -n + 0.5));
  return p.build();
}

/** Roadside shops: one low range with a continuous red fascia towards the highway. */
function createShops(b, materials) {
  const p = new Part(b.id, materials);
  p.add('context', slab(plan(outlineOf(b)), 0, b.height));
  p.add('tin', slab(plan(grow(outlineOf(b), 0.35)), b.height, b.height + 0.12));
  const front = sideFacing(b, [0, 1]);
  const bays = Math.max(2, Math.round(front.length / 3.4));
  const w = front.length / bays;
  for (let i = 0; i < bays; i++) {
    const m = front.at((i + 0.5) * w);
    p.add('darkGlass', box(-w / 2 + 0.2, w / 2 - 0.2, 0.2, 2.4, 0, 0.04).applyMatrix4(m));
    p.add('barrier', box(-w / 2 + 0.05, w / 2 - 0.05, 2.5, 3.3, 0, 0.5).applyMatrix4(m));
  }
  return p.build();
}

/** Neighbours known only from above: plain massing with an honest lack of detail. */
function createContext(b, materials) {
  const p = new Part(b.id, materials);
  p.add('context', slab(plan(outlineOf(b)), 0, b.height));
  p.add(b.roof === 'redTile' ? 'redTile' : 'contextRoof', slab(plan(grow(outlineOf(b), 0.2)), b.height, b.height + 0.15));
  return p.build();
}

const MAKERS = {
  bank: createBank,
  postOffice: createPostOffice,
  shops: createShops,
  context: createContext,
  medical: (b, m) => createBlock(b, m, { bands: 'greyRender', faces: 'windows' }),
  pme: (b, m) => createBlock(b, m, { faces: 'windows' }),
};

export function createCampusBuildings(materials) {
  const g = new THREE.Group();
  g.name = 'campusBuildings';
  for (const b of buildings) {
    const made = MAKERS[b.kind](b, materials);
    made.name = b.id;
    g.add(made);
  }
  return g;
}

export function createIncubatorWings(materials) {
  const g = new THREE.Group();
  g.name = 'incubatorWings';
  for (const b of incubator.wings) g.add(createBlock(b, materials, b.context && b.style === 'plain' ? { body: 'context', bands: null } : {}));

  // name board on the west wing's south front
  const wing = incubator.wings.find((b) => b.id === 'westWing');
  const front = walk(sidesOf(wing)[0].pts);
  g.add(attach(sign(5.6, 1.0, '#e9eef2', [
    { text: 'BDSET TRAINING CENTER (CUET)', size: 0.34, y: 0.32, color: '#3a5f93' },
    { text: 'CHATTOGRAM', size: 0.34, y: 0.7, color: '#3a5f93' },
  ]), front, 0.71 * front.length, 3.62, 0.2));
  g.add(attach(sign(9, 0.8, null, [{ text: 'আইটি বিজনেস ইনকিউবেটর, চুয়েট', size: 0.8, y: 0.55 }]), front, 0.5 * front.length, 20.9, 0.18));
  return g;
}
