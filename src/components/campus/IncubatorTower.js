import * as THREE from 'three';
import { incubator } from '../../data/campusLayout.js';
import { Part, box, profile, slab } from '../gateGeometry.js';
import { flat, grow, instances, place, sign } from './kit.js';

/*
 * The egg-shaped Incubation Building on its two-storey colonnaded podium.
 * Local origin: tower centre at ground level, +z = south, y in metres.
 */
const { tower: T, plaza: PLAZA } = incubator;
const PODIUM_TOP = PLAZA.level + 8;
const BELLY = 21; // height of the widest point
const FLOORS = 8;
const FLOOR = 3.35;

/** Radius of the egg at height y. */
function radiusAt(y) {
  const down = 20.6;
  const t = y < BELLY ? (BELLY - y) / down : (y - BELLY) / (T.height - BELLY);
  return T.radius * Math.sqrt(Math.max(0, 1 - t * t));
}

function shell(y0, y1, grown = 0, steps = 8) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const y = y0 + ((y1 - y0) * i) / steps;
    pts.push(new THREE.Vector2(Math.max(0.001, radiusAt(y) + grown), y));
  }
  return new THREE.LatheGeometry(pts, 72);
}

const drum = (r, y0, y1, open = false, seg = 72) => {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, open);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
};
const hoop = (r, y, thick = 0.035) => {
  const g = new THREE.TorusGeometry(r, thick, 5, 90);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  return g;
};

function createTower(materials) {
  const p = new Part('incubatorTower', materials);
  const g = p.group;
  p.add('white', shell(PODIUM_TOP, T.height, 0, 48));

  // eight glazed floors, then the glass crown under a white cap
  const bands = Array.from({ length: FLOORS }, (_, i) => [PODIUM_TOP + 0.5 + i * FLOOR, PODIUM_TOP + 2.35 + i * FLOOR]);
  const mullion = [];
  for (const [y0, y1] of [...bands, [36.6, 39.7]]) {
    p.add('glass', shell(y0, y1, 0.05));
    const n = Math.round((radiusAt(y0) * 2 * Math.PI) / 1.35);
    const [r0, r1] = [radiusAt(y0) + 0.07, radiusAt(y1) + 0.07];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const m = new THREE.Matrix4().makeRotationY(a)
        .multiply(new THREE.Matrix4().makeTranslation(0, (y0 + y1) / 2, (r0 + r1) / 2))
        .multiply(new THREE.Matrix4().makeRotationX(Math.atan2(r1 - r0, y1 - y0)))
        .multiply(new THREE.Matrix4().makeScale(1, Math.hypot(r1 - r0, y1 - y0), 1));
      mullion.push(m);
    }
    const mid = (y0 + y1) / 2;
    p.add('darkMetal', hoop(radiusAt(mid) + 0.06, mid, 0.025));
  }

  // podium: glazed drum behind two tiers of columns
  const R = T.podiumRadius;
  const L = PLAZA.level;
  p.add('white', drum(R - 2.4, L, PODIUM_TOP), drum(R, L + 3.7, L + 4.2), drum(R + 0.1, PODIUM_TOP - 0.55, PODIUM_TOP));
  p.add('darkGlass', drum(R - 2.35, L + 0.3, L + 3.1, true));
  p.add('glass', drum(R - 2.35, L + 4.9, PODIUM_TOP - 1.1, true));
  const columns = 26;
  const upright = [];
  for (let i = 0; i < columns; i++) {
    const a = ((i + 0.5) / columns) * Math.PI * 2;
    upright.push(new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, L + 3.7, R - 0.45)));
  }
  // railing round the podium roof
  p.add('steel', ...[0.35, 0.7, 1.05].map((h) => hoop(R - 0.1, PODIUM_TOP + h)));
  const posts = Array.from({ length: 60 }, (_, i) => new THREE.Matrix4().makeRotationY((i / 60) * Math.PI * 2)
    .multiply(new THREE.Matrix4().makeTranslation(0, PODIUM_TOP + 0.52, R - 0.1)));

  p.build();
  g.add(
    instances('mullions', new THREE.BoxGeometry(0.06, 1, 0.05), materials.darkMetal, mullion),
    instances('podiumColumns', new THREE.BoxGeometry(0.55, 7.4, 0.55), materials.white, upright),
    instances('railingPosts', new THREE.BoxGeometry(0.05, 1.05, 0.05), materials.steel, posts),
    createRearCore(materials),
  );
  return place(g, T.centre);
}

