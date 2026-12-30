import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyAircraftSurface, surfaceKey } from './aircraftSurface.js';
import { batchStatic } from '../components/staticBatch.js';
import aircraftUrl from '../../Full_Aircraft.glb?url';

/**
 * Loads Full_Aircraft.glb, aligns nose along local -Z with wheels flush on y = 0,
 * enables shadows, and wraps REF_Propeller_10in-1 around its hub center for spinning.
 */
export function loadAircraftModel({ modelScale = 1.0, wheelOffsetY = 0.212 } = {}) {
  const root = new THREE.Group();
  root.name = 'uavAircraft';

  let propPivot = null;
  let propAngle = 0;

  const loader = new GLTFLoader();
  const ready = new Promise((resolve, reject) => {
    loader.load(
      aircraftUrl,
      (gltf) => {
        const model = gltf.scene;
        // Raw GLB nose points along +Z and tail toward -Z; rotate PI around Y so nose faces -Z.
        model.rotation.y = Math.PI;
        model.position.y = wheelOffsetY;
        model.scale.setScalar(modelScale);

        applyAircraftSurface(model);

        let propNode = null;
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
          if (child.name === 'REF_Propeller_10in-1') {
            propNode = child;
          }
        });

        // Wrap propeller in a pivot positioned at its bounding-box center so it spins cleanly
        if (propNode && propNode.parent) {
          propNode.updateWorldMatrix(true, false);
          const box = new THREE.Box3().setFromObject(propNode);
          const worldCenter = new THREE.Vector3();
          box.getCenter(worldCenter);

          const parent = propNode.parent;
          const localCenter = parent.worldToLocal(worldCenter.clone());

          propPivot = new THREE.Group();
          propPivot.name = 'propellerPivot';
          propPivot.position.copy(localCenter);
          parent.add(propPivot);
          propPivot.add(propNode);
          propNode.position.sub(localCenter);
        }

        // one mesh per finish and colour instead of 170 parts; the propeller still turns
        batchStatic(model, { cell: Infinity, keep: (m) => m === propNode || m.parent === propNode, materialKey: surfaceKey });
        root.add(model);
        resolve(root);
      },
      undefined,
      (err) => {
        console.error('Failed to load Full_Aircraft.glb:', err);
        reject(err);
      }
    );
  });

  function updatePropeller(throttle, dt) {
    if (!propPivot) return;
    // Spin smoothly even at slight throttle; full speed looks lively without aliasing
    const spinRate = throttle > 0.01 ? 10 + throttle * 55 : 0;
    propAngle = (propAngle + spinRate * dt) % (Math.PI * 2);
    propPivot.rotation.z = propAngle;
  }

  return { root, ready, updatePropeller };
}
