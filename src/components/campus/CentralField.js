import * as THREE from 'three';
import { field as site, paving } from '../../data/campusLayout.js';
import { Part, box, rod, slab } from '../gateGeometry.js';
import { flat, instances, move, plan, ringSlab, rng, run, walk } from './kit.js';

/* Tour folder 07: lawn, basketball court, Goal Chattar and its street furniture. */

const circle = ([e, n], r, k = 56) => Array.from({ length: k }, (_, i) => [e + r * Math.cos((i / k) * 2 * Math.PI), n + r * Math.sin((i / k) * 2 * Math.PI)]);

function drum([e, n], r0, r1, y0, y1, k = 40) {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, k);
  g.translate(e, (y0 + y1) / 2, -n);
  return g;
}

function createCourt(materials) {
  const p = new Part('basketballCourt', materials);
  const [sw, se, ne, nw] = paving.find((a) => a.id === 'court').outline;
  // painted lines: border, halfway line, centre circle
  const at = (u, v) => [0, 1].map((k) => (sw[k] * (1 - u) + se[k] * u) * (1 - v) + (nw[k] * (1 - u) + ne[k] * u) * v);
  const y = [0.06, 0.068];
  const lines = [[at(0.06, 0.05), at(0.94, 0.05), at(0.94, 0.95), at(0.06, 0.95), at(0.06, 0.05)], [at(0.06, 0.5), at(0.94, 0.5)]];
  for (const l of lines) p.add('white', ...run(l, ...y, -0.03, 0.03));
  p.add('white', ringSlab(circle(at(0.5, 0.5), 1.8, 32), circle(at(0.5, 0.5), 1.74, 32), ...y));

  for (const [e, n, facing] of site.hoops.at) {
    const m = new THREE.Matrix4().makeRotationY((facing * Math.PI) / 180).setPosition(e, 0, -n);
    const put = (mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(m)));
    put('white', rod([0, 0, 0], [0, 2.9, 0], 0.08), rod([0, 2.85, 0], [1.4, 3.05, 0], 0.06), rod([0, 1.9, 0], [1.4, 2.9, 0], 0.04));
    put('white', box(1.4, 1.45, 2.8, 3.85, -0.9, 0.9));
    const ring = new THREE.TorusGeometry(0.23, 0.015, 6, 20).rotateX(Math.PI / 2);
    put('barrier', ring.translate(1.72, 3.05, 0), box(1.45, 1.46, 3.0, 3.4, -0.3, -0.26), box(1.45, 1.46, 3.0, 3.4, 0.26, 0.3));
  }
  for (const [e, n] of site.floodlights.at) {
    p.add('greyRender', drum([e, n], 0.11, 0.07, 0, 9.5, 8));
    p.add('darkMetal', box(e - 0.6, e + 0.6, 9.3, 9.5, -n - 0.06, -n + 0.06));
  }
  for (const [e, n] of site.netPosts.at) p.add('white', box(e - 0.07, e + 0.07, 0, 2.5, -n - 0.07, -n + 0.07));
  // low white walls with hand-painted Bangla lines; the wording is not legible enough to copy
  for (const path of site.textWalls.paths) p.add('white', ...run(path, 0, 1.0, -0.1, 0.1));
  p.add('paleRender', ...[0, 1, 2].map((i) => {
    const [a, b, c, d] = site.tscSteps.outline;
    return slab(plan([[a[0], a[1] + i * 0.8], [b[0], b[1] + i * 0.8], c, d]), i * 0.16, (i + 1) * 0.16);
  }));
  return p.build();
}

