import * as THREE from 'three';
import { CELL, GRID, campusHeight, gridHeight } from '../data/ground.js';

/*
 * Lifts finished models from flat ground onto the campus terrain, once.
 *
 * Every point rises by the ground height below it. The ground is level under each
 * building, so buildings move up as they are, without any change of shape. Roads,
 * walls and hedges are cut along the triangles of the ground grid first, which
 * keeps them a constant distance above the ground.
 */
const SMALL = 0.8; // metres; smaller triangles bend with the ground without cutting
const EPS = 1e-6;

/** Slope of the ground, averaged so that light rolls over the grid. */
function slopeAt(x, z) {
  const d = CELL * 0.8;
  return [(campusHeight(x + d, z) - campusHeight(x - d, z)) / (2 * d), (campusHeight(x, z + d) - campusHeight(x, z - d)) / (2 * d)];
}

/** The one height under a rectangle of ground, or null where it varies. */
function levelUnder(x0, x1, z0, z1) {
  const [i0, i1] = [Math.floor((x0 - GRID.x0) / CELL), Math.ceil((x1 - GRID.x0) / CELL)];
  const [j0, j1] = [Math.floor((z0 - GRID.z0) / CELL), Math.ceil((z1 - GRID.z0) / CELL)];
  const h = gridHeight(i0, j0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (gridHeight(i, j) !== h) return null;
  return h;
}

/** Cuts a convex polygon at every whole number of `coord`. */
function cut(polygons, coord) {
  const out = [];
  for (const start of polygons) {
    let rest = start;
    const s = rest.map(coord);
    const hi = Math.max(...s);
    for (let k = Math.floor(Math.min(...s) + EPS) + 1; k < hi - EPS; k++) {
      const [below, above] = [[], []];
      rest.forEach((a, i) => {
        const b = rest[(i + 1) % rest.length];
        const [da, db] = [coord(a) - k, coord(b) - k];
        if (da <= EPS) below.push(a);
        if (da >= -EPS) above.push(a);
        if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
          const t = da / (da - db);
          const m = a.map((v, q) => v + (b[q] - v) * t);
          below.push(m);
          above.push(m);
        }
      });
      if (below.length > 2) out.push(below);
      rest = above;
      if (rest.length < 3) break;
    }
    if (rest.length > 2) out.push(rest);
  }
  return out;
}
const FAMILIES = [(p) => (p[0] - GRID.x0) / CELL, (p) => (p[2] - GRID.z0) / CELL, (p) => (p[0] - GRID.x0 + p[2] - GRID.z0) / CELL];

function drapeMesh(mesh) {
  const g = mesh.geometry;
  const world = mesh.matrixWorld;
  const back = world.clone().invert();
  const box = (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).clone().applyMatrix4(world);
  const level = levelUnder(box.min.x, box.max.x, box.min.z, box.max.z);
  const v = new THREE.Vector3();
  if (level === 0) return;
  if (level !== null) {
    // one height for all of it: move it up as it is
    mesh.geometry = g.clone().applyMatrix4(back.clone().multiply(new THREE.Matrix4().makeTranslation(0, level, 0)).multiply(world));
    return;
  }

  const flat = g.index ? g.toNonIndexed() : g;
  const names = Object.keys(flat.attributes);
  const sizes = names.map((n) => flat.attributes[n].itemSize);
  const [pos, nor] = [flat.attributes.position, flat.attributes.normal];
  const toWorldNormal = new THREE.Matrix3().getNormalMatrix(world);
  const toLocalNormal = new THREE.Matrix3().getNormalMatrix(back);
  const others = names.filter((n) => n !== 'position' && n !== 'normal');
  const out = Object.fromEntries(names.map((n) => [n, []]));
  const emit = (p) => {
    const [x, y, z] = p;
    v.set(x, y + campusHeight(x, z), z).applyMatrix4(back);
    out.position.push(v.x, v.y, v.z);
    let k = 3;
    if (nor) {
      const [sx, sz] = slopeAt(x, z);
      v.set(p[3] - sx * p[4], p[4], p[5] - sz * p[4]).applyMatrix3(toLocalNormal).normalize();
      out.normal.push(v.x, v.y, v.z);
      k = 6;
    }
    for (const n of others) for (let q = 0; q < flat.attributes[n].itemSize; q++) out[n].push(p[k++]);
  };
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [0, 1, 2].map((c) => {
      v.fromBufferAttribute(pos, i + c).applyMatrix4(world);
      const p = [v.x, v.y, v.z];
      if (nor) {
        v.fromBufferAttribute(nor, i + c).applyMatrix3(toWorldNormal).normalize();
        p.push(v.x, v.y, v.z);
      }
      for (const n of others) for (let q = 0; q < flat.attributes[n].itemSize; q++) p.push(flat.attributes[n].getComponent(i + c, q));
      return p;
    });
    const [xs, zs] = [tri.map((p) => p[0]), tri.map((p) => p[2])];
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    let pieces = [tri];
    if (Math.max(x1 - x0, z1 - z0) > SMALL && levelUnder(x0, x1, z0, z1) === null) for (const f of FAMILIES) pieces = cut(pieces, f);
    for (const p of pieces) for (let c = 1; c < p.length - 1; c++) [p[0], p[c], p[c + 1]].forEach(emit);
  }
  const made = new THREE.BufferGeometry();
  names.forEach((n, i) => made.setAttribute(n, new THREE.Float32BufferAttribute(out[n], sizes[i])));
  mesh.geometry = made;
}

