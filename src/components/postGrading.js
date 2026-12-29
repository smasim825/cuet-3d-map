import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const ColorGradingShader = {
  name: 'ColorGradingShader',
  uniforms: {
    tDiffuse: { value: null },
    // Neutral balance lets golden-hour sunlight warm highlights while keeping greens natural
    uWhiteBalance: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uContrast: { value: 1.05 },
    uSaturation: { value: 1.05 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uWhiteBalance;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 color = texel.rgb * uWhiteBalance;

      // Gentle contrast around display midpoint
      color = (color - 0.5) * uContrast + 0.5;

      // Subtle natural outdoor saturation (Rec.709 luminance)
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(luma), color, uSaturation);

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), texel.a);
    }
  `,
};

/**
 * Lightweight display-space color-grading pass (runs after OutputPass).
 * Keeps natural outdoor daylight tones without vignette, grain, or artifacts.
 */
export function createColorGradingPass() {
  return new ShaderPass(ColorGradingShader);
}
