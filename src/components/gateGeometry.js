import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Points through a smooth curve; mix with plain [x, y] corners in an outline. */
export const curve = (...pts) => ({ curve: pts });

export function outline(...items) {
  const out = [];
  for (const it of items) {
    if (Array.isArray(it)) out.push(new THREE.Vector2(...it));
    else {
      const s = new THREE.SplineCurve(it.curve.map((p) => new THREE.Vector2(...p)));
      out.push(...s.getPoints((it.curve.length - 1) * 4));
    }
  }
  return out;
}

/** UVs in metres: u runs along the surface horizontally, v is height. */
export function metreUVs(geo) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    if (Math.abs(ny) > 0.75) {
      uv[i * 2] = p.getX(i);
      uv[i * 2 + 1] = p.getZ(i);
    } else {
      const l = Math.hypot(nx, nz);
      uv[i * 2] = (p.getX(i) * nz - p.getZ(i) * nx) / l;
      uv[i * 2 + 1] = p.getY(i);
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Vertical profile (x, y) extruded between two z planes. */
export function profile(points, zFront, zBack, holes = []) {
  const shape = new THREE.Shape(points);
  for (const h of holes) shape.holes.push(new THREE.Path(h));
  const g = new THREE.ExtrudeGeometry(shape, { depth: zFront - zBack, bevelEnabled: false });
  g.translate(0, 0, zBack);
  return g;
}

/** Plan outline (x, z) extruded between two heights. */
export function slab(points, y0, y1) {
  const g = new THREE.ExtrudeGeometry(
    new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.y))),
    { depth: y1 - y0, bevelEnabled: false },
  );
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

export function box(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export function rod(a, b, r = 0.014) {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 5, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(...A.addScaledVector(d, 0.5).toArray());
  return g;
}

/** Four corner points -> quad. */
export function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}

/** Collects geometry per material and emits one merged mesh for each. */
export class Part {
  constructor(name, materials) {
    this.group = new THREE.Group();
    this.group.name = name;
    this.materials = materials;
    this.bins = {};
  }

  add(material, ...geos) {
    (this.bins[material] ??= []).push(...geos);
    return this;
  }

  build() {
    for (const [key, geos] of Object.entries(this.bins)) {
      const g = mergeGeometries(geos.map((s) => {
        const c = s.index ? s.toNonIndexed() : s;
        for (const a of Object.keys(c.attributes)) if (a !== 'position' && a !== 'normal') c.deleteAttribute(a);
        return c;
      }));
      const mesh = new THREE.Mesh(metreUVs(g), this.materials[key]);
      const clear = key === 'glass' || key === 'canopyGlass';
      mesh.castShadow = !clear;
      mesh.receiveShadow = !clear;
      mesh.name = `${this.group.name}:${key}`;
      this.group.add(mesh);
    }
    return this.group;
  }
}
