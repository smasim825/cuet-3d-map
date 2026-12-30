import * as THREE from 'three';

/*
 * Surface finish of the aircraft. The model has one flat colour per part and no
 * texture coordinates, so the variation is worked out in the shader from the
 * position on each part. Colours are left as they are in the model.
 */
// roughness, how much it varies, size of the patches in metres, grain along the part
const FINISH = {
  skin: { rough: 0.29, vary: 0.17, patch: 0.085, grain: 0.05, env: 1.15 }, // painted wings and body
  trim: { rough: 0.24, vary: 0.13, patch: 0.07, grain: 0.04, env: 1.2 }, // glossier red and blue parts
  carbon: { rough: 0.26, vary: 0.14, patch: 0.03, grain: 0.16, env: 1.25 },
  metal: { rough: 0.27, vary: 0.16, patch: 0.02, grain: 0.14, env: 1.2 },
  plastic: { rough: 0.54, vary: 0.14, patch: 0.04, grain: 0.05, env: 1 },
};

function finishOf(name, m) {
  if (/Wheel_\d+mm/.test(name)) return null; // rubber stays matt
  if (m.metalness > 0.5) return FINISH.metal;
  if (/^Tube_|Propeller/.test(name)) return FINISH.carbon;
  const { r, g, b } = m.color;
  if (Math.min(r, g, b) > 0.8) return FINISH.skin;
  if (Math.max(r, g, b) - Math.min(r, g, b) > 0.35) return FINISH.trim;
  return FINISH.plastic;
}

// One function for every part, so they all share a single shader program.
function patchShader(shader) {
  shader.uniforms.uFinish = { value: this.userData.finish };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPart;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', /* glsl */ `#include <common>
      varying vec3 vPart;
      uniform vec3 uFinish; // variation, patches per metre, grain
      float cell(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float smoothNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(cell(i), cell(i + vec3(1, 0, 0)), f.x), mix(cell(i + vec3(0, 1, 0)), cell(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(cell(i + vec3(0, 0, 1)), cell(i + vec3(1, 0, 1)), f.x), mix(cell(i + vec3(0, 1, 1)), cell(i + vec3(1, 1, 1)), f.x), f.y),
          f.z);
      }`)
    .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
      vec3 part = vPart * uFinish.y;
      float worn = smoothNoise(part) * 0.65 + smoothNoise(part * 2.7 + 9.0) * 0.35;
      // fine grain, faded out before it gets smaller than a pixel
      vec3 fine = vPart * vec3(260.0, 260.0, 60.0);
      float seen = 1.0 - smoothstep(0.25, 0.9, max(length(dFdx(fine)), length(dFdy(fine))));
      float grain = (smoothNoise(fine) - 0.5) * seen;
      roughnessFactor = clamp(roughnessFactor + (worn - 0.5) * 2.0 * uFinish.x + grain * 2.0 * uFinish.z, 0.14, 1.0);`);
}

/** Gives every part of the loaded aircraft its finish. `scale` is metres per model unit. */
export function applyAircraftSurface(model) {
  const size = new THREE.Vector3();
  const done = new Set();
  model.updateMatrixWorld(true);
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    for (const m of [mesh.material].flat()) {
      if (done.has(m)) continue;
      done.add(m);
      const finish = finishOf(m.name, m);
      if (!finish) continue;
      mesh.getWorldScale(size);
      m.roughness = finish.rough;
      m.envMapIntensity = finish.env;
      m.userData.finish = new THREE.Vector3(finish.vary, size.x / finish.patch, finish.grain);
      m.onBeforeCompile = patchShader;
    }
  });
}

/** Materials with the same key look the same. */
export const surfaceKey = (m) => [m.color.getHexString(), m.emissive.getHexString(), m.roughness, m.metalness, m.envMapIntensity, m.side, m.opacity, m.userData.finish?.toArray()].join();
