import * as THREE from 'three';
import {
  academicBuildings, academicRoad, adminBuilding, buildings, canopy, constructionSite, coveredWalkway, cseTower, gymnasium, hallFrontage, halls, hangout,
  incubator, largeTrees, medicalCentre, northCanopy, northContext, northLargeTrees, northRowTrees, paving, roads, rowTrees, tsc, water,
} from '../../data/campusLayout.js';
import { distanceToPath, footprint, inside } from '../../data/geo.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { circle } from './Blocks.js';
import { createFoliageMaterial, instances, rng } from './kit.js';

const solids = [
  ...[...buildings, ...incubator.wings, medicalCentre, adminBuilding, ...hangout.huts].map(footprint),
  ...[...academicBuildings, ...halls, ...northContext, cseTower, gymnasium, { round: tsc.drum }].flatMap((b) => (b.hall ? [b.hall, b.foyer, b.porch] : [b.round ? circle(b.round.centre, b.round.radius, 20) : b.outline])),
  tsc.west, tsc.east, tsc.pergola, coveredWalkway.shelter.outline, constructionSite.frame, constructionSite.deck, circle(academicRoad.booth.at, 2.4, 12),
];
// walls and roofed paths that trees must keep off: [path, clearance]
const lines = [
  [coveredWalkway.path, 3.4], [coveredWalkway.branch, 2.9], [academicRoad.bankWall, 1],
  ...[...Object.values(hallFrontage.sufiaKamal), ...Object.values(hallFrontage.shamshenNahar)].filter(Array.isArray).map((l) => [l, 2.2]),
];
const open = [...paving, ...water, ...incubator.planters, medicalCentre.terrace, medicalCentre.ditch, medicalCentre.porch].map((a) => a.outline);

function clear(p) {
  if (roads.some((r) => distanceToPath(p, r.path) < Math.max(...r.path.map((q) => q[2])) / 2 + 1.3)) return false;
  if (open.some((o) => inside(p, o))) return false;
  if (lines.some(([path, gap]) => distanceToPath(p, path) < gap)) return false;
  return !solids.some((o) => inside(p, o) || distanceToPath(p, [...o, o[0]]) < 3);
}

/** A leafy lump: an icosphere pushed in and out. */
function crownGeometry(detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.13 * Math.sin(7 * x + 3 * y) * Math.cos(6 * z - 4 * y) + 0.07 * Math.sin(13 * (x + z));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  // share vertices for the normals only, so light rolls smoothly over the lumps
  const bare = g.clone();
  bare.deleteAttribute('uv');
  bare.deleteAttribute('normal');
  const smooth = mergeVertices(bare, 1e-3);
  smooth.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const j = smooth.index.getX(i);
    n.setXYZ(i, smooth.attributes.normal.getX(j), smooth.attributes.normal.getY(j), smooth.attributes.normal.getZ(j));
  }
  return g;
}

// Crowns become simpler with distance, at sizes where the outline barely changes.
const CELL = 100; // metres; each square of trees is skipped when out of view
let NEAR = 230;
let FAR = 480;
let treeLodDirty = true;
const lastTreeCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);

/** Lets graphics quality presets move the crown detail distances. */
export function setTreeLodDistances(near, far) {
  NEAR = near;
  FAR = far;
  treeLodDirty = true;
}

/*
 * Tree shapes. Each tree keeps its traced position and size; its shape is picked
 * from its position, so the layout stays the same on every load.
 * lumps: [x, y, z, radius] per unit of size; trunk: height per unit of size.
 */
