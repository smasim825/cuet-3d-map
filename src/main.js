import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HalfResOcclusionPass, ScenePass } from './components/scenePasses.js';
import { createGradedOutputPass } from './components/postGrading.js';
import { createMotionBlurPass } from './components/motionBlur.js';
import { LIGHTING_ORDER, LIGHTING_PRESETS, QUALITY_ORDER, QUALITY_PRESETS } from './components/graphicsSettings.js';
import { createCuetMainGate } from './components/CuetMainGate.js';
import { createGateSurroundings } from './components/GateSurroundings.js';
import { createCampus } from './components/campus/index.js';
import { setTreeLodDistances, updateTreeDetail } from './components/campus/Trees.js';
import { batchStatic, freeze } from './components/staticBatch.js';
import { loadOuterHills } from './components/OuterHills.js';
import { createGroundMesh, drape } from './components/drape.js';
import { groundHeight } from './data/ground.js';
import { createClouds } from './components/Clouds.js';
import { createSkyDome, createAtmosphericScatterPass } from './components/atmosphere.js';
import { createFppVisitMode } from './components/FppVisitMode.js';
import { createColliders } from './uav/colliders.js';
import { createUavController } from './uav/uavController.js';
import { addMacroVariation, campusMaterials, setFoliageSunDirection, updateFoliage } from './components/campus/kit.js';
import { mainGate as gateLayout } from './data/campusLayout.js';
import { toScene, yaw } from './data/geo.js';

const container = document.getElementById('app');

const scene = new THREE.Scene();
let currentLightingKey = 'sunset';
let currentQualityKey = 'MEDIUM';
let baseFogDensity = LIGHTING_PRESETS.sunset.fogDensity;
let highAltFogDensity = LIGHTING_PRESETS.sunset.highAltFogDensity;
scene.background = new THREE.Color(LIGHTING_PRESETS.sunset.fogColor);
scene.fog = new THREE.FogExp2(LIGHTING_PRESETS.sunset.fogColor, baseFogDensity);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.3,
  1500
);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the scene is static; see followShadow()
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.65; // may look up from the ground; animate() keeps it above ground
controls.maxDistance = 900;

// Opening view: ?view= one of these keys; the default is gate.
const VIEWS = {
  gate: { from: [2, 3.2, 29], to: [2, 4, 4] },
  incubator: { from: [190, 3.2, -31], to: [197, 14, -90] },
  medical: { from: [-4.5, 1.8, -96], to: [-22, 5, -78] },
  hangout: { from: [-13.6, 1.8, -164.5], to: [-26, 1.8, -157] },
  field: { from: [-18.4, 1.8, -190], to: [-40, 2.2, -198] },
  chattar: { from: [5.4, 1.8, -190.5], to: [-3, 3.4, -208] },
  // north and east campus, in the order of the tour
  walkway: { from: [107.5, 1.8, -215], to: [100.5, 2.2, -226] },
  mural: { from: [153.5, 1.8, -212.6], to: [165, 2.3, -219.5] },
  booth: { from: [222, 1.8, -215.6], to: [210, 2, -203] },
  auditorium: { from: [274, 1.8, -223.5], to: [297, 3.4, -217.5] },
  academic5: { from: [319, 1.8, -260.2], to: [350, 6, -260.8] },
  construction: { from: [303, 1.8, -326], to: [318, 7, -372] },
  library: { from: [263, 1.8, -287.8], to: [249.5, 4.6, -296.5] },
  eme: { from: [220.4, 1.8, -439], to: [231, 3.8, -423] },
  halls: { from: [160, 1.8, -497.6], to: [176, 2.8, -513] },
  sufiaKamal: { from: [108.6, 1.8, -472.4], to: [111, 2.8, -484] },
  playground: { from: [-84, 1.8, -434.5], to: [-104, 1.9, -470] },
  gym: { from: [-108, 1.8, -424], to: [-127, 5, -443] },
  tsc: { from: [-54, 1.8, -222], to: [-57.5, 6.5, -249] },
  overview: { from: [150, 400, 60], to: [70, 0, -330] },
  map: { from: [95, 400, -60], to: [95, 0, -97] },
};
// The heights above are measured from the ground at each point.
for (const { from, to } of Object.values(VIEWS)) for (const p of [from, to]) p[1] += groundHeight(p[0], p[2]);
const params = new URLSearchParams(location.search);
const view = VIEWS[params.get('view')] ?? VIEWS.gate;
camera.position.set(...view.from);
controls.target.set(...view.to);

