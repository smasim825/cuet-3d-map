import * as THREE from 'three';
import { buildings, canopy, incubator, paving, roads, water } from '../../data/campusLayout.js';
import { distanceToPath, footprint, inside } from '../../data/geo.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { instances, leafTexture, rng } from './kit.js';

const solids = [...buildings, ...incubator.wings].map(footprint);
const open = [...paving, ...water, ...incubator.planters].map((a) => a.outline);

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

/** Trees spread over the traced canopy areas; the same layout every time. */
export function createTrees(materials) {
  const r = rng(2024);
  const [trunks, crowns, tints] = [[], [], []];
  const o = new THREE.Object3D();
  for (const { outline, spacing } of canopy) {
    const [es, ns] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
    for (let e = Math.min(...es); e < Math.max(...es); e += spacing) {
      for (let n = Math.min(...ns); n < Math.max(...ns); n += spacing) {
        const p = [e + r() * spacing * 0.8, n + r() * spacing * 0.8];
        const size = (0.75 + r() * 0.5) * Math.min(1, spacing / 7.5);
        const shade = r();
        if (!inside(p, outline) || !clear(p)) continue;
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
      }
    }
  }
  const g = new THREE.Group();
  g.name = 'trees';
  const leaves = instances('crowns', crownGeometry(), new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 1 }), crowns);
  tints.forEach((c, i) => leaves.setColorAt(i, c));
  g.add(instances('trunks', new THREE.CylinderGeometry(0.16, 0.26, 1, 7), materials.timber, trunks), leaves);
  return g;
}