/** Limbs of a statue: tapered rods with round joints. */
function figure(p, put, { x, lean = 0, arms, stride = 0.28, skirt = false }) {
  const H = 1.0;
  const hip = [x + lean * 0.4, 1.25, 0];
  const neck = [x + lean, 2.15, 0.05];
  const limb = (a, b, r) => put(rod(a, b, r));
  const ball = (c, r) => put(new THREE.SphereGeometry(r, 12, 9).translate(...c));
  if (skirt) put(new THREE.CylinderGeometry(0.2, 0.36, 1.25, 12).translate(x + lean * 0.2, 0.62, 0));
  else {
    for (const s of [-1, 1]) {
      const foot = [x + s * stride, 0.05, s * 0.2];
      const knee = [x + s * stride * 0.7 + 0.03, 0.66, s * 0.1 + 0.12];
      limb(foot, knee, 0.085);
      limb(knee, hip, 0.115);
      ball(knee, 0.1);
      put(box(foot[0] - 0.08, foot[0] + 0.08, 0, 0.1, foot[2] - 0.08, foot[2] + 0.22));
    }
  }
  const torso = new THREE.CylinderGeometry(0.26, 0.19, 0.95, 12).scale(1, 1, 0.68);
  put(torso.applyMatrix4(new THREE.Matrix4().makeRotationZ(-lean * 0.6)).translate(x + lean * 0.7, 1.68, 0.02));
  ball(hip, 0.2);
  ball([neck[0], neck[1] + 0.27 * H, neck[2] + 0.03], 0.165);
  put(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 8).translate(neck[0], neck[1] + 0.05, neck[2]));
  arms.forEach(([elbow, hand], i) => {
    const shoulder = [neck[0] + (i ? 0.25 : -0.25), 2.05, 0.03];
    const E = [x + elbow[0], elbow[1], elbow[2]];
    const F = [x + hand[0], hand[1], hand[2]];
    ball(shoulder, 0.11);
    limb(shoulder, E, 0.075);
    ball(E, 0.075);
    limb(E, F, 0.06);
    ball(F, 0.075);
  });
}

/** Brick-kerbed island, hedge, relief drum with stone cap, and three figures. */
function createRoundabout(materials) {
  const { centre, radius, sculpture } = site.roundabout;
  const p = new Part('goalChattar', materials);
  p.add('redBrick', ringSlab(circle(centre, radius), circle(centre, radius - 0.35), 0, 0.42));
  p.add('redPaint', ringSlab(circle(centre, radius + 0.03), circle(centre, radius - 0.38), 0.42, 0.5));
  p.add('lawn', slab(plan(circle(centre, radius - 0.34)), 0.1, 0.36));
  p.add('terracotta', drum(centre, 1.9, 1.95, 0.3, 2.0));
  p.add('stone', drum(centre, 2.15, 2.2, 2.0, 2.28), drum(centre, 1.6, 1.6, 2.28, 2.62));

  const m = new THREE.Matrix4().makeRotationY((sculpture.yaw * Math.PI) / 180).setPosition(centre[0], 2.6, -centre[1]);
  const put = (g) => p.add('figure', g.applyMatrix4(m));
  figure(p, put, { x: -0.85, lean: -0.12, stride: 0.34, arms: [[[-0.75, 1.95, 0.15], [-1.25, 2.0, 0.25]], [[0.2, 1.55, 0.3], [-0.3, 1.6, 0.45]]] });
  figure(p, put, { x: 0, lean: 0.03, stride: 0.3, arms: [[[-0.5, 1.75, 0.3], [-0.85, 2.0, 0.5]], [[0.5, 1.6, 0.1], [0.32, 1.25, 0.35]]] });
  figure(p, put, { x: 0.9, lean: 0.05, skirt: true, arms: [[[-0.35, 1.6, 0.25], [-0.45, 1.3, 0.35]], [[0.42, 2.5, 0], [0.22, 2.95, 0]]] });
  // the banner that arcs from the raised hand over the middle figure
  const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.12, 2.95, -0.05), new THREE.Vector3(0.6, 3.5, -0.2), new THREE.Vector3(-0.1, 2.5, -0.3)).getPoints(10);
  for (let i = 0; i < 10; i++) {
    const [a, b] = [arc[i], arc[i + 1]];
    const s = new THREE.Shape([new THREE.Vector2(a.x, a.y), new THREE.Vector2(b.x, b.y), new THREE.Vector2(b.x - 0.1, b.y - 0.45), new THREE.Vector2(a.x - 0.1, a.y - 0.45)]);
    put(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, a.z));
  }
  return p.build();
}