/** Instances (trees, posts, bricks) rise with the ground at their own position and lean with it. */
function drapeInstances(mesh) {
  const world = mesh.matrixWorld;
  const back = world.clone().invert();
  const [m, lift] = [new THREE.Matrix4(), new THREE.Matrix4()];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.premultiply(world);
    const [x, z] = [m.elements[12], m.elements[14]];
    const d = 0.5;
    const sx = (campusHeight(x + d, z) - campusHeight(x - d, z)) / (2 * d);
    const sz = (campusHeight(x, z + d) - campusHeight(x, z - d)) / (2 * d);
    lift.set(1, 0, 0, 0, sx, 1, sz, campusHeight(x, z) - sx * x - sz * z, 0, 0, 1, 0, 0, 0, 0, 1);
    mesh.setMatrixAt(i, m.premultiply(lift).premultiply(back));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.computeBoundingBox();
}

/** Turns instances into one plain mesh, for flat things that must be cut along the ground. */
function unroll(mesh) {
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const all = {};
  const m = new THREE.Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    const g = source.clone().applyMatrix4(m);
    for (const [n, a] of Object.entries(g.attributes)) (all[n] ??= []).push(...a.array);
  }
  const g = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(all)) g.setAttribute(n, new THREE.Float32BufferAttribute(a, source.attributes[n].itemSize));
  const plain = new THREE.Mesh(g, mesh.material);
  plain.name = mesh.name;
  plain.castShadow = mesh.castShadow;
  plain.receiveShadow = mesh.receiveShadow;
  plain.applyMatrix4(mesh.matrix);
  mesh.parent.add(plain);
  mesh.removeFromParent();
  return plain;
}

/** Call once on finished models that were built on flat ground. */
export function drape(root) {
  if (root.userData.draped) return; // never lift anything twice
  root.userData.draped = true;
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (let mesh of meshes) {
    if (mesh.isInstancedMesh && !mesh.userData.liesFlat) {
      drapeInstances(mesh);
      continue;
    }
    if (mesh.isInstancedMesh) {
      mesh = unroll(mesh);
      mesh.updateMatrixWorld(true);
    }
    drapeMesh(mesh);
  }
}

/** Adds the campus height as `aLift` to a mesh whose shader applies it itself. */
export function addLift(mesh) {
  const p = mesh.geometry.attributes.position;
  const lift = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) lift[i] = campusHeight(p.getX(i), p.getZ(i));
  mesh.geometry.setAttribute('aLift', new THREE.BufferAttribute(lift, 1));
  mesh.geometry.computeBoundingSphere();
  mesh.geometry.boundingSphere.radius += Math.max(...lift.map(Math.abs));
}

/**
 * The ground itself as tiles over the grid, with one wide flat sheet around it.
 * `size` is the side of the square it fills; UVs run 0-1 over that square.
 */
export function createGroundMesh(size, y, material) {
  const group = new THREE.Group();
  group.name = 'groundPlane';
  const { x0, z0, cols, rows } = GRID;
  const [x1, z1] = [x0 + (cols - 1) * CELL, z0 + (rows - 1) * CELL];
  const half = size / 2;
  const add = (pos, nor, idx) => {
    const g = new THREE.BufferGeometry();
    const uv = [];
    for (let i = 0; i < pos.length; i += 3) uv.push((pos[i] + half) / size, (half - pos[i + 2]) / size);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const TILE = 45;
  for (let tj = 0; tj < rows - 1; tj += TILE) {
    for (let ti = 0; ti < cols - 1; ti += TILE) {
      const [w, d] = [Math.min(TILE, cols - 1 - ti), Math.min(TILE, rows - 1 - tj)];
      const [pos, nor, idx] = [[], [], []];
      for (let j = 0; j <= d; j++) {
        for (let i = 0; i <= w; i++) {
          const [x, z] = [x0 + (ti + i) * CELL, z0 + (tj + j) * CELL];
          pos.push(x, y + gridHeight(ti + i, tj + j), z);
          const [sx, sz] = slopeAt(x, z);
          const l = Math.hypot(sx, 1, sz);
          nor.push(-sx / l, 1 / l, -sz / l);
          if (i === w || j === d) continue;
          const k = j * (w + 1) + i;
          idx.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2);
        }
      }
      add(pos, nor, idx);
    }
  }
  const up = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  for (const [a, b, c, d] of [[-half, half, -half, z0], [-half, half, z1, half], [-half, x0, z0, z1], [x1, half, z0, z1]]) add([a, y, c, a, y, d, b, y, c, b, y, d], up, [0, 1, 2, 2, 1, 3]);
  return group;
}