/**
 * 10-storey red-brick & white-grid elevator/service core attached to the
 * north-northwest (-z) backside of the egg tower, plus the small rear blue-roofed shed.
 */
function createRearCore(materials) {
  const core = new THREE.Group();
  core.name = 'incubatorRearCore';
  // Align opposite the portico (portico sits at yaw = 3.5 deg south of tower)
  core.rotation.y = (3.5 * Math.PI) / 180;

  const p = new Part('rearCoreBody', materials);
  const L = PLAZA.level;
  const topY = 36.2;
  const floors = 10;
  const fh = (topY - L) / floors;

  // Curved red-brick rear core footprint (projects out to z = -15.8 behind the egg)
  const corePts = [
    [-6.2, -9.2],
    [-6.2, -14.8],
    [-2.5, -15.8],
    [1.8, -15.6],
    [5.2, -13.6],
    [6.6, -10.2],
    [5.8, -7.8],
  ].map(([x, z]) => new THREE.Vector2(x, z));
  p.add('redBrick', slab(corePts, L, topY));

  // White structural frame: horizontal floor bands & vertical columns around the rear & curved sides
  for (let f = 0; f <= floors; f++) {
    const y = L + f * fh;
    const bandPts = corePts.map((v) => new THREE.Vector2(v.x * 1.02, v.y - 0.12));
    p.add('white', slab(bandPts, y - 0.14, y + 0.14));
  }

  const colSpots = [
    [-6.2, -10.5], [-6.2, -12.6], [-6.2, -14.8],
    [-4.3, -15.3], [-2.5, -15.8], [-0.4, -15.7],
    [1.8, -15.6], [3.6, -14.6], [5.2, -13.6], [6.1, -11.8],
  ];
  for (const [cx, cz] of colSpots) {
    p.add('white', box(cx - 0.22, cx + 0.22, L, topY + 0.2, cz - 0.22, cz + 0.22));
  }

  // Recessed windows & white sunshades on the curved east-rear bays and flat west-rear flank
  for (let f = 1; f < floors; f++) {
    const wy0 = L + f * fh + 0.55;
    const wy1 = wy0 + 1.35;
    // West flank windows
    for (const wz of [-11.5, -13.7]) {
      p.add('darkGlass', box(-6.32, -6.18, wy0, wy1, wz - 0.7, wz + 0.7));
      p.add('white', box(-6.48, -6.18, wy1, wy1 + 0.12, wz - 0.8, wz + 0.8));
    }
    // Rear & curved side bay windows
    for (const [wx, wz] of [[-1.4, -15.85], [0.7, -15.75], [2.7, -15.15], [4.4, -14.15]]) {
      p.add('darkGlass', box(wx - 0.65, wx + 0.65, wy0, wy1, wz - 0.18, wz + 0.18));
      p.add('white', box(wx - 0.75, wx + 0.75, wy1, wy1 + 0.12, wz - 0.35, wz + 0.05));
    }
  }

  // Pink-striped terrace cap at topY & curved-edge concrete elevator penthouse centered on the rear core
  p.add('plaza', slab(corePts, topY, topY + 0.18));
  const pentPts = [
    [-4.3, -10.2],
    [-4.3, -15.1],
    [-2.3, -15.7],
    [1.3, -15.5],
    [1.3, -10.2],
  ].map(([x, z]) => new THREE.Vector2(x, z));
  p.add('greyRender', slab(pentPts, topY + 0.18, topY + 3.2));
  const pentCap = pentPts.map((v) => new THREE.Vector2(v.x * 1.03, v.y - 0.12));
  p.add('white', slab(pentCap, topY + 3.15, topY + 3.45));
  // Doorway recess on the right side of the penthouse opening onto the terrace
  p.add('darkGlass', box(1.26, 1.38, topY + 0.2, topY + 2.2, -13.1, -11.9));

  // Small blue-roofed utility shed & concrete pad behind the core on the ground
  p.add('white', box(-4.5, 0.5, 0, 2.7, -23.5, -19.8));
  p.add('blueTin', box(-4.8, 0.8, 2.7, 3.1, -23.8, -19.5));
  p.add('concrete', box(2.5, 6.8, 0, 0.08, -24.5, -20.5));

  core.add(p.build());
  return core;
}