// Low-angle golden-hour sunlight (~17 deg elevation) by default; switchable to Daytime
const SUN = new THREE.Vector3(...LIGHTING_PRESETS.sunset.sunPos);
const sunDir = SUN.clone().normalize();
setFoliageSunDirection(sunDir);
const skyDome = createSkyDome(sunDir, LIGHTING_PRESETS.sunset.fogColor);
scene.add(skyDome);

const envCache = new Map();
function getSkyEnvironment(key) {
  if (envCache.has(key)) return envCache.get(key);
  const preset = LIGHTING_PRESETS[key];
  const dir = new THREE.Vector3(...preset.sunPos).normalize();
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  for (const [stop, col] of preset.envStops) grad.addColorStop(stop, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const sx = (Math.atan2(dir.z, dir.x) / (Math.PI * 2) + 0.5) * W;
  const sy = (0.5 - Math.asin(dir.y) / Math.PI) * H;
  for (const ox of [-W, 0, W]) {
    const cx = sx + ox;
    const glow = g.createRadialGradient(cx, sy, 2, cx, sy, 150);
    for (const [stop, col] of preset.envGlow) glow.addColorStop(stop, col);
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
  }

  const sky = new THREE.CanvasTexture(c);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(sky).texture;
  sky.dispose();
  pmrem.dispose();
  envCache.set(key, env);
  return env;
}
scene.environment = getSkyEnvironment('sunset');
scene.environmentIntensity = LIGHTING_PRESETS.sunset.envIntensity;

// Balanced 3-point outdoor lighting
const sunLight = new THREE.DirectionalLight(LIGHTING_PRESETS.sunset.sunColor, LIGHTING_PRESETS.sunset.sunIntensity);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.00025;

const hemiLight = new THREE.HemisphereLight(
  LIGHTING_PRESETS.sunset.hemiSky,
  LIGHTING_PRESETS.sunset.hemiGround,
  LIGHTING_PRESETS.sunset.hemiIntensity
);

const fillLight = new THREE.DirectionalLight(LIGHTING_PRESETS.sunset.fillColor, LIGHTING_PRESETS.sunset.fillIntensity);
fillLight.position.set(...LIGHTING_PRESETS.sunset.fillPos);

scene.add(sunLight, sunLight.target, hemiLight, fillLight);

// Post-processing pipeline controlled by LOW / MEDIUM / HIGH / ULTRA quality presets.
let useComposer = QUALITY_PRESETS[currentQualityKey].useComposer;
let currentWindStrength = QUALITY_PRESETS[currentQualityKey].windStrength;
const renderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth,
  window.innerHeight,
  { type: THREE.HalfFloatType, depthBuffer: false }
);
const composer = new EffectComposer(renderer, renderTarget);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
composer.setSize(window.innerWidth, window.innerHeight);

