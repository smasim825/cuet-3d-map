import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const CONTRAST = '1.05';
const SATURATION = '1.05';

/**
 * Last pass: tone mapping and display colours, then a light natural grade in the
 * same shader. No vignette, grain, or artifacts.
 */
export function createGradedOutputPass() {
  const pass = new OutputPass();
  const { material } = pass;
  const end = material.fragmentShader.lastIndexOf('}');
  material.fragmentShader = `${material.fragmentShader.slice(0, end)}
      // Gentle contrast around display midpoint
      vec3 graded = (gl_FragColor.rgb - 0.5) * ${CONTRAST} + 0.5;
      // Subtle natural outdoor saturation (Rec.709 luminance)
      graded = mix(vec3(dot(graded, vec3(0.2126, 0.7152, 0.0722))), graded, ${SATURATION});
      gl_FragColor.rgb = clamp(graded, 0.0, 1.0);
    }`;
  return pass;
}