/** Entrance canopy: white panelled nose, blue sheet roof and sides, thin columns. */
function createPortico(materials) {
  const { centre, width, depth, yaw } = incubator.portico;
  const p = new Part('portico', materials);
  const L = PLAZA.level;
  const d = depth / 2;
  // section through the canopy, front (south) = -u; turned to run across the width
  const v = (pts) => pts.map(([u, y]) => new THREE.Vector2(u, y));
  const across = (geo) => geo.rotateY(Math.PI / 2);
  const nose = [[-d, 5.0], [-d, 5.75], [-d + 0.25, 6.2], [-d + 0.75, 6.5], [d, 6.75], [d, 5.4]];
  p.add('white', across(profile(v(nose.map(([u, y]) => [u, y + L])), width / 2, -width / 2)));
  p.add('blueTin',
    across(profile(v([[-d + 0.75, 6.52], [d, 6.77], [d, 6.85], [-d + 0.75, 6.6]].map(([u, y]) => [u, y + L])), width / 2 + 0.1, -width / 2 - 0.1)),
    across(profile(v([[-d + 1.2, 5.12], [-d + 1.2, 6.5], [d, 6.75], [d, 5.4]].map(([u, y]) => [u, y + L])), -width / 2 + 0.02, -width / 2 - 0.05)));
  for (const x of [-width / 2 + 0.3, -1.7, 1.7, width / 2 - 0.3]) {
    for (const z of [d - 0.4, 0.4]) {
      const c = new THREE.CylinderGeometry(0.09, 0.09, 5.3, 12);
      c.translate(x, L + 2.65, z);
      p.add('white', c);
    }
  }
  const g = p.build();
  const s = sign(4.4, 0.75, null, [{ text: 'ইনকিউবেশন ভবন', size: 0.72, y: 0.55, color: '#8b9096', weight: 700 }]);
  s.position.set(0, L + 5.42, d + 0.02);
  g.add(s);
  return place(g, centre, yaw);
}

/** Raised brick plaza round the tower, and the wide flight of steps up to it. */
function createPlaza(materials) {
  const p = new Part('plaza', materials);
  const [e, n] = PLAZA.centre;
  const ring = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return [e + PLAZA.radius * Math.cos(a), n + PLAZA.radius * Math.sin(a)];
  });
  const landing = incubator.landing;
  p.add('plaza', flat(ring, PLAZA.level, PLAZA.level), flat(landing, PLAZA.level, PLAZA.level));
  p.add('redBrick', flat(grow(ring, 0.05), PLAZA.level - 0.1, PLAZA.level - 0.1));
  const g = p.build();

  const { centre, width, depth, yaw } = incubator.steps;
  const s = new Part('steps', materials);
  const risers = 8;
  for (let i = 0; i < risers; i++) {
    s.add('greyRender', box(-width / 2, width / 2, (i * PLAZA.level) / risers, ((i + 1) * PLAZA.level) / risers,
      -depth / 2 - 0.4, depth / 2 - (i * depth) / risers));
  }
  g.add(place(s.build(), centre, yaw));

  // sloping drive from the court up to the plaza, west of the planter
  const ramp = new Part('ramp', materials);
  const [z0, z1, h] = [-61, -75.5, PLAZA.level];
  ramp.add('concrete', slab([[181.8, z0], [184.8, z0], [187.2, z1], [184.2, z1]].map(([x, z]) => new THREE.Vector2(x, z)), 0, 1));
  const geo = ramp.bins.concrete[0];
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.5) pos.setY(i, 0.06 + ((pos.getZ(i) - z0) / (z1 - z0)) * h);
  }
  geo.computeVertexNormals();
  g.add(ramp.build());
  return g;
}

export function createIncubatorTower(materials) {
  const g = new THREE.Group();
  g.name = 'incubationBuilding';
  g.add(createPlaza(materials), createTower(materials), createPortico(materials));
  return g;
}