// The composer gives every pass its size; the occlusion pass halves its own.
const scenePass = new ScenePass(scene, camera);
const gtaoPass = new HalfResOcclusionPass(scenePass);
gtaoPass.blendIntensity = 0.54;
gtaoPass.updateGtaoMaterial({
  radius: 2.0,
  distanceExponent: 1.45,
  thickness: 1.6,
  scale: 1.0,
  samples: 6,
  distanceFallOff: 0.9,
});
gtaoPass.updatePdMaterial({
  lumaPhi: 10,
  depthPhi: 2,
  normalPhi: 3,
  radius: 4,
  samples: 4,
});
const atmosphericPass = createAtmosphericScatterPass(camera, sunDir, scenePass, gtaoPass);
// Streaks nearby ground during fast UAV flight; switched off otherwise
const motionBlurPass = createMotionBlurPass(scenePass.target.depthTexture);
// Selective HDR bloom: high threshold (> 1.0) isolates emissive lanterns & sun core only
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.floor(window.innerWidth / 2), Math.floor(window.innerHeight / 2)),
  0.24,
  0.45,
  1.08
);
const outputPass = createGradedOutputPass();
composer.addPass(scenePass);
composer.addPass(gtaoPass);
composer.addPass(atmosphericPass);
composer.addPass(motionBlurPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

const fpp = createFppVisitMode({
  camera,
  controls,
  domElement: renderer.domElement,
  views: VIEWS,
});

const uav = createUavController({
  scene,
  camera,
  controls,
  fpp,
});

// Top navigation bar: Fly UAV -> Start Race -> Enter FPP Visit -> Locations dropdown -> Quality Settings dropdown
const navBar = fpp.hud;
const LOCATIONS = [
  ['Main Gate', 'gate'],
  ['IT Incubator', 'incubator'],
  ['Medical Centre', 'medical'],
  ['Canteen Garden', 'hangout'],
  ['Central Field', 'field'],
  ['Goal Chattar', 'chattar'],
  ['Covered Walkway', 'walkway'],
  ['Mural', 'mural'],
  ['Auditorium', 'auditorium'],
  ['Academic Bldg 5', 'academic5'],
  ['Building Site', 'construction'],
  ['Central Library', 'library'],
  ['EEE / ME Building', 'eme'],
  ['Student Halls', 'halls'],
  ['Sufia Kamal Hall', 'sufiaKamal'],
  ['Playground', 'playground'],
  ['Gymnasium', 'gym'],
  ['TSC', 'tsc'],
  ['Whole Campus', 'overview'],
  ['Map View', 'map'],
];

const openDropdowns = new Set();
function closeAllDropdowns() {
  for (const d of openDropdowns) d.classList.remove('is-open');
  openDropdowns.clear();
}
window.addEventListener('pointerdown', (e) => {
  if (!e.target?.closest?.('.cuet-dropdown')) closeAllDropdowns();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') closeAllDropdowns();
});

let uavBtn = null;
let qualityBtn = null;
const qualityItemEls = new Map();
const skyItemEls = new Map();

if (navBar) {
  fpp.toggleBtn.addEventListener('click', () => {
    closeAllDropdowns();
    if (uav.isActive()) {
      uav.setActive(false);
      uavBtn?.classList.remove('is-active');
    }
  });

  // 1. Fly UAV
  uavBtn = document.createElement('button');
  uavBtn.className = 'cuet-btn cuet-btn--uav';
  uavBtn.textContent = 'Fly UAV (U)';
  uavBtn.addEventListener('click', (e) => {
    closeAllDropdowns();
    uav.toggle();
    uavBtn.classList.toggle('is-active', uav.isActive());
    e.currentTarget.blur();
  });

  // 2. Start Race
  const raceBtn = document.createElement('button');
  raceBtn.className = 'cuet-btn cuet-btn--race';
  raceBtn.textContent = 'Start Race';
  raceBtn.addEventListener('click', (e) => {
    closeAllDropdowns();
    uav.startRace();
    uavBtn.classList.toggle('is-active', uav.isActive());
    e.currentTarget.blur();
  });

  // 3. Enter FPP Visit is fpp.toggleBtn (already inside navBar)
  navBar.insertBefore(raceBtn, fpp.toggleBtn);
  navBar.insertBefore(uavBtn, raceBtn);

  // 4. Locations dropdown
  const locDropdown = document.createElement('div');
  locDropdown.className = 'cuet-dropdown';
  const locBtn = document.createElement('button');
  locBtn.className = 'cuet-btn';
  locBtn.textContent = 'Locations \u25BE';
  const locMenu = document.createElement('div');
  locMenu.className = 'cuet-dropdown-menu cuet-dropdown-menu--locations';

  for (const [label, key] of LOCATIONS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'cuet-dropdown-item';
    item.textContent = label;
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllDropdowns();
      if (uav.isActive()) {
        uav.setActive(false);
        uavBtn?.classList.remove('is-active');
      }
      if ((key === 'overview' || key === 'map') && fpp.isActive()) fpp.setActive(false);
      fpp.teleportTo(key);
      locBtn.textContent = `Location: ${label} \u25BE`;
      e.currentTarget.blur();
    });
    locMenu.appendChild(item);
  }

  locBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = !locDropdown.classList.contains('is-open');
    closeAllDropdowns();
    if (willOpen) {
      locDropdown.classList.add('is-open');
      openDropdowns.add(locDropdown);
    }
    e.currentTarget.blur();
  });
  locDropdown.append(locBtn, locMenu);
  navBar.appendChild(locDropdown);

  // 5. Quality Settings dropdown (Quality presets + Sky time-of-day)
  const qualDropdown = document.createElement('div');
  qualDropdown.className = 'cuet-dropdown';
  qualityBtn = document.createElement('button');
  qualityBtn.className = 'cuet-btn cuet-btn--setting';
  qualityBtn.textContent = 'Quality: Medium \u25BE';
  const qualMenu = document.createElement('div');
  qualMenu.className = 'cuet-dropdown-menu';

  const qualHeader = document.createElement('div');
  qualHeader.className = 'cuet-dropdown-label';
  qualHeader.textContent = 'Graphics Quality';
  qualMenu.appendChild(qualHeader);

  for (const key of QUALITY_ORDER) {
    const q = QUALITY_PRESETS[key];
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'cuet-dropdown-item';
    item.innerHTML = `<span>${q.label}</span><span data-check></span>`;
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      applyQuality(key);
      closeAllDropdowns();
      e.currentTarget.blur();
    });
    qualityItemEls.set(key, item);
    qualMenu.appendChild(item);
  }

  const divider = document.createElement('div');
  divider.className = 'cuet-dropdown-divider';
  qualMenu.appendChild(divider);

  const skyHeader = document.createElement('div');
  skyHeader.className = 'cuet-dropdown-label';
  skyHeader.textContent = 'Lighting / Sky';
  qualMenu.appendChild(skyHeader);

  for (const key of LIGHTING_ORDER) {
    const p = LIGHTING_PRESETS[key];
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'cuet-dropdown-item';
    item.innerHTML = `<span>${p.label}</span><span data-check></span>`;
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      applyLighting(key);
      closeAllDropdowns();
      e.currentTarget.blur();
    });
    skyItemEls.set(key, item);
    qualMenu.appendChild(item);
  }

  qualityBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = !qualDropdown.classList.contains('is-open');
    closeAllDropdowns();
    if (willOpen) {
      qualDropdown.classList.add('is-open');
      openDropdowns.add(qualDropdown);
    }
    e.currentTarget.blur();
  });

  const audioDivider = document.createElement('div');
  audioDivider.className = 'cuet-dropdown-divider';
  qualMenu.appendChild(audioDivider);

  const audioHeader = document.createElement('div');
  audioHeader.className = 'cuet-dropdown-label';
  audioHeader.textContent = 'Audio';
  qualMenu.appendChild(audioHeader);

  const soundItem = document.createElement('button');
  soundItem.type = 'button';
  soundItem.className = 'cuet-dropdown-item is-selected';
  soundItem.innerHTML = '<span>Sound Effects</span><span data-check>\u2713</span>';
  soundItem.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextMuted = !uav.sound.isMuted();
    uav.sound.setMuted(nextMuted);
    soundItem.classList.toggle('is-selected', !nextMuted);
    soundItem.querySelector('[data-check]').textContent = nextMuted ? '' : '\u2713';
    e.currentTarget.blur();
  });
  qualMenu.appendChild(soundItem);

  qualDropdown.append(qualityBtn, qualMenu);
  navBar.appendChild(qualDropdown);
}

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.code !== 'KeyU') return;
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
  closeAllDropdowns();
  uav.toggle();
  uavBtn?.classList.toggle('is-active', uav.isActive());
});

