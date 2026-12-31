import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Realistic golden-hour architectural sky dome:
 * pastel blue zenith -> powdery blue -> delicate peach -> warm pale-gold horizon.
 * Uses THREE.Color uniforms so linear-space horizon color matches scene.fog identically.
 */
export function createSkyDome(sunDir, horizonHex = 0xe4c7a4) {
  const mat = new THREE.ShaderMaterial({
    name: 'skyDomeMaterial',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uZenithColor: { value: new THREE.Color(0x38639c) },
      uMidSkyColor: { value: new THREE.Color(0x6d99cc) },
      uPeachColor: { value: new THREE.Color(0xdda992) },
      uAntiSolarColor: { value: new THREE.Color(0xb9b0c2) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uWarmHazeColor: { value: new THREE.Color(0xf5cf96) },
      uSunColor: { value: new THREE.Color(0xffe5b4) },
      uCloudColor: { value: new THREE.Color(0xfaede0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = position;
        // on the far plane: drawn last, only where nothing covers it
        gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uPeachColor;
      uniform vec3 uAntiSolarColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uWarmHazeColor;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, 0.0, 1.0);

        // Bring blue/peach/gold transitions into the camera-visible elevation band (0.0 -> 0.45)
        vec2 dirXZ = normalize(dir.xz + vec2(1e-5));
        vec2 sunXZ = normalize(uSunDir.xz + vec2(1e-5));
        float azim = max(dot(dirXZ, sunXZ), 0.0);
        float antiAzim = max(-dot(dirXZ, sunXZ), 0.0);

        float peachMix = smoothstep(0.0, 0.15, elev);
        float blueMix = smoothstep(0.08, 0.30, elev);
        float zenMix = smoothstep(0.28, 0.78, elev);
        vec3 bandColor = mix(uPeachColor, uAntiSolarColor, antiAzim * 0.45);
        vec3 sky = mix(uHorizonColor, bandColor, peachMix * 0.72);
        sky = mix(sky, uMidSkyColor, blueMix);
        sky = mix(sky, uZenithColor, zenMix);

        // Soft warm pale-gold glow spreading near the low sun's azimuth
        float horizonBand = exp(-elev * 5.2);
        sky = mix(sky, uWarmHazeColor, horizonBand * pow(azim, 1.8) * 0.38);

        // Warm golden Mie solar aureole and crisp subtle sun disc (non-overexposed)
        float sunCos = max(dot(dir, uSunDir), 0.0);
        float wideGlow = pow(sunCos, 8.0) * 0.18;
        float coreGlow = pow(sunCos, 64.0) * 0.36;
        float disc = smoothstep(0.9991, 0.99982, sunCos) * 1.25;
        sky += uSunColor * (wideGlow + coreGlow + disc);

        // Delicate high-altitude cirrus wisps tinted warm near the sun and cool-neutral opposite
        if (dir.y > 0.06) {
          vec2 uv = dir.xz / (dir.y + 0.18);
          float c1 = valueNoise(uv * 1.3 + vec2(2.1, -1.4));
          float c2 = valueNoise(uv * 2.8 + vec2(-3.7, 4.2));
          float wisps = smoothstep(0.57, 0.87, c1 * 0.68 + c2 * 0.32);
          float fade = smoothstep(0.09, 0.34, dir.y) * smoothstep(0.96, 0.52, elev);
          vec3 cloudTint = mix(uCloudColor, uWarmHazeColor, pow(azim, 2.0) * 0.34);
          sky = mix(sky, cloudTint, wisps * fade * 0.11);
        }

        // Smoothly match fog color at and below the horizon
        float below = smoothstep(0.0, -0.05, dir.y);
        sky = mix(sky, uHorizonColor, below);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1350, 32, 20), mat);
  dome.name = 'skyDome';
  dome.frustumCulled = false;
  dome.castShadow = false;
  dome.receiveShadow = false;
  dome.renderOrder = 1;
  dome.applyLighting = (preset, nextSunDir) => {
    const u = mat.uniforms;
    u.uSunDir.value.copy(nextSunDir).normalize();
    u.uZenithColor.value.setHex(preset.sky.zenith);
    u.uMidSkyColor.value.setHex(preset.sky.midSky);
    u.uPeachColor.value.setHex(preset.sky.peach);
    u.uAntiSolarColor.value.setHex(preset.sky.antiSolar);
    u.uHorizonColor.value.setHex(preset.sky.horizon);
    u.uWarmHazeColor.value.setHex(preset.sky.warmHaze);
    u.uSunColor.value.setHex(preset.sky.sun);
    u.uCloudColor.value.setHex(preset.sky.cloud);
  };
  return dome;
}

const AtmosphericScatterShader = {
  name: 'AtmosphericScatterShader',
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    tOcclusion: { value: null }, // half size
    tSurfaces: { value: null }, // half size, depth in w
    occlusion: { value: 1 },
    cameraProjectionMatrixInverse: { value: new THREE.Matrix4() },
    cameraWorldMatrix: { value: new THREE.Matrix4() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunScreenPos: { value: new THREE.Vector2(0.5, 0.5) },
    sunVisibility: { value: 0.0 },
    scatterStrength: { value: 0.14 },
    hazeStrength: { value: 0.16 },
    hazeTint: { value: new THREE.Color(0xffe8c2) },
    shaftTint: { value: new THREE.Color(0xffe3ad) },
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
    uniform highp sampler2D tDepth;
    uniform sampler2D tOcclusion;
    uniform highp sampler2D tSurfaces;
    uniform float occlusion;
    uniform mat4 cameraProjectionMatrixInverse;
    uniform mat4 cameraWorldMatrix;
    uniform vec3 sunDir;
    uniform vec2 sunScreenPos;
    uniform float sunVisibility;
    uniform float scatterStrength;
    uniform float hazeStrength;
    uniform vec3 hazeTint;
    uniform vec3 shaftTint;
    varying vec2 vUv;

    float interleavedGradientNoise(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    vec3 reconstructViewPos(vec2 uv, float depth) {
      vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
      vec4 view = cameraProjectionMatrixInverse * clip;
      return view.xyz / max(view.w, 1e-5);
    }

    // Enlarges the half-size occlusion, using only neighbours on the same surface
    float occlusionAt(float viewZ) {
      vec2 at = (gl_FragCoord.xy - 0.5) * 0.5;
      ivec2 corner = ivec2(floor(at));
      vec2 f = at - vec2(corner);
      ivec2 last = textureSize(tOcclusion, 0) - 1;
      float sum = 0.0;
      float total = 0.0;
      for (int i = 0; i < 4; i++) {
        ivec2 o = ivec2(i & 1, i >> 1);
        ivec2 p = min(corner + o, last);
        float z = reconstructViewPos(vec2(0.5), texelFetch(tSurfaces, p, 0).w).z;
        vec2 b = mix(1.0 - f, f, vec2(o));
        float w = (b.x * b.y + 0.001) / (0.004 + abs(z / viewZ - 1.0));
        sum += texelFetch(tOcclusion, p, 0).r * w;
        total += w;
      }
      return sum / total;
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 color = base.rgb;

      float fragDepth = texture2D(tDepth, vUv).x;
      vec3 viewPos = reconstructViewPos(vUv, fragDepth);
      if (occlusion > 0.001 && fragDepth < 1.0) color *= mix(1.0, occlusionAt(viewPos.z), occlusion);
      float dist = length(viewPos);
      vec3 worldDir = normalize((cameraWorldMatrix * vec4(viewPos, 0.0)).xyz);

      // Subtle Mie aerial haze on distant geometry only
      if (fragDepth < 0.9999 && dist < 950.0) {
        float distFactor = smoothstep(55.0, 540.0, dist);
        float phase = pow(max(dot(worldDir, sunDir), 0.0), 3.5);
        color = mix(color, hazeTint, distFactor * phase * hazeStrength);
      }

      // Subtle screen-space crepuscular sun-shafts (8 depth samples, zero extra pass)
      if (sunVisibility > 0.01) {
        vec2 delta = (sunScreenPos - vUv) / 8.0;
        float jitter = interleavedGradientNoise(gl_FragCoord.xy);
        vec2 sampleUv = vUv + delta * jitter;
        float illumination = 0.0;
        float decay = 1.0;

        for (int i = 0; i < 8; i++) {
          vec2 clamped = clamp(sampleUv, 0.0, 1.0);
          float d = texture2D(tSurfaces, clamped).w;
          float isSky = step(0.999, d);
          if (isSky < 0.5) {
            float sampleDist = length(reconstructViewPos(clamped, d));
            isSky = step(950.0, sampleDist);
          }
          illumination += isSky * decay;
          decay *= 0.86;
          sampleUv += delta;
        }

        float shafts = illumination / 8.0;
        float radialFalloff = exp(-length(vUv - sunScreenPos) * 2.2);
        // Keep shafts strongest over sky edges, roofs, and distant canopy silhouettes
        float surfaceMask = fragDepth > 0.999 ? 0.55 : smoothstep(10.0, 90.0, dist);
        color += shaftTint * shafts * radialFalloff * surfaceMask * scatterStrength * sunVisibility;
      }

      gl_FragColor = vec4(color, base.a);
    }
  `,
};

/**
 * Joins the scene with its ambient occlusion, then adds subtle Mie aerial haze and
 * lightweight crepuscular sun shafts, all in one full-size pass.
 */
export function createAtmosphericScatterPass(camera, sunDir, scenePass, occlusionPass) {
  const pass = new ShaderPass(AtmosphericScatterShader);
  const normSun = sunDir.clone().normalize();
  pass.uniforms.tDepth.value = scenePass.target.depthTexture;
  pass.uniforms.tOcclusion.value = occlusionPass.pdRenderTarget.texture;
  pass.uniforms.tSurfaces.value = occlusionPass.normalRenderTarget.texture;
  // reads the scene itself, not the composer's copy
  pass.render = (renderer, writeBuffer) => ShaderPass.prototype.render.call(pass, renderer, writeBuffer, scenePass.target);
  pass.uniforms.sunDir.value.copy(normSun);

  const forward = new THREE.Vector3();
  const sunWorld = new THREE.Vector3();
  let shaftsEnabled = true;

  pass.setShaftsEnabled = (enabled) => {
    shaftsEnabled = Boolean(enabled);
  };

  pass.applyLighting = (preset, nextSunDir) => {
    normSun.copy(nextSunDir).normalize();
    pass.uniforms.sunDir.value.copy(normSun);
    pass.uniforms.hazeTint.value.setHex(preset.scatter.hazeTint);
    pass.uniforms.shaftTint.value.setHex(preset.scatter.shaftTint);
    pass.uniforms.scatterStrength.value = preset.scatter.scatterStrength;
    pass.uniforms.hazeStrength.value = preset.scatter.hazeStrength;
  };

  pass.update = (cam) => {
    pass.uniforms.occlusion.value = occlusionPass.enabled ? occlusionPass.blendIntensity : 0;
    cam.updateMatrixWorld();
    cam.getWorldDirection(forward);
    sunWorld.copy(cam.position).addScaledVector(normSun, 1000).project(cam);

    const sx = sunWorld.x * 0.5 + 0.5;
    const sy = sunWorld.y * 0.5 + 0.5;
    pass.uniforms.sunScreenPos.value.set(sx, sy);

    if (shaftsEnabled && occlusionPass.enabled) {
      const facing = THREE.MathUtils.smoothstep(forward.dot(normSun), 0.1, 0.65);
      const altAtten = THREE.MathUtils.clamp(1 - (cam.position.y - 80) / 220, 0.15, 1);
      pass.uniforms.sunVisibility.value = facing * altAtten;
    } else {
      pass.uniforms.sunVisibility.value = 0;
    }

    pass.uniforms.cameraProjectionMatrixInverse.value.copy(cam.projectionMatrixInverse);
    pass.uniforms.cameraWorldMatrix.value.copy(cam.matrixWorld);
  };

  pass.update(camera);
  return pass;
}
