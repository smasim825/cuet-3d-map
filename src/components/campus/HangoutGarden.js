import * as THREE from 'three';
import { hangout as site } from '../../data/campusLayout.js';
import { Part, box, quad, rod, slab } from '../gateGeometry.js';
import { grow, outlineOf, place, plan, ringSlab, rng, sidesOf, walk } from './kit.js';

/*
 * Tour folder 06: canteen huts, fan palms in brick planters, benches and the
 * painted kiosk. The painting is a simplified redraw. Posters and slogans on
 * the canteen walls are not copied.
 */

/** Low hut: half walls and posts on the open side, sheet roof. */
function createHut(h, materials) {
  const p = new Part(h.id, materials);
  const o = outlineOf(h);
  const { height } = h;
  if (h.context) {
    p.add('context', slab(plan(o), 0, height - 0.2));
    p.add(h.roof, slab(plan(grow(o, 0.4)), height - 0.2, height));
    return p.build();
  }
  // enclosed back part; the front 2.6 m is an open veranda
  const side = sidesOf(h)[h.frontSide];
  const front = walk(side.pts);
  const put = (s, mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(front.at(s))));
  const L = front.length;
  const inner = o.map(([e, n]) => {
    const v = new THREE.Vector3(e, 0, -n).applyMatrix4(front.at(1e-4).invert());
    if (v.z > -0.5) v.z = -2.6;
    v.applyMatrix4(front.at(1e-4));
    return [v.x, -v.z];
  });
  p.add('white', slab(plan(inner), 0, height - 0.25));
  p.add('concrete', slab(plan(o), 0, 0.18));

  const wall = h.front === 'red' ? 'redWall' : 'orangeWall';
  const bays = Math.round(L / 3.6);
  const w = L / bays;
  for (let i = 0; i <= bays; i++) put(Math.min(L - 0.13, Math.max(0.13, i * w)), i % 2 ? 'redWall' : wall, box(-0.13, 0.13, 0, height - 0.2, -0.26, 0));
  for (let i = 0; i < bays; i++) {
    const s = (i + 0.5) * w;
    const last = h.whiteEnd !== undefined && i >= bays - 2;
    if (last) {
      // the north end bays are boarded up: orange panels round a shuttered door
      put(s, wall, box(-w / 2, w / 2, 0, height - 0.25, -0.2, -0.05));
      put(s, 'timber', box(-0.9, 0.9, 0.2, 2.35, -0.06, 0));
    } else if (i !== Math.floor(bays / 2)) {
      put(s, wall, box(-w / 2, w / 2, 0, 1.1, -0.2, -0.06));
      put(s, 'timber', box(-w / 2, w / 2, 1.1, 1.17, -0.26, 0.02));
    }
    put(s, 'darkMetal', box(-w / 2 + 0.3, w / 2 - 0.3, 0.9, 2.5, -2.6, -2.55));
  }
  // side walls of the veranda; the north one is the long white gable wall
  const ends = [[0.06, h.front === 'red' ? 'redWall' : 'white'], [L - 0.06, 'white']];
  for (const [s, mat] of ends) put(s, mat, box(-0.08, 0.08, 0, height - 0.25, -2.7, -0.02));

  // `pitch` rises from the front edge; a long hut has a ridge half way back
  const inv = front.at(1e-4).invert();
  const v = new THREE.Vector3();
  const depth = Math.max(...o.map(([e, n]) => -v.set(e, 0, -n).applyMatrix4(inv).z));
  const section = (pts, x0, x1) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))), { depth: x1 - x0, bevelEnabled: false });
    return g.rotateY(Math.PI / 2).translate(x0, 0, 0).applyMatrix4(front.at(1e-4)); // section runs back from the front
  };
  const eaves = height - 0.25;
  if (h.roof === 'moss') {
    const mid = depth / 2;
    const top = eaves + mid * 0.24;
    const lift = (t) => [[-0.7, eaves - 0.17 + t], [mid, top + t], [depth + 0.5, eaves - 0.12 + t]];
    p.add('white', section([[0.1, eaves], [mid, top], [depth - 0.1, eaves]], 0.05, L - 0.05));
    p.add('blueTin', section([...lift(0.03), ...lift(0.1).reverse()], -0.5, L + 0.5));
    // creeper covers the front slope
    p.add('moss', section([[-0.75, eaves - 0.16], [mid * 0.8, eaves + mid * 0.19], [mid * 0.8, eaves + mid * 0.19 + 0.2], [-0.75, eaves + 0.06]], 0.6, L + 0.2));
  } else {
    const roof = slab(plan(grow(o, 0.55)), 0, 0.09);
    const pos = roof.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(inv);
      pos.setY(i, pos.getY(i) + eaves + 0.02 - v.z * 0.03);
    }
    roof.computeVertexNormals();
    p.add(h.roof, roof);
    p.add('white', slab(plan(inner), eaves, eaves + 0.1));
  }
  return p.build();
}