// The shadow map covers the area being looked at: tight close up, wide from afar.
let shadowSize = 0;
const shadowAt = new THREE.Vector3(Infinity, 0, 0);
function followShadow(force = false) {
  const target = uav.isActive() ? uav.getShadowTarget() : fpp.isActive() ? fpp.getShadowTarget() : controls.target;
  const reach = camera.position.distanceTo(target);
  const size = [32, 68, 135, 265].find((s) => reach < s * 0.9) ?? 265;
  const stepDist = currentQualityKey === 'LOW' ? size * 0.22 : uav.isActive() && size <= 32 ? 1.8 : size * 0.15;
  if (!force && size === shadowSize && shadowAt.distanceTo(target) < stepDist) return;
  shadowSize = size;
  shadowAt.copy(target);
  const cam = sunLight.shadow.camera;
  Object.assign(cam, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 2 + 340 });
  cam.updateProjectionMatrix();
  sunLight.shadow.normalBias = size * 0.0013;
  sunLight.target.position.copy(target).setY(groundHeight(target.x, target.z));
  sunLight.position.copy(SUN).setLength(size + 180).add(sunLight.target.position);
  renderer.shadowMap.needsUpdate = true;
}

const GROUND_SIZE = 2400;
const groundMaterial = campusMaterials().grass.clone();
// the shared texture repeats every few metres; the ground's own UVs run 0-1
for (const map of ['map', 'normalMap', 'roughnessMap']) {
  if (!groundMaterial[map]) continue;
  groundMaterial[map] = groundMaterial[map].clone();
  groundMaterial[map].repeat.multiplyScalar(GROUND_SIZE);
}
// the clone needs its own variation, or the wide field shows the tile repeat from the air
addMacroVariation(groundMaterial, 'outerGround', { scale: 0.012, strength: 0.14, tint: [1.08, 1.0, 0.78], tintStrength: 0.35, rough: 0.06 });
const ground = createGroundMesh(GROUND_SIZE, -0.03, groundMaterial);
scene.add(ground);

