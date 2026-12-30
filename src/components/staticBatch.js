import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Meshes this far apart (metres) stay separate, so what is out of view is still skipped. */
const CELL = 110;

/**
 * Bakes the still, solid meshes under `root` that share a material into one mesh
 * per material and area. The picture is the same, with far fewer draw calls.
 */
export function batchStatic(root, { cell = CELL, keep = () => false, materialKey = (m) => m.uuid } = {}) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const groups = new Map();
  const centre = new THREE.Vector3();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || Array.isArray(mesh.material) || keep(mesh)) return;
    if (mesh.material.transparent || !mesh.visible || mesh.renderOrder || Object.hasOwn(mesh, 'onBeforeRender')) return;
    if (mesh.matrixWorld.determinant() <= 0) return; // mirrored parts would turn inside out
    const g = mesh.geometry;
    if (g.groups.length > 1 || Object.keys(g.morphAttributes).length || g.drawRange.count !== Infinity) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    centre.copy(g.boundingSphere.center).applyMatrix4(mesh.matrixWorld);
    const attributes = Object.entries(g.attributes).map(([n, a]) => `${n}${a.itemSize}${a.array.constructor.name}${a.normalized}`).sort();
    const key = [materialKey(mesh.material), Math.floor(centre.x / cell), Math.floor(centre.z / cell), mesh.castShadow, mesh.receiveShadow, !!g.index, attributes].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });

  const at = new THREE.Matrix4();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const merged = mergeGeometries(meshes.map((m) => m.geometry.clone().applyMatrix4(at.multiplyMatrices(toRoot, m.matrixWorld))));
    if (!merged) continue;
    const [first] = meshes;
    const batch = new THREE.Mesh(merged, first.material);
    batch.name = `batch:${first.name || first.parent.name}`;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    for (const m of meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    root.add(batch);
  }
}

/** For things that never move: stops their positions being worked out again every frame. */
export function freeze(root) {
  root.updateMatrixWorld(true);
  root.traverse((o) => { o.matrixAutoUpdate = false; });
}
