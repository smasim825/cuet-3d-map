import * as THREE from 'three';
import { coveredWalkway as site } from '../../data/campusLayout.js';
import { Part, box, rod, slab } from '../gateGeometry.js';
import { grow, instances, outlineOf, plan, rng, run, walk } from './kit.js';

/*
 * White colonnade that climbs from Academic Road (tour folder 08). On site the
 * stair rises about a storey; the scene's ground is flat and visitors walk at a
 * fixed eye height, so the climb is reduced to five low steps.
 */
const STEPS = 5;
const RISE = 0.13;

function colonnade(p, path, width, y0, climb) {
  const w = walk(path);
  const put = (s, mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(w.at(s))));
  const half = width / 2;
  const bay = w.length / Math.round(w.length / 2.35);
  const floorAt = (s) => y0 + (climb ? Math.min(STEPS, Math.max(0, Math.floor((s - 3) / 1.5) + 1)) * RISE : 0);
  // brick treads with concrete nosings
  if (climb) {
    for (let i = 0; i <= STEPS; i++) {
      const [a, b] = [i ? 3 + (i - 1) * 1.5 : 0, i === STEPS ? w.length : 3 + i * 1.5];
      put(a + 1e-3, 'brickRoad', box(0.25, b - a, 0, y0 + i * RISE, -half, half));
      put(a + 1e-3, 'concrete', box(0, 0.26, 0, y0 + i * RISE + 0.005, -half, half));
    }
  } else put(1e-3, 'brickRoad', box(0, w.length, 0, y0, -half, half));
  for (let s = 0.25; s < w.length + 0.1; s += bay) {
    const t = Math.min(s, w.length - 0.2);
    for (const z of [-half + 0.18, half - 0.18]) {
      const y = floorAt(t);
      put(t, 'white', new THREE.CylinderGeometry(0.095, 0.095, 3.3 + RISE * STEPS - y + 0.1, 12).translate(0, (3.4 + RISE * STEPS + y) / 2, z));
      put(t, 'darkMetal', new THREE.CylinderGeometry(0.105, 0.105, 0.28, 12).translate(0, y + 0.14, z));
    }
    put(t, 'white', box(-0.1, 0.1, 3.2 + RISE * STEPS, 3.42 + RISE * STEPS, -half, half));
    if (t + bay / 2 < w.length) put(t + bay / 2, 'lampGlass', new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14).translate(0, 3.38 + RISE * STEPS, 0));
  }
  const roof = 3.4 + RISE * STEPS;
  put(1e-3, 'white', box(-0.7, w.length + 0.5, roof, roof + 0.14, -half - 0.55, half + 0.55));
  put(1e-3, 'roof', box(-0.72, w.length + 0.52, roof + 0.14, roof + 0.2, -half - 0.57, half + 0.57));
}

export function createCoveredWalkway(materials) {
  const p = new Part('coveredWalkway', materials);
  colonnade(p, site.path, site.width, 0.12, true);
  colonnade(p, site.branch, site.branchWidth, 0.12 + STEPS * RISE, false);

  // sitting shelter west of the stair: slab roof, columns, bench built into a low wall
  const o = outlineOf(site.shelter);
  p.add('brickRoad', slab(plan(o), 0, 0.2));
  const roof = 3.4 + RISE * STEPS;
  p.add('white', slab(plan(grow(o, 0.5)), roof - 0.02, roof + 0.12));
  p.add('roof', slab(plan(grow(o, 0.52)), roof + 0.12, roof + 0.18));
  for (const [e, n] of grow(o, -0.25)) p.add('white', new THREE.CylinderGeometry(0.095, 0.095, roof, 12).translate(e, roof / 2, -n));
  const [sw, , ne, nw] = o;
  p.add('cream', ...run([sw, nw, ne], 0.2, 1.05, -0.1, 0.1));
  p.add('cream', ...run([[sw[0] + 0.45, sw[1] + 0.4], [nw[0] + 0.45, nw[1] - 0.45], [ne[0] - 0.4, ne[1] - 0.45]], 0.58, 0.66, -0.24, 0.24));

  // roadside planters and rail
  for (const path of [site.roadWallWest, site.roadWallEast]) {
    p.add('redBrick', ...run(path, 0, 0.62, -0.16, 0.16));
    const w = walk(path);
    for (let s = 0.2; s < w.length; s += 2.2) {
      const q = new THREE.Vector3().setFromMatrixPosition(w.at(s));
      const r = new THREE.Vector3().setFromMatrixPosition(w.at(Math.min(w.length, s + 2.2)));
      p.add('steel', rod([q.x, 0.62, q.z], [q.x, 0.95, q.z], 0.02), rod([q.x, 0.95, q.z], [r.x, 0.95, r.z], 0.022));
    }
  }
  // drain grating across the foot of the stair
  p.add('darkMetal', ...run([[site.path[0][0] - 2.1, site.path[0][1] - 0.5], [site.path[0][0] + 2.1, site.path[0][1] - 0.5]], 0.1, 0.12, -0.2, 0.2));

  const g = new THREE.Group();
  g.name = 'coveredWalkwayGroup';
  g.add(p.build());

  // date palm at the corner of the shelter
  const palm = new Part('datePalm', materials);
  const [e, n] = site.palm;
  palm.add('timber', new THREE.CylinderGeometry(0.2, 0.3, 6.4, 10).translate(e, 3.2, -n));
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    const lift = 0.9 - (i / 18) * 1.5;
    let prev = [e, 6.3, -n];
    for (let k = 1; k <= 4; k++) {
      const d = k * 0.62;
      const next = [e + Math.cos(a) * d, 6.3 + lift * d - 0.16 * d * d, -n + Math.sin(a) * d];
      const [px, pz] = [-Math.sin(a) * 0.3, Math.cos(a) * 0.3];
      const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([...prev, next[0] + px, next[1] - 0.16, next[2] + pz, ...next, ...prev, ...next, next[0] - px, next[1] - 0.16, next[2] - pz], 3));
      tri.computeVertexNormals();
      palm.add('frond', tri);
      prev = next;
    }
  }
  g.add(palm.build());

  const r = rng(808);
  const hedge = [];
  for (const path of [site.roadWallWest, site.roadWallEast]) {
    const w = walk(path);
    for (let s = 0.6; s < w.length; s += 1) hedge.push(w.at(s).multiply(new THREE.Matrix4().makeTranslation(0, 0.55, -1)).multiply(new THREE.Matrix4().makeScale(0.75, 0.5 + r() * 0.3, 0.7)));
  }
  g.add(instances('walkwayHedge', new THREE.IcosahedronGeometry(1, 1), materials.hedge, hedge));
  return g;
}