/** One pleated fan leaf, stalk at the origin, spreading along +x. */
function fan(r, segments = 26) {
  const out = [];
  const pt = (i, d) => {
    const a = ((i / segments) - 0.5) * 4.6;
    return [Math.cos(a) * d, (i % 2 ? 0.05 : -0.05) * (d / r) - (d * d) / (r * 5), Math.sin(a) * d];
  };
  for (let i = 0; i < segments; i++) {
    out.push(quad([0, 0, 0], pt(i, r * 0.72), pt(i + 1, r * 0.72), [0, 0, 0]));
    // split tips
    if (i % 2 === 0) continue;
    out.push(quad(pt(i, r * 0.72), pt(i, r), pt(i + 1, r * 0.72), pt(i, r * 0.72)));
    out.push(quad(pt(i - 1, r * 0.72), pt(i, r), pt(i, r * 0.72), pt(i - 1, r * 0.72)));
  }
  return out;
}

function createPalm({ at: [e, n], size, height, inBed }, materials, seed) {
  const p = new Part('fanPalm', materials);
  const r = rng(seed);
  const base = inBed ? 0.45 : 0.72;
  if (!inBed) {
    const sq = (k) => [[-k, -k], [k, -k], [k, k], [-k, k]];
    p.add('redBrick', ringSlab(sq(0.62), sq(0.46), 0, 0.72));
    p.add('moss', ringSlab(sq(0.63), sq(0.45), 0.72, 0.75));
    p.add('earth', slab(plan(sq(0.47)), 0, 0.66));
  }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(0.13, 0.2, height / 6 + 0.04, 8);
    g.translate(0, base + ((i + 0.5) * height) / 6, 0);
    p.add('timber', g);
  }
  const crown = base + height;
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996;
    const lift = 1.15 - (i / 13) * 1.35 + r() * 0.15; // inner leaves stand, outer ones hang
    const reach = size * (0.85 + r() * 0.25);
    const tip = [Math.cos(lift) * reach, Math.sin(lift) * reach, 0];
    const m = new THREE.Matrix4().makeRotationY(a).setPosition(0, crown, 0);
    p.add('frond', rod([0, 0, 0], tip, 0.018).applyMatrix4(m));
    const leaf = new THREE.Matrix4().makeRotationZ(lift * 0.75).setPosition(...tip);
    p.add('frond', ...fan(size * 0.95).map((g) => g.applyMatrix4(leaf).applyMatrix4(m)));
  }
  return place(p.build(), [e, n], seed * 40);
}

/** Scooter rider, two capsule characters, a chicken and a child, over "LOOSERS". */
function kioskPainting() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 600;
  const g = c.getContext('2d');
  const fill = (color, draw) => { g.fillStyle = color; g.beginPath(); draw(); g.fill(); g.stroke(); };
  const oval = (x, y, a, b, color, turn = 0) => fill(color, () => g.ellipse(x, y, a, b, turn, 0, 7));
  const block = (x, y, w, h, color, round = 10) => fill(color, () => g.roundRect(x, y, w, h, round));
  g.fillStyle = '#efede6';
  g.fillRect(0, 0, 512, 600);
  g.strokeStyle = '#2b2b2b';
  g.lineWidth = 3;
  for (const y of [200, 335]) { g.globalAlpha = 0.35; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); g.globalAlpha = 1; }
  // rider and scooter
  oval(78, 110, 34, 25, '#d8548a');
  block(44, 150, 62, 108, '#e9b52e', 18);
  block(92, 130, 66, 170, '#2d7fc0', 22);
  oval(140, 96, 26, 26, '#31424d');
  fill('#f0cc33', () => g.arc(140, 84, 32, Math.PI, 0));
  block(52, 335, 128, 170, '#f1d63c', 44);
  block(40, 300, 150, 20, '#3f9a5b', 10);
  oval(116, 535, 28, 44, '#333');
  oval(116, 312, 13, 13, '#d9362b');
  fill('#d8467e', () => { g.moveTo(170, 315); g.lineTo(250, 350); g.lineTo(225, 395); g.lineTo(165, 370); g.closePath(); });
  fill('#f3e6d8', () => { g.moveTo(225, 390); g.lineTo(290, 500); g.lineTo(272, 510); g.lineTo(205, 395); g.closePath(); });
  for (const x of [235, 310]) block(x, 500, 70, 56, '#2d62b8', 14);
  // capsule characters
  for (const x of [285, 410]) {
    block(x - 34, 58, 68, 112, '#f3d32f', 34);
    block(x - 34, 118, 68, 52, '#2d62b8', 16);
    for (const k of [-14, 14]) { oval(x + k, 92, 15, 15, '#fff'); oval(x + k, 92, 5, 5, '#4a3322'); }
  }
  // chicken and child
  oval(300, 420, 42, 32, '#fbfaf5');
  oval(278, 385, 14, 18, '#fbfaf5');
  oval(276, 366, 9, 7, '#d9362b');
  block(400, 440, 74, 84, '#d8307c', 14);
  block(408, 520, 58, 72, '#4f7f55', 8);
  oval(434, 405, 32, 32, '#9a6242');
  fill('#231a16', () => g.arc(434, 394, 36, Math.PI, 0));
  g.font = '900 62px "Arial Black", Arial, sans-serif';
  g.fillStyle = '#d8307c';
  g.strokeStyle = '#f1d63c';
  g.lineWidth = 7;
  g.textAlign = 'center';
  g.strokeText('LOOSERS', 372, 285, 262);
  g.fillText('LOOSERS', 372, 285, 262);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
}