const ARCHETYPES = [
  { weight: 0.4, trunk: 5.2, hue: 0, flat: 0.86, lumps: [[0, 7.4, 0, 3.1], [-1.7, 6.1, 1, 2.3], [1.8, 6.3, -0.8, 2.4]] }, // round broadleaf
  { weight: 0.2, trunk: 6.4, hue: -0.015, flat: 1.05, lumps: [[0, 9.6, 0, 2.2], [0.3, 7.8, 0.2, 2.6], [-0.2, 6.2, -0.3, 2.4]] }, // tall ovoid
  { weight: 0.25, trunk: 4.6, hue: 0.02, flat: 0.7, lumps: [[0, 6.6, 0, 3.4], [-2.4, 6.0, 1.2, 2.5], [2.5, 6.1, -1.0, 2.6], [0.4, 6.4, 2.4, 2.2]] }, // wide and flat
  { weight: 0.15, trunk: 4.0, hue: 0.035, flat: 0.92, lumps: [[0, 5.6, 0, 2.4], [-1.1, 4.9, 0.6, 1.8], [1.1, 5.0, -0.6, 1.8]] }, // compact
];
const hash2 = (e, n) => {
  const s = Math.sin(e * 12.9898 + n * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
function archetypeAt(p) {
  let h = hash2(p[0], p[1]);
  for (const a of ARCHETYPES) {
    if (h < a.weight) return a;
    h -= a.weight;
  }
  return ARCHETYPES[0];
}

/** One tree: a trunk and a few crown lumps, shaped by its archetype. */
function placeTree(o, p, size, shade, trunks, crowns, tints) {
  const a = archetypeAt(p);
  const vary = hash2(p[1] + 3.1, p[0] - 7.7);
  const h = a.trunk * size;
  o.rotation.set(0, 0, 0);
  o.position.set(p[0], h / 2, -p[1]);
  o.scale.set(size, h, size);
  o.updateMatrix();
  trunks.push(o.matrix.clone());
  a.lumps.forEach(([x, y, z, s], i) => {
    o.position.set(p[0] + x * size, y * size, -p[1] + z * size);
    o.rotation.set(shade * 3, shade * 6 + x, 0);
    o.scale.set(s * size, s * size * a.flat, s * size);
    o.updateMatrix();
    crowns.push(o.matrix.clone());
    // the top lump catches more sun; each tree has its own green
    tints.push(new THREE.Color().setHSL(0.25 + shade * 0.07 + a.hue, 0.4 + vary * 0.12, 0.28 + ((shade * 7) % 1) * 0.12 + (i === 0 ? 0.025 : 0)));
  });
}
const MARGIN = 12; // keeps a crown from flickering between two shapes
const woods = [];
let shapes;

/** Adds trees as instanced squares. `finest` is the crown detail close up. */
function addWood(g, name, trunkGeometry, timber, leaf, finest, trunks, crowns, tints) {
  shapes ??= [0, 1, 2].map(crownGeometry);
  const cells = new Map();
  const cellOf = ({ elements: e }) => {
    const key = `${Math.floor(e[12] / CELL)},${Math.floor(e[14] / CELL)}`;
    if (!cells.has(key)) cells.set(key, { trunks: [], crowns: [], tints: [] });
    return cells.get(key);
  };
  trunks.forEach((m) => cellOf(m).trunks.push(m));
  crowns.forEach((m, i) => {
    const cell = cellOf(m);
    cell.crowns.push(m);
    cell.tints.push(tints[i]);
  });
  for (const [key, cell] of cells) {
    if (cell.trunks.length) g.add(instances(`${name}:trunks:${key}`, trunkGeometry, timber, cell.trunks));
    if (!cell.crowns.length) continue;
    const leaves = instances(`${name}:crowns:${key}`, shapes[finest], leaf, cell.crowns);
    cell.tints.forEach((c, i) => leaves.setColorAt(i, c));
    leaves.computeBoundingSphere();
    woods.push({ leaves, finest, level: finest });
    g.add(leaves);
  }
}

/** Picks the crown shape of each square of trees; gated by camera movement. */
export function updateTreeDetail(camera) {
  if (!treeLodDirty && camera.position.distanceToSquared(lastTreeCamPos) < 16) return;
  treeLodDirty = false;
  lastTreeCamPos.copy(camera.position);
  for (const wood of woods) {
    const { center, radius } = wood.leaves.boundingSphere;
    const d = camera.position.distanceTo(center) - radius;
    const pick = (away) => (away < NEAR ? 2 : away < FAR ? 1 : 0);
    let level = Math.min(wood.finest, pick(d));
    if (level > wood.level) level = Math.max(wood.level, Math.min(wood.finest, pick(d + MARGIN)));
    if (level === wood.level) continue;
    wood.level = level;
    wood.leaves.geometry = shapes[level];
  }
}

/** One tapering limb between two scene points, as a scaled trunk. */
function limb(a, b, radius) {
  const d = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), turn, new THREE.Vector3(radius / 0.21, d.length(), radius / 0.21));
}