// The gate model has its own units; the layout says how big it is and where it stands.
const { scale, modelCentreX, front } = gateLayout;
const toModel = (p) => {
  const { x, z } = toScene([p[0] - front[0], p[1] - front[1]]);
  return [x / scale + modelCentreX, z / scale];
};
const wallLeft = gateLayout.wallLeft.map(toModel);
const seatLeft = gateLayout.seatLeft.map(toModel);

// ?detail=blockout shows the massing model only.
const detail = params.get('detail') === 'blockout' ? 'blockout' : 'full';
const mainGate = createCuetMainGate({
  detail,
  site: {
    wallLeft,
    wallRight: gateLayout.wallRight.map(toModel),
    seatLeft,
    bedLeft: [...seatLeft, ...wallLeft.slice(0, -1), [-0.5, wallLeft[wallLeft.length - 1][1]]],
    lampLeft: toModel(gateLayout.lampLeft),
  },
});
const gateSite = new THREE.Group();
gateSite.name = 'mainGateSite';
mainGate.position.x = -modelCentreX;
gateSite.add(mainGate);
gateSite.scale.setScalar(scale);
const stand = toScene(front);
gateSite.position.set(stand.x, 0, stand.z);
gateSite.rotation.y = yaw(gateLayout.yaw);
const campus = createCampus();
const surroundings = createGateSurroundings();
drape(surroundings);
scene.add(gateSite, surroundings, campus);
// Everything is modelled on flat ground: set it on the terrain, then bake still
// meshes that share a material into far fewer draw calls.
for (const site of [gateSite, campus]) {
  drape(site);
  batchStatic(site);
  freeze(site);
}

uav.physics.setColliders(createColliders({ gate: gateSite, trees: campus.children.filter((g) => /trees/i.test(g.name)) }));

const clouds = createClouds(sunDir);
scene.add(clouds);

let outerHillsGroup = null;
// The hills arrive after the campus, which works without them.
loadOuterHills(sunDir)
  .then((hills) => {
    outerHillsGroup = hills;
    scene.add(hills);
    if (currentLightingKey !== 'sunset') hills.setSunDirection?.(sunDir);
  })
  .catch((err) => console.warn('Outer hills not loaded:', err));

function applyLighting(key) {
  const preset = LIGHTING_PRESETS[key];
  if (!preset) return;
  currentLightingKey = key;
  SUN.set(...preset.sunPos);
  sunDir.copy(SUN).normalize();
  setFoliageSunDirection(sunDir);

  sunLight.color.setHex(preset.sunColor);
  sunLight.intensity = preset.sunIntensity;
  hemiLight.color.setHex(preset.hemiSky);
  hemiLight.groundColor.setHex(preset.hemiGround);
  hemiLight.intensity = preset.hemiIntensity;
  fillLight.color.setHex(preset.fillColor);
  fillLight.intensity = preset.fillIntensity;
  fillLight.position.set(...preset.fillPos);

  baseFogDensity = preset.fogDensity;
  highAltFogDensity = preset.highAltFogDensity;
  scene.background.setHex(preset.fogColor);
  scene.fog.color.setHex(preset.fogColor);
  scene.environment = getSkyEnvironment(key);
  scene.environmentIntensity = preset.envIntensity;
  renderer.toneMappingExposure = preset.exposure;

  skyDome.applyLighting(preset, sunDir);
  atmosphericPass.applyLighting(preset, sunDir);
  clouds.applyLighting(preset, sunDir);
  uav.sound?.setTimeOfDay(key);
  outerHillsGroup?.setSunDirection?.(sunDir);
  followShadow(true);

  for (const [k, el] of skyItemEls) {
    const sel = k === key;
    el.classList.toggle('is-selected', sel);
    el.querySelector('[data-check]').textContent = sel ? '\u2713' : '';
  }
}

