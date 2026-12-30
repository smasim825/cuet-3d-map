import * as THREE from 'three';
import {
  academicBuildings, academicRoad, adminBuilding, boundary, buildings, constructionSite, coveredWalkway, cseTower, field, gymnasium, hallFrontage, halls, hangout,
  incubator, medicalCentre, northContext, playground, street, tsc,
} from '../data/campusLayout.js';
import { footprint } from '../data/geo.js';
import { campusHeight } from '../data/ground.js';

/*
 * What the aircraft can fly into, worked out once at startup.
 *
 *   prism      building: its real outline (open courtyards stay open), bottom, top
 *   cylinder   tower, pole, tree trunk
 *   ellipsoid  one lump of a tree crown
 *   boxes      the Main Gate: a fine grid of small boxes, so its opening stays open
 *
 * All of them are filed in a coarse map grid, so a check looks at one square only.
 */
const SQUARE = 12; // metres
const REACH = 1; // metres added around everything when filing it
const BOX = 0.25; // size of the gate's boxes
const LEAVES = 0.92; // crowns are soft at the rim

export function createColliders({ gate, trees }) {
  const squares = new Map();
  const counts = { prism: 0, cylinder: 0, ellipsoid: 0, boxes: 0 };
  const key = (i, j) => i * 4096 + j;
  const file = (c, x0, x1, z0, z1) => {
    counts[c.kind]++;
    for (let i = Math.floor((x0 - REACH) / SQUARE); i <= Math.floor((x1 + REACH) / SQUARE); i++) {
      for (let j = Math.floor((z0 - REACH) / SQUARE); j <= Math.floor((z1 + REACH) / SQUARE); j++) {
        if (!squares.has(key(i, j))) squares.set(key(i, j), []);
        squares.get(key(i, j)).push(c);
      }
    }
  };
  const extent = (pts) => [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  const flip = (o) => o.map(([e, n]) => [e, -n]);

  // ---- buildings
  const prism = (what, outline, top, { court, from = 0 } = {}) => {
    const ring = flip(outline);
    const ground = campusHeight(ring[0][0], ring[0][1]);
    file({ kind: 'prism', what, ring, hole: court && flip(court), y0: ground + (from || -2), y1: ground + top }, ...extent(ring));
  };
  const cylinder = (what, [e, n], radius, y0, y1) => {
    const ground = campusHeight(e, -n);
    file({ kind: 'cylinder', what, x: e, z: -n, r: radius, y0: ground + y0, y1: ground + y1 }, e - radius, e + radius, -n - radius, -n + radius);
  };
  for (const b of [...buildings, ...incubator.wings, ...hangout.huts, adminBuilding, ...halls, gymnasium]) prism(b.name, footprint(b), b.height, b);
  for (const b of [...academicBuildings, ...northContext]) {
    if (b.id === 'waterTower') {
      cylinder(b.name, b.round.centre, b.round.radius * 0.42, -2, b.height - 7);
      cylinder(b.name, b.round.centre, b.round.radius, b.height - 7, b.height + 1);
    } else if (b.round) cylinder(b.name, b.round.centre, b.round.radius, -2, b.height);
    else if (b.hall) {
      prism(b.name, b.hall, b.height);
      prism(b.name, b.foyer, b.height * 0.6);
      prism(b.name, b.porch, 5);
    } else prism(b.name, b.outline, b.height, b);
  }
  prism(medicalCentre.name, medicalCentre.outline, medicalCentre.height);
  prism(medicalCentre.name, medicalCentre.porch.outline, medicalCentre.porch.height);
  prism(cseTower.name, cseTower.outline, cseTower.levels * cseTower.storey);
  prism(tsc.name, tsc.west, tsc.height);
  prism(tsc.name, tsc.east, tsc.height);
  cylinder(tsc.name, tsc.drum.centre, tsc.drum.radius, -2, tsc.height + 0.6);
  cylinder(tsc.name, tsc.drum.centre, tsc.drum.dome, tsc.height, tsc.height + 0.9 + 1.5 + tsc.drum.dome * 0.55);
  cylinder(academicRoad.booth.name, academicRoad.booth.at, 1.8, 0, 3);
  prism(constructionSite.name, constructionSite.deck, 1);
  prism(coveredWalkway.name, coveredWalkway.shelter.outline, 3.6, { from: 2.6 });
  // the egg-shaped tower as a stack of discs
  const { tower, plaza, portico, gatehouse } = incubator;
  cylinder(tower.name, tower.centre, tower.podiumRadius, -2, plaza.level + 8);
  for (let y = plaza.level + 8; y < tower.height; y += 1.5) {
    const m = Math.min(y + 0.75, tower.height);
    const t = m < 21 ? (21 - m) / 20.6 : (m - 21) / (tower.height - 21);
    cylinder(tower.name, tower.centre, tower.radius * Math.sqrt(Math.max(0, 1 - t * t)), y, Math.min(y + 1.5, tower.height));
  }
  const turned = ([e, n], points, turn) => {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    return points.map(([u, v]) => [e + u * c - v * s, n + u * s + v * c]);
  };
  const slabAt = (at, width, depth, turn) => turned(at, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [(a * width) / 2, (b * depth) / 2]), turn);
  // the brick core and the small shed behind it (sizes from IncubatorTower.js)
  prism(tower.name, turned(tower.centre, [[-6.2, 9.2], [-6.2, 14.8], [-2.5, 15.8], [1.8, 15.6], [5.2, 13.6], [6.6, 10.2], [5.8, 7.8]], portico.yaw), 36.4);
  prism(tower.name, turned(tower.centre, [[-4.3, 10.2], [-4.3, 15.1], [-2.3, 15.7], [1.3, 15.5], [1.3, 10.2]], portico.yaw), 39.7);
  prism(tower.name, turned(tower.centre, [[-4.8, 19.5], [0.8, 19.5], [0.8, 23.8], [-4.8, 23.8]], portico.yaw), 3.1);
  cylinder(tower.name, plaza.centre, plaza.radius, -2, plaza.level);
  prism(tower.name, slabAt(portico.centre, portico.width, portico.depth, portico.yaw), plaza.level + 6.9, { from: plaza.level + 5 });
  // side bays, the beam over the drive, and the canopy above it
  const [gc, gs] = [Math.cos((gatehouse.yaw * Math.PI) / 180), Math.sin((gatehouse.yaw * Math.PI) / 180)];
  const bay = (gatehouse.width / 2 - 2.75) / 2;
  for (const s of [-1, 1]) {
    const along = s * (2.75 + bay);
    prism(gatehouse.name, slabAt([gatehouse.centre[0] + along * gc, gatehouse.centre[1] + along * gs], bay * 2, 1.4, gatehouse.yaw), 4.05);
  }
  prism(gatehouse.name, slabAt(gatehouse.centre, 6.6, 1.8, gatehouse.yaw), 5, { from: 3.85 });
  prism(gatehouse.name, slabAt(gatehouse.centre, 11, 5.6, gatehouse.yaw), 7.1, { from: 5 });

  // ---- walls and poles
  const wall = (what, path, height, thick = 0.3) => {
    for (let i = 0; i < path.length - 1; i++) {
      const [[a, b], [c, d]] = [path[i], path[i + 1]];
      const l = Math.hypot(c - a, d - b);
      // short pieces, so that each follows the ground
      const parts = Math.ceil(l / 10);
      const [u, v] = [(-(d - b) / l) * (thick / 2), ((c - a) / l) * (thick / 2)];
      for (let k = 0; k < parts; k++) {
        const at = (t) => [a + (c - a) * t, b + (d - b) * t];
        const [p, q] = [at(k / parts), at((k + 1) / parts)];
        prism(what, [[p[0] - u, p[1] - v], [q[0] - u, q[1] - v], [q[0] + u, q[1] + v], [p[0] + u, p[1] + v]], height);
      }
    }
  };
  for (const { path } of boundary) wall('Boundary wall', path, 2.2);
  Object.values(incubator.fence).filter((path) => Array.isArray(path[0])).forEach((path) => wall('Incubator fence', path, 2.2));
  for (const hall of [hallFrontage.sufiaKamal, hallFrontage.shamshenNahar]) {
    [hall.wall, hall.wallEast, hall.laneWall].filter(Boolean).forEach((path) => wall('Hall wall', path, 2.6));
  }
  const pole = (at, height, radius = 0.15) => cylinder('Pole', at, radius, 0, height);
  street.utilityPoles.at.forEach((p) => pole(p, 9.2));
  street.streetLights.at.forEach((p) => pole(p, 7));
  hallFrontage.poles.forEach((p) => pole(p, 8));
  field.lamps.at.forEach((p) => pole(p, 3.7));
  field.floodlights.at.forEach((p) => pole(p, 8));
  playground.floodlights.at.forEach((p) => pole(p, 9));
  for (const [e, n] of field.medianPoles.at) {
    pole([e, n], 9.5, 0.17);
    prism('Pole', [[e - 1, n - 0.1], [e + 1, n - 0.1], [e + 1, n + 0.1], [e - 1, n + 0.1]], 8.7, { from: 7.7 });
  }
  cylinder(field.roundabout.name, field.roundabout.centre, 2.1, 0, 2.6);
  cylinder(field.roundabout.name, field.roundabout.centre, 1.3, 2.6, 5.7);

  // ---- trees, from the very instances that are drawn
  const m = new THREE.Matrix4();
  const [pos, scale, turn, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  for (const group of trees) {
    group.updateMatrixWorld(true);
    group.traverse((mesh) => {
      if (!mesh.isInstancedMesh) return;
      const crown = mesh.name.includes(':crowns:');
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        m.premultiply(mesh.matrixWorld).decompose(pos, turn, scale);
        if (crown) {
          const [r, h] = [Math.max(scale.x, scale.z) * LEAVES, scale.y * LEAVES];
          file({ kind: 'ellipsoid', what: 'Tree', x: pos.x, y: pos.y, z: pos.z, r, h }, pos.x - r, pos.x + r, pos.z - r, pos.z + r);
          continue;
        }
        // trunks are one metre long along their own y; leaning limbs become short cylinders
        const r = Math.max(0.12, scale.x * 0.21);
        up.set(0, 1, 0).applyQuaternion(turn);
        const pieces = Math.hypot(up.x, up.z) < 0.15 ? 1 : Math.ceil(scale.y / 0.8);
        for (let k = 0; k < pieces; k++) {
          const t = ((k + 0.5) / pieces - 0.5) * scale.y;
          const half = (Math.abs(up.y) * scale.y) / pieces / 2 + 0.05;
          const [x, y, z] = [pos.x + up.x * t, pos.y + up.y * t, pos.z + up.z * t];
          file({ kind: 'cylinder', what: 'Tree', x, z, r, y0: y - half, y1: y + half }, x - r, x + r, z - r, z + r);
        }
      }
    });
  }

  // ---- the Main Gate from its own triangles
  gate.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const solid = [];
  gate.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh) return;
    solid.push(mesh);
    bounds.expandByObject(mesh);
  });
  const size = bounds.getSize(new THREE.Vector3());
  const [nx, ny, nz] = [size.x, size.y, size.z].map((s) => Math.ceil(s / BOX) + 1);
  const filled = new Uint8Array(nx * ny * nz);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const mesh of solid) {
    const p = mesh.geometry.attributes.position;
    const idx = mesh.geometry.index;
    for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld).sub(bounds.min).divideScalar(BOX));
      const steps = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.8) || 1;
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          const [s, t] = [u / steps, v / steps];
          const q = 1 - s - t;
          const [x, y, z] = [a.x * q + b.x * s + c.x * t, a.y * q + b.y * s + c.y * t, a.z * q + b.z * s + c.z * t];
          filled[(Math.floor(y) * nz + Math.floor(z)) * nx + Math.floor(x)] = 1;
        }
      }
    }
  }
  const { min } = bounds;
  file({ kind: 'boxes', what: 'CUET Main Gate', x: min.x, y: min.y, z: min.z, nx, ny, nz, filled }, min.x, bounds.max.x, min.z, bounds.max.z);

  // ---------------------------------------------------------------- checks

  const insideRing = (x, z, ring) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [p, q] = [ring[i], ring[j]];
      if (p[1] > z !== q[1] > z && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0]) hit = !hit;
    }
    return hit;
  };
  /** Way out through the nearest side of an outline. */
  const nearestSide = (x, z, ring, out, sign) => {
    let best = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [p, q] = [ring[j], ring[i]];
      const [u, v] = [q[0] - p[0], q[1] - p[1]];
      const t = Math.max(0, Math.min(1, ((x - p[0]) * u + (z - p[1]) * v) / (u * u + v * v || 1)));
      const [dx, dz] = [p[0] + u * t - x, p[1] + v * t - z];
      const d = Math.hypot(dx, dz);
      if (d < best) {
        best = d;
        out.set(dx * sign, 0, dz * sign);
      }
    }
    return best;
  };

  /**
   * Is a point inside something? Returns that thing or null, and writes the
   * direction pointing out of it to `normal` (zero length if there is no clear one).
   */
  function hit(x, y, z, normal) {
    const near = squares.get(key(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
    if (!near) return null;
    let soft = null;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const o of near) {
      if (o.kind === 'ellipsoid') {
        if (soft) continue;
        const [dx, dy, dz] = [(x - o.x) / o.r, (y - o.y) / o.h, (z - o.z) / o.r];
        if (dx * dx + dy * dy + dz * dz >= 1) continue;
        const len = Math.hypot(dx / o.r, dy / o.h, dz / o.r) || 1;
        soft = o;
        sx = (dx / o.r) / len;
        sy = (dy / o.h) / len;
        sz = (dz / o.r) / len;
        continue;
      }
      if (o.kind === 'boxes') {
        const [i, j, k] = [Math.floor((x - o.x) / BOX), Math.floor((y - o.y) / BOX), Math.floor((z - o.z) / BOX)];
        if (i < 0 || j < 0 || k < 0 || i >= o.nx || j >= o.ny || k >= o.nz || !o.filled[(j * o.nz + k) * o.nx + i]) continue;
        normal.set(0, 0, 0);
        return o;
      }
      if (y < o.y0 || y > o.y1) continue;
      if (o.kind === 'cylinder') {
        const [dx, dz] = [x - o.x, z - o.z];
        const d = Math.hypot(dx, dz);
        if (d >= o.r) continue;
        if (o.y1 - y < o.r - d) normal.set(0, 1, 0);
        else normal.set(dx, 0, dz).normalize();
        return o;
      }
      if (!insideRing(x, z, o.ring)) continue;
      let d;
      if (o.hole) {
        if (insideRing(x, z, o.hole)) continue;
        const inner = nearestSide(x, z, o.hole, normal, 1);
        const [hx, hz] = [normal.x, normal.z];
        d = nearestSide(x, z, o.ring, normal, 1);
        if (inner < d) {
          normal.set(hx, 0, hz);
          d = inner;
        }
      } else d = nearestSide(x, z, o.ring, normal, 1);
      if (o.y1 - y < d) normal.set(0, 1, 0);
      else normal.normalize();
      return o;
    }
    if (soft) {
      normal.set(sx, sy, sz);
      return soft;
    }
    return null;
  }

  return { hit, counts };
}
