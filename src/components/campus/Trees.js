import * as THREE from 'three';
import { adminBuilding, buildings, canopy, hangout, incubator, largeTrees, medicalCentre, paving, roads, rowTrees, water } from '../../data/campusLayout.js';
import { distanceToPath, footprint, inside } from '../../data/geo.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { instances, leafTexture, rng } from './kit.js';

const solids = [...buildings, ...incubator.wings, medicalCentre, adminBuilding, ...hangout.huts].map(footprint);
const open = [...paving, ...water, ...incubator.planters, medicalCentre.terrace, medicalCentre.ditch, medicalCentre.porch].map((a) => a.outline);

function clear(p) {
  if (roads.some((r) => distanceToPath(p, r.path) < Math.max(...r.path.map((q) => q[2])) / 2 + 1.3)) return false;
  if (open.some((o) => inside(p, o))) return false;
  return !solids.some((o) => inside(p, o) || distanceToPath(p, [...o, o[0]]) < 3);
}

/** A leafy lump: an icosphere pushed in and out. */
function crownGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 2);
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
  const addTree = (p, size, shade) => {
    const h = 5.2 * size;
    o.rotation.set(0, 0, 0);
    o.position.set(p[0], h / 2, -p[1]);
    o.scale.set(size, h, size);
    o.updateMatrix();
    trunks.push(o.matrix.clone());
    for (const [x, y, z, s] of [[0, 7.4, 0, 3.1], [-1.7, 6.1, 1, 2.3], [1.8, 6.3, -0.8, 2.4]]) {
      o.position.set(p[0] + x * size, y * size, -p[1] + z * size);
      o.rotation.set(shade * 3, shade * 6 + x, 0);
      o.scale.set(s * size, s * size * 0.86, s * size);
      o.updateMatrix();
      crowns.push(o.matrix.clone());
      tints.push(new THREE.Color().setHSL(0.25 + shade * 0.07, 0.45, 0.3 + ((shade * 7) % 1) * 0.12));
    }
  };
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
  const leaves = instances('crowns', crownGeometry(), new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 1 }), crowns);
  tints.forEach((c, i) => leaves.setColorAt(i, c));
  g.add(instances('trunks', new THREE.CylinderGeometry(0.16, 0.26, 1, 7), materials.timber, trunks), leaves);
  return g;
}