/** Rain tree: short stout trunk, long rising limbs and a wide flat crown. */
function addSpreadingTree({ trunk, crown, radius, height }, r, trunks, crowns, tints) {
  const at = ([e, n], y) => new THREE.Vector3(e, y, -n);
  const fork = at(trunk, height * 0.24);
  trunks.push(limb(at(trunk, 0), fork, 0.5));
  const o = new THREE.Object3D();
  const lump = (e, n, y, s) => {
    o.position.set(e, y, -n);
    o.rotation.set(0, r() * 6, 0);
    o.scale.set(s, s * 0.42, s);
    o.updateMatrix();
    crowns.push(o.matrix.clone());
    tints.push(new THREE.Color().setHSL(0.26 + r() * 0.04, 0.45, 0.28 + r() * 0.1));
  };
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.5;
    const end = [crown[0] + Math.cos(a) * radius * 0.62, crown[1] + Math.sin(a) * radius * 0.62];
    const knee = at([trunk[0] * 0.55 + end[0] * 0.45, trunk[1] * 0.55 + end[1] * 0.45], height * 0.55);
    trunks.push(limb(fork, knee, 0.24), limb(knee, at(end, height * 0.8), 0.13));
  }
  // sunflower spacing fills the disc evenly
  for (let i = 0; i < 30; i++) {
    const d = Math.sqrt((i + 0.5) / 30);
    const a = i * 2.39996;
    lump(crown[0] + Math.cos(a) * d * radius * 0.84, crown[1] + Math.sin(a) * d * radius * 0.84, height * (0.95 - 0.22 * d * d) + r() * 0.5, radius * (0.24 + r() * 0.07));
  }
}

/** Trees spread over the traced canopy areas; the same layout every time. */
export function createTrees(materials) {
  const r = rng(2024);
  const [trunks, crowns, tints] = [[], [], []];
  const o = new THREE.Object3D();
  const addTree = (p, size, shade) => placeTree(o, p, size, shade, trunks, crowns, tints);
  for (const { outline, spacing } of canopy) {
    const [es, ns] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
    for (let e = Math.min(...es); e < Math.max(...es); e += spacing) {
      for (let n = Math.min(...ns); n < Math.max(...ns); n += spacing) {
        const p = [e + r() * spacing * 0.8, n + r() * spacing * 0.8];
        const size = (0.75 + r() * 0.5) * Math.min(1, spacing / 7.5);
        const shade = r();
        if (!inside(p, outline) || !clear(p)) continue;
        addTree(p, size, shade);
      }
    }
  }
  for (const [e, n, size] of rowTrees.at) addTree([e, n], size, r());
  for (const t of largeTrees) addSpreadingTree(t, r, trunks, crowns, tints);

  const g = new THREE.Group();
  g.name = 'trees';
  addWood(g, 'south', new THREE.CylinderGeometry(0.16, 0.26, 1, 7), materials.timber, createFoliageMaterial(), 2, trunks, crowns, tints);
  return g;
}

/**
 * Trees of the north and east campus. The woods have coarser crowns than the
 * single trees along the roads.
 */
export function createNorthTrees(materials) {
  const g = new THREE.Group();
  g.name = 'northTrees';
  const trunk = new THREE.CylinderGeometry(0.16, 0.26, 1, 6);
  const leaf = createFoliageMaterial();
  const o = new THREE.Object3D();
  const emit = (name, detail, ...lists) => addWood(g, name, trunk, materials.timber, leaf, detail, ...lists);
  const tree = (p, size, shade, trunks, crowns, tints) => placeTree(o, p, size, shade, trunks, crowns, tints);
  const canopyLists = [[], [], []];
  northCanopy.forEach(({ outline, spacing }, k) => {
    const r = rng(4000 + k * 37);
    const [es, ns] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
    for (let e = Math.min(...es); e < Math.max(...es); e += spacing) {
      for (let n = Math.min(...ns); n < Math.max(...ns); n += spacing) {
        const p = [e + r() * spacing * 0.8, n + r() * spacing * 0.8];
        const size = (0.8 + r() * 0.5) * Math.min(1.5, spacing / 7.5);
        const shade = r();
        if (inside(p, outline) && clear(p)) tree(p, size, shade, ...canopyLists);
      }
    }
  });
  emit('north', 1, ...canopyLists);
  const r = rng(4999);
  const lists = [[], [], []];
  for (const [e, n, size] of northRowTrees.at) tree([e, n], size, r(), ...lists);
  for (const t of northLargeTrees) addSpreadingTree(t, r, ...lists);
  emit('northSpecimens', 2, ...lists);
  return g;
}