function createKiosk(materials) {
  const p = new Part('paintedKiosk', materials);
  p.add('white', box(-0.98, 0.98, 0.08, 2.3, -0.95, 0));
  p.add('tin', box(-1.06, 1.06, 2.3, 2.36, -1.05, 0.12));
  p.add('timber', box(-0.94, 0.94, 0, 0.08, -0.9, -0.05));
  const g = p.build();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 2.2), kioskPainting());
  face.position.set(0, 1.19, 0.012);
  face.receiveShadow = true;
  face.name = 'kioskPainting';
  g.add(face);
  return place(g, site.kiosk.at, site.kiosk.yaw);
}

function createFurniture(materials) {
  const p = new Part('yardFurniture', materials);
  for (const bed of site.beds) {
    p.add('redBrick', ringSlab(bed, grow(bed, -0.22), 0, 0.45));
    p.add('moss', slab(plan(grow(bed, -0.2)), 0, 0.38));
  }
  for (const line of site.benches) {
    const w = walk(line);
    const m = w.at(w.length / 2);
    const half = w.length / 2;
    p.add('moss', box(-half, half, 0.4, 0.5, -0.24, 0.24).applyMatrix4(m));
    for (const x of [-half + 0.3, 0, half - 0.3]) p.add('redBrick', box(x - 0.13, x + 0.13, 0, 0.4, -0.18, 0.18).applyMatrix4(m));
  }
  const at = ([e, n], deg = 0) => new THREE.Matrix4().makeRotationY((deg * Math.PI) / 180).setPosition(e, 0, -n);
  const put = (m, mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(m)));

  const cab = at(site.cabinet.at, site.cabinet.yaw);
  put(cab, 'terracotta', box(-0.5, 0.5, 0.1, 1.6, -0.35, 0.35));
  put(cab, 'darkMetal', box(-0.52, 0.52, 0.86, 0.93, -0.37, 0.37), box(-0.47, 0.47, 0, 0.1, -0.32, 0.32));
  put(cab, 'tin', box(-0.55, 0.55, 1.6, 1.68, -0.4, 0.4));

  const table = at(site.table.at, site.table.yaw);
  put(table, 'timber', box(-0.75, 0.75, 0.72, 0.77, -0.35, 0.35), ...[-0.7, 0.66].flatMap((x) => [-0.32, 0.28].map((z) => box(x, x + 0.04, 0, 0.72, z, z + 0.04))));

  for (const b of site.bins.blue) put(at(b), 'blueBin', box(-0.28, 0.28, 0.1, 1.0, -0.3, 0.3), box(-0.32, 0.32, 1.0, 1.1, -0.36, 0.34));
  for (const b of site.bins.yellow) put(at(b), 'yellowBin', box(-0.45, 0.45, 0.12, 1.05, -0.4, 0.4), box(-0.5, 0.5, 1.05, 1.15, -0.45, 0.45));
  for (const b of site.bins.basket) {
    const g = new THREE.CylinderGeometry(0.24, 0.17, 0.5, 12, 1);
    g.translate(0, 0.25, 0);
    put(at(b), 'barrier', g);
  }
  return p.build();
}

export function createHangoutGarden(materials) {
  const g = new THREE.Group();
  g.name = 'hangoutGarden';
  g.add(
    ...site.huts.map((h) => createHut(h, materials)),
    ...site.palms.map((t, i) => createPalm(t, materials, i + 3)),
    createKiosk(materials),
    createFurniture(materials),
  );
  return g;
}
