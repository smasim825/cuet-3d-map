import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Draws the scene once, keeping its colour and depth. Every later effect reads
 * these, so nothing has to draw the campus a second time.
 */
export class ScenePass extends Pass {
  constructor(scene, camera) {
    super();
    Object.assign(this, { scene, camera, needsSwap: false });
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    });
  }

  setSize(width, height) {
    this.target.setSize(width, height);
  }

  render(renderer) {
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.target.dispose();
  }
}

/**
 * Three's ambient occlusion at half resolution. Surface directions come from the
 * scene's depth. The result is not drawn here: the atmosphere pass applies it,
 * following the edges in the full-size depth so outlines stay sharp.
 */
export class HalfResOcclusionPass extends GTAOPass {
  constructor(scenePass) {
    super(scenePass.scene, scenePass.camera, 1, 1);
    this.needsSwap = false;
    this.blendIntensity = 1;

    // half-size surfaces: direction in rgb, depth in w
    this.normalRenderTarget.dispose();
    this.normalRenderTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
    });
    const surfaces = this.normalRenderTarget.texture;
    this.setGBuffer(surfaces, surfaces);
    this.pdMaterial.defines.DEPTH_VALUE_SOURCE = 1;

    this.surfaceQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      name: 'HalfResSurfaces',
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDepth: { value: scenePass.target.depthTexture },
        uInverse: { value: this.camera.projectionMatrixInverse },
      },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform highp sampler2D tDepth;
        uniform mat4 uInverse;
        ivec2 size;
        float at(ivec2 p) { return texelFetch(tDepth, clamp(p, ivec2(0), size - 1), 0).x; }
        vec3 place(ivec2 p, float d) {
          vec4 v = uInverse * vec4((vec2(p) + 0.5) / vec2(size) * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
          return v.xyz / v.w;
        }
        // step along one axis, on the side that stays on the same surface
        vec3 slope(ivec2 p, ivec2 s, float d, vec3 here) {
          float a1 = at(p - s), b1 = at(p + s);
          bool back = abs(2.0 * a1 - at(p - 2 * s) - d) < abs(2.0 * b1 - at(p + 2 * s) - d);
          return back ? here - place(p - s, a1) : place(p + s, b1) - here;
        }
        void main() {
          size = textureSize(tDepth, 0);
          ivec2 p = ivec2(gl_FragCoord.xy) * 2;
          float d = at(p);
          if (d >= 1.0) { gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0); return; }
          vec3 here = place(p, d);
          vec3 n = normalize(cross(slope(p, ivec2(1, 0), d, here), slope(p, ivec2(0, 1), d, here)));
          gl_FragColor = vec4(n * 0.5 + 0.5, d);
        }
      `,
    }));
  }

  setSize(width, height) {
    super.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  render(renderer) {
    const { camera } = this;
    renderer.setRenderTarget(this.normalRenderTarget);
    this.surfaceQuad.render(renderer);

    const u = this.gtaoMaterial.uniforms;
    u.cameraNear.value = camera.near;
    u.cameraFar.value = camera.far;
    u.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
    u.cameraProjectionMatrixInverse.value.copy(camera.projectionMatrixInverse);
    u.cameraWorldMatrix.value.copy(camera.matrixWorld);
    this.renderPass(renderer, this.gtaoMaterial, this.gtaoRenderTarget, 0xffffff, 1);

    this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(camera.projectionMatrixInverse);
    this.renderPass(renderer, this.pdMaterial, this.pdRenderTarget, 0xffffff, 1);
  }

  dispose() {
    super.dispose();
    this.surfaceQuad.material.dispose();
    this.surfaceQuad.dispose();
  }
}