/** Clipped hedge ring, and the round bushes along the median. */
function createHedges(materials) {
  const r = rng(77);
  const lump = new THREE.IcosahedronGeometry(1, 2);
  const o = new THREE.Object3D();
  const at = (e, n, y, w, h) => {
    o.position.set(e, y, -n);
    o.rotation.y = r() * 6;
    o.scale.set(w, h, w);
    o.updateMatrix();
    return o.matrix.clone();
  };
  const list = [];
  const { centre: [ce, cn], radius } = site.roundabout;
  for (const [d, k] of [[radius - 1.15, 34], [radius - 2.1, 28], [radius - 3.1, 20]]) {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      list.push(at(ce + Math.cos(a) * d, cn + Math.sin(a) * d, 0.55, 0.72 + r() * 0.15, 0.5 + r() * 0.12));
    }
  }
  const stems = [];
  const line = walk(site.medianShrubs.path);
  for (let s = 2; s < line.length; s += site.medianShrubs.spacing) {
    const q = new THREE.Vector3().setFromMatrixPosition(line.at(s));
    const k = 0.75 + r() * 0.3;
    list.push(at(q.x, -q.z, 1.35 * k + 0.2, 0.95 * k, 0.75 * k));
    stems.push(new THREE.Matrix4().makeScale(1, 1.2, 1).setPosition(q.x, 0.6, q.z));
  }
  const g = new THREE.Group();
  g.name = 'hedges';
  g.add(instances('hedge', lump, materials.hedge, list), instances('hedgeStems', new THREE.CylinderGeometry(0.05, 0.07, 1, 6), materials.timber, stems));
  return g;
}

/** Black lamp posts with a glazed lantern. */
function createLamps(materials) {
  const post = [[0.1, 0.12, 0, 0.5], [0.05, 0.06, 0.5, 3.0], [0.12, 0.05, 3.0, 3.1], [0.03, 0.17, 3.48, 3.66]];
  const p = new Part('lamp', materials);
  for (const [top, bottom, y0, y1] of post) p.add('darkMetal', new THREE.CylinderGeometry(top, bottom, y1 - y0, 8).translate(0, (y0 + y1) / 2, 0));
  p.add('paleRender', new THREE.CylinderGeometry(0.14, 0.1, 0.38, 6).translate(0, 3.29, 0));
  const g = new THREE.Group();
  g.name = 'lampPosts';
  const spots = site.lamps.at.map(([e, n]) => move(e, 0, -n));
  for (const m of p.build().children) g.add(instances(m.name, m.geometry, m.material, spots));
  return g;
}

function createStreet(materials) {
  const p = new Part('fieldStreet', materials);
  for (const [e, n] of site.medianPoles.at) {
    p.add('greyRender', drum([e, n], 0.17, 0.11, 0, 9.5, 8), box(e - 1, e + 1, 8.6, 8.7, -n - 0.05, -n + 0.05), box(e - 0.7, e + 0.7, 7.7, 7.8, -n - 0.05, -n + 0.05));
  }
  for (const [e, n] of site.bins.blue) p.add('blueBin', box(e - 0.28, e + 0.28, 0.1, 1.0, -n - 0.3, -n + 0.3), box(e - 0.32, e + 0.32, 1.0, 1.1, -n - 0.35, -n + 0.35));
  // red kerb round the south tip of the island between the carriageways
  p.add('redPaint', ...run([[-4.6, 187], [-4.2, 193], [-1.8, 197], [0, 193], [0.5, 187]], 0, 0.22, -0.1, 0.1));
  p.add('lawn', flat([[-4.5, 187], [0.4, 187], [0, 193], [-1.8, 196.9], [-4.2, 193]], 0.04));
  return p.build();
}

export function createCentralField(materials) {
  const g = new THREE.Group();
  g.name = 'centralField';
  g.add(createCourt(materials), createRoundabout(materials), createHedges(materials), createLamps(materials), createStreet(materials));
  return g;
}
