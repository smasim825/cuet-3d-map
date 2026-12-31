import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/*
 * Speed-dependent camera motion blur for UAV flight.
 * Driven strictly by actual aircraft airspeed (never throttle), smoothly interpolated,
 * completely disabled when stationary (0 m/s), and masked around the aircraft + center
 * sightline so obstacles, trees, and buildings remain crisp and identifiable.
 */
const SHUTTER = 0.52; // share of a 1/60 s frame the shutter is open
const CUT = 3; // metres in one frame: a camera cut, not movement
const AIRCRAFT = 1.3; // metres from its centre to the tail, with a margin

export const MOTION_BLUR_CONFIG = {
  stationarySpeed: 0.25, // m/s below which target blur is strictly 0
  minSpeed: 1.5, // m/s onset of subtle low-speed motion blur
  maxSpeed: 32.0, // m/s full high-speed motion blur
  curvePower: 1.25, // gentle progressive ramp across low -> moderate -> high speed
  responseRate: 6.5, // exponential smoothing rate (1/s) for accel & decel
  maxUvSpan: 0.018, // clamp max screen streak so obstacles stay readable
};

const MotionBlurShader = {
  name: 'MotionBlurShader',
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uToPrevious: { value: new THREE.Matrix4() },
    uStrength: { value: 0 },
    uNear: { value: 0.3 },
    uFar: { value: 1500 },
    uAspect: { value: 1 },
    uCraft: { value: new THREE.Vector4() }, // screen x, y, radius (in heights), distance
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse, tDepth;
    uniform mat4 uToPrevious;
    uniform float uStrength, uNear, uFar, uAspect;
    uniform vec4 uCraft;
    varying vec2 vUv;
    const int TAPS = 8;
    const float LONGEST = ${MOTION_BLUR_CONFIG.maxUvSpan.toFixed(4)}; // of the screen

    // 1 where this depth sample belongs to the aircraft
    float craft(vec2 uv, float depth) {
      float z = -perspectiveDepthToViewZ(depth, uNear, uFar);
      vec2 d = (uv - uCraft.xy) * vec2(uAspect, 1.0);
      return step(length(d), uCraft.z) * step(abs(z - uCraft.w), ${AIRCRAFT.toFixed(2)});
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      gl_FragColor = base;
      float depth = texture2D(tDepth, vUv).x;
      if (craft(vUv, depth) > 0.5) return;

      vec4 before = uToPrevious * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
      if (before.w <= 0.0) return;
      // Keep dead-center flight sightline slightly sharper while peripheral terrain streaks cinematically
      float radial = mix(0.58, 1.0, smoothstep(0.08, 0.55, length(vUv - vec2(0.5))));
      vec2 travel = (vUv - (before.xy / before.w * 0.5 + 0.5)) * (uStrength * radial);
      float len = length(travel);
      if (len < 0.00035) return;
      travel *= min(1.0, LONGEST / len);

      // shifting the taps per pixel turns ghost copies into a smooth streak
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      vec3 sum = base.rgb;
      float total = 1.0;
      for (int i = 0; i < TAPS; i++) {
        vec2 uv = vUv + travel * ((float(i) + 0.5 + jitter) / float(TAPS) - 0.5);
        uv = clamp(uv, 0.001, 0.999);
        float w = 1.0 - craft(uv, texture2D(tDepth, uv).x);
        sum += texture2D(tDiffuse, uv).rgb * w;
        total += w;
      }
      gl_FragColor.rgb = sum / total;
    }
  `,
};

/** Call `pass.update(camera, uav, dt)` before each composer render. */
export function createMotionBlurPass(depthTexture) {
  const pass = new ShaderPass(MotionBlurShader);
  const u = pass.uniforms;
  u.tDepth.value = depthTexture;
  pass.enabled = false; // costs nothing until the aircraft is fast

  const current = new THREE.Matrix4();
  const previous = new THREE.Matrix4();
  const lastPosition = new THREE.Vector3();
  const centre = new THREE.Vector3();
  let lastTime = -Infinity;
  let smoothedStrength = 0;
  let qualityScale = 1.0;

  pass.setQualityScale = (scale) => {
    qualityScale = Math.max(0, Number(scale) || 0);
    if (qualityScale === 0) {
      smoothedStrength = 0;
      pass.enabled = false;
    }
  };

  pass.getStrength = () => smoothedStrength;

  pass.update = (camera, uav, dt) => {
    camera.updateMatrixWorld();
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const now = typeof performance !== 'undefined' ? performance.now() : lastTime + dt * 1000;
    // no history after a pause, a camera change or a reset
    const steady = now - lastTime < 120 && camera.position.distanceTo(lastPosition) < CUT;
    const active = Boolean(uav?.isActive?.()) && !uav?.physics?.state?.paused;
    const speed = active ? (uav.physics.state.airspeed || 0) : 0;

    let targetStrength = 0;
    if (steady && qualityScale > 0 && speed >= MOTION_BLUR_CONFIG.stationarySpeed) {
      const span = Math.max(0.1, MOTION_BLUR_CONFIG.maxSpeed - MOTION_BLUR_CONFIG.minSpeed);
      const t = THREE.MathUtils.clamp((speed - MOTION_BLUR_CONFIG.minSpeed) / span, 0, 1);
      // Even between stationarySpeed (0.25) and minSpeed (1.5), provide ultra-faint onset
      const lowWhisper = speed < MOTION_BLUR_CONFIG.minSpeed
        ? ((speed - MOTION_BLUR_CONFIG.stationarySpeed) / Math.max(0.1, MOTION_BLUR_CONFIG.minSpeed - MOTION_BLUR_CONFIG.stationarySpeed)) * 0.03
        : 0.03 + 0.97 * Math.pow(t, MOTION_BLUR_CONFIG.curvePower);
      targetStrength = lowWhisper * qualityScale;
    }

    if (!steady || qualityScale === 0) {
      smoothedStrength = 0;
    } else {
      const blend = 1 - Math.exp(-MOTION_BLUR_CONFIG.responseRate * Math.min(Math.max(dt, 1e-4), 0.1));
      smoothedStrength += (targetStrength - smoothedStrength) * blend;
      if (speed < MOTION_BLUR_CONFIG.stationarySpeed && smoothedStrength < 0.004) {
        smoothedStrength = 0;
      }
    }

    pass.enabled = smoothedStrength > 0.003;
    if (pass.enabled) {
      // the same streak length at 30, 60 or 120 frames per second
      u.uStrength.value = smoothedStrength * SHUTTER * Math.min(2, 1 / 60 / Math.max(dt, 1e-3));
      u.uToPrevious.value.copy(current).invert().premultiply(previous);
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uAspect.value = camera.aspect;

      centre.copy(uav.model.root.position).applyMatrix4(camera.matrixWorldInverse);
      const ahead = -centre.z;
      if (ahead < AIRCRAFT) {
        u.uCraft.value.set(0.5, 0.5, 9, 0); // nose camera: anything this close is the aircraft
      } else {
        centre.applyMatrix4(camera.projectionMatrix);
        const radius = (AIRCRAFT / ahead) * camera.projectionMatrix.elements[5] * 0.5;
        u.uCraft.value.set(centre.x * 0.5 + 0.5, centre.y * 0.5 + 0.5, radius, ahead);
      }
    } else {
      u.uStrength.value = 0;
    }
    previous.copy(current);
    lastPosition.copy(camera.position);
    lastTime = now;
  };
  return pass;
}
