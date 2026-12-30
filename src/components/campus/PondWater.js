import * as THREE from 'three';
import { distanceToPath, inside } from '../../data/geo.js';
import { campusMaterials, foliageSunDir, plan } from './kit.js';

/*
 * Animated pond surface. One flat mesh and one draw call per pond, with no extra
 * render passes: the sky is a formula, the ripples are three slides of the
 * normal map already used on campus, and the distance to the bank is a small
 * texture computed once when the pond is built.
 */
const GRID = 96; // samples along each side of the shore-distance texture

function shoreTexture(pts, [w, s, e, n], reach) {
  const ring = [...pts, pts[0]];
  const data = new Uint8Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const p = [w + ((i + 0.5) / GRID) * (e - w), s + ((j + 0.5) / GRID) * (n - s)];
      data[j * GRID + i] = inside(p, pts) ? Math.min(255, (distanceToPath(p, ring) / reach) * 255) : 0;
    }
  }
  const t = new THREE.DataTexture(data, GRID, GRID, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vPlan;
  #include <common>
  #include <fog_pars_vertex>
  #include <shadowmap_pars_vertex>
  void main() {
    vPlan = vec2(position.x, -position.z);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorld = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <shadowmap_vertex>
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform float uTime, uReach, uFoam, uRipple;
  uniform vec4 uBounds;
  uniform sampler2D uShore, uNormals;
  uniform vec3 uSunDir, uDeep, uShallow, uHorizon, uPeach, uSky, uZenith, uSun, uBank, uFoamColor;
  varying vec3 vWorld;
  varying vec2 vPlan;
  #include <common>
  #include <packing>
  #include <fog_pars_fragment>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>

  // the bands of the sky dome, without its clouds
  vec3 skyColor(vec3 d) {
    float e = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(uHorizon, uPeach, smoothstep(0.0, 0.15, e) * 0.72);
    c = mix(c, uSky, smoothstep(0.08, 0.30, e));
    return mix(c, uZenith, smoothstep(0.28, 0.78, e));
  }

  void main() {
    float shore = texture2D(uShore, (vPlan - uBounds.xy) / uBounds.zw).r * uReach;
    vec3 toEye = cameraPosition - vWorld;
    float dist = length(toEye);
    vec3 view = toEye / dist;
    float lit = getShadowMask();

    // ripples crossing from three directions
    vec2 p = vWorld.xz;
    vec3 a = texture2D(uNormals, p / 5.3 + uTime * vec2(0.021, 0.013)).xyz;
    vec3 b = texture2D(uNormals, p.yx / 3.1 + uTime * vec2(-0.027, 0.019)).xyz;
    vec3 c = texture2D(uNormals, (p + p.yx * vec2(0.6, -0.6)) / 13.0 + uTime * vec2(0.006, -0.011)).xyz;
    vec2 slope = (a.xy - 0.5) + (b.yx - 0.5) * 0.8 + (c.xy - 0.5) * 1.2;
    slope *= uRipple / (1.0 + dist * 0.012);
    vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));

    // green-teal body, clearer at the bank and when looking straight down
    float depth = 1.0 - exp(-3.2 * shore / uReach);
    vec3 body = mix(uShallow, uDeep, depth * mix(1.0, 0.82, view.y));
    body *= (1.0 + 0.7 * (slope.x + slope.y)) * mix(0.55, 1.0, lit);

    // Fresnel reflection of the sky, with the dark bank near the horizon
    float facing = max(dot(normal, view), 0.0);
    float fresnel = 0.03 + 0.97 * pow(1.0 - facing, 5.0);
    vec3 r = reflect(-view, normal);
    r.y = abs(r.y);
    vec3 sky = mix(uBank, skyColor(r), smoothstep(0.02, 0.2, r.y) * 0.75 + 0.25);
    vec3 color = mix(body, sky, min(fresnel, 0.85));
    float sun = max(dot(r, uSunDir), 0.0);
    color += uSun * (pow(sun, 420.0) * 2.2 + pow(sun, 40.0) * 0.10) * lit;

    // broken foam that laps slowly at the bank
    float lap = sin(uTime * 0.7 + (c.x + c.y) * 14.0) * 0.5 + 0.5;
    float edge = shore + (a.x - 0.5 + b.y - 0.5) * uFoam * 3.2;
    float width = uFoam * (0.65 + 0.5 * lap);
    float foam = 1.0 - smoothstep(0.0, width + fwidth(shore), edge);
    foam *= 0.35 + 0.65 * smoothstep(0.42, 0.6, b.x * 0.5 + c.y * 0.5); // gaps along the bank
    color = mix(color, uFoamColor * mix(0.6, 1.0, lit), foam * 0.34);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/**
 * Water filling `outline` (plan [east, north]) at height `y`.
 * reach: metres from the bank to full depth; foam: width of the foam line.
 */
export function createPondWater(name, outline, y, { reach = 9, foam = 0.45, ripple = 0.26 } = {}) {
  const pts = outline.map(([e, n]) => [e, n]);
  const [es, ns] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const box = [Math.min(...es) - 0.5, Math.min(...ns) - 0.5, Math.max(...es) + 0.5, Math.max(...ns) + 0.5];

  const geometry = new THREE.ShapeGeometry(new THREE.Shape(plan(pts).map((p) => new THREE.Vector2(p.x, -p.y))));
  geometry.rotateX(-Math.PI / 2).translate(0, y, 0);

  const color = (hex) => ({ value: new THREE.Color(hex) });
  const uTime = { value: 0 };
  const material = new THREE.ShaderMaterial({
    name: 'pondWater',
    fog: true,
    lights: true, // only for the shadows of trees and buildings
    vertexShader,
    fragmentShader,
    uniforms: {
      ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog, THREE.UniformsLib.lights]),
      uTime,
      uReach: { value: reach },
      uFoam: { value: foam },
      uRipple: { value: ripple },
      uBounds: { value: new THREE.Vector4(box[0], box[1], box[2] - box[0], box[3] - box[1]) },
      uShore: { value: shoreTexture(pts, box, reach) },
      uNormals: { value: campusMaterials().water.normalMap },
      uSunDir: { value: foliageSunDir },
      uDeep: color(0x1c4338),
      uShallow: color(0x55734f),
      uHorizon: color(0xe4c7a4),
      uPeach: color(0xdda992),
      uSky: color(0x6d99cc),
      uZenith: color(0x38639c),
      uSun: color(0xffdfae),
      uBank: color(0x2f4326),
      uFoamColor: color(0xc9cfb8),
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = `water:${name}`;
  // runs only while the pond is in view
  mesh.onBeforeRender = () => { uTime.value = performance.now() / 1000; };
  return mesh;
}