function applyQuality(key) {
  const q = QUALITY_PRESETS[key];
  if (!q) return;
  currentQualityKey = key;
  useComposer = q.useComposer;
  currentWindStrength = q.windStrength;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.dpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, q.composerDpr));
  composer.setSize(window.innerWidth, window.innerHeight);

  if (sunLight.shadow.mapSize.x !== q.shadowMapSize) {
    sunLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    sunLight.shadow.map?.dispose();
    sunLight.shadow.map = null;
  }
  followShadow(true);

  gtaoPass.enabled = q.ao;
  if (q.ao) {
    gtaoPass.updateGtaoMaterial({
      radius: 2.0,
      distanceExponent: 1.45,
      thickness: 1.6,
      scale: 1.0,
      samples: q.aoSamples,
      distanceFallOff: 0.9,
    });
  }
  bloomPass.enabled = q.bloom;
  atmosphericPass.setShaftsEnabled(q.shafts);
  motionBlurPass.setQualityScale(q.motionBlurScale);
  clouds.setQualityEnabled(q.clouds);
  setTreeLodDistances(q.treeLod[0], q.treeLod[1]);

  if (qualityBtn) {
    qualityBtn.textContent = `Quality: ${q.label} \u25BE`;
    qualityBtn.className = key === 'LOW' ? 'cuet-btn' : 'cuet-btn cuet-btn--setting';
  }
  for (const [k, el] of qualityItemEls) {
    const sel = k === key;
    el.classList.toggle('is-selected', sel);
    el.querySelector('[data-check]').textContent = sel ? '\u2713' : '';
  }
}

applyLighting(currentLightingKey);
applyQuality(currentQualityKey);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  // also while Post-FX is off, so that turning it on after a resize fits the window
  composer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  updateFoliage(clock.elapsedTime, currentWindStrength);
  uav.update(dt);
  if (!uav.isActive()) {
    if (fpp.isActive()) {
      fpp.update(dt);
    } else {
      controls.update();
      const floor = 0.6 + groundHeight(camera.position.x, camera.position.z);
      if (camera.position.y < floor) {
        camera.position.y = floor;
        camera.lookAt(controls.target);
      }
    }
  }
  followShadow();
  // From high up a far near-plane keeps the thin ground layers from flickering.
  // The chase camera keeps it close, or it would cut into the aircraft.
  const above = camera.position.y - groundHeight(camera.position.x, camera.position.z);
  const near = THREE.MathUtils.clamp(above * 0.05, 0.2, uav.isActive() ? 1.5 : 10);
  if (Math.abs(near - camera.near) > 0.02) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  // Keep sky dome centered on camera and soften fog at high Map View altitudes
  skyDome.position.copy(camera.position);
  clouds.update(camera);
  updateTreeDetail(camera);
  const altFactor = THREE.MathUtils.clamp((camera.position.y - 60) / 300, 0, 1);
  scene.fog.density = THREE.MathUtils.lerp(baseFogDensity, highAltFogDensity, altFactor);
  if (useComposer) {
    if (gtaoPass.enabled) {
      // Attenuate AO at high bird's-eye altitudes so Map View stays crisp and bright
      gtaoPass.blendIntensity = 0.54 * THREE.MathUtils.clamp(1 - (camera.position.y - 80) / 220, 0.18, 1);
    }
    atmosphericPass.update(camera);
    motionBlurPass.update(camera, uav, dt);
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

animate();

if (import.meta.env.DEV) {
  window.__campus = {
    THREE,
    scene,
    camera,
    controls,
    renderer,
    composer,
    gtaoPass,
    atmosphericPass,
    motionBlurPass,
    bloomPass,
    scenePass,
    updateTreeDetail,
    groundHeight,
    skyDome,
    sunLight,
    hemiLight,
    fillLight,
    mainGate,
    uav,
    followShadow,
    applyQuality,
    applyLighting,
  };
}
