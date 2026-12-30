import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HalfResOcclusionPass, ScenePass } from './components/scenePasses.js';
import { createGradedOutputPass } from './components/postGrading.js';
import { createMotionBlurPass } from './components/motionBlur.js';
import { createCuetMainGate } from './components/CuetMainGate.js';
import { createGateSurroundings } from './components/GateSurroundings.js';
import { createCampus } from './components/campus/index.js';
import { updateTreeDetail } from './components/campus/Trees.js';
import { batchStatic, freeze } from './components/staticBatch.js';
import { loadOuterHills } from './components/OuterHills.js';
import { createGroundMesh, drape } from './components/drape.js';
import { groundHeight } from './data/ground.js';
import { createClouds } from './components/Clouds.js';
import { createSkyDome, createAtmosphericScatterPass } from './components/atmosphere.js';
import { createFppVisitMode } from './components/FppVisitMode.js';
import { createColliders } from './uav/colliders.js';
import { createUavController } from './uav/uavController.js';
import { campusMaterials, setFoliageSunDirection } from './components/campus/kit.js';
import { mainGate as gateLayout } from './data/campusLayout.js';
import { toScene, yaw } from './data/geo.js';

const container = document.getElementById('app');

const scene = new THREE.Scene();
const FOG_COLOR = 0xe4c7a4;
const BASE_FOG_DENSITY = 0.00105;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, BASE_FOG_DENSITY);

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

// Low-angle golden-hour sunlight (~17 deg elevation) casting long architectural shadows
const SUN = new THREE.Vector3(-36, 13.5, 28);
const sunDir = SUN.clone().normalize();
setFoliageSunDirection(sunDir);
const skyDome = createSkyDome(sunDir, FOG_COLOR);
scene.add(skyDome);

// Golden-hour reflection environment matching the sky dome with warm ground bounce.
function createSkyEnvironment() {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#38639c');
  grad.addColorStop(0.24, '#6d99cc');
  grad.addColorStop(0.41, '#dda992');
  grad.addColorStop(0.5, '#e4c7a4');
  grad.addColorStop(0.56, '#6b6452');
  grad.addColorStop(1, '#544d42');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Warm low-angle solar highlight matching SUN direction
  const sx = (Math.atan2(sunDir.z, sunDir.x) / (Math.PI * 2) + 0.5) * W;
  const sy = (0.5 - Math.asin(sunDir.y) / Math.PI) * H;
  for (const ox of [-W, 0, W]) {
    const cx = sx + ox;
    const glow = g.createRadialGradient(cx, sy, 2, cx, sy, 150);
    glow.addColorStop(0, 'rgba(255, 238, 198, 0.96)');
    glow.addColorStop(0.2, 'rgba(255, 222, 168, 0.52)');
    glow.addColorStop(0.55, 'rgba(255, 206, 148, 0.16)');
    glow.addColorStop(1, 'rgba(255, 206, 148, 0)');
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
  return env;
}
scene.environment = createSkyEnvironment();
scene.environmentIntensity = 0.78;

// Balanced golden-hour 3-point lighting: warm low sun + cool pastel sky fill keeps greens natural
const sunLight = new THREE.DirectionalLight(0xffcf94, 2.85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.00025;

const hemiLight = new THREE.HemisphereLight(0xa4c4e8, 0x826d54, 0.85);

const fillLight = new THREE.DirectionalLight(0x9cbce2, 0.42);
fillLight.position.set(36, 16, -28);

scene.add(sunLight, sunLight.target, hemiLight, fillLight);

// Optional post-processing pipeline (toggled off by default so laptops stay at smooth 60 FPS).
let postFxEnabled = false;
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

// Buttons for the newer places, in the same bar as the visit mode's own.
const navBar = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Map View')?.parentElement;
for (const [label, key] of [['Medical Centre', 'medical'], ['Canteen Garden', 'hangout'], ['Central Field', 'field'], ['Goal Chattar', 'chattar'],
  ['Covered Walkway', 'walkway'], ['Mural', 'mural'], ['Auditorium', 'auditorium'], ['Academic Bldg 5', 'academic5'], ['Building Site', 'construction'],
  ['Central Library', 'library'], ['EEE / ME Building', 'eme'], ['Student Halls', 'halls'], ['Sufia Kamal Hall', 'sufiaKamal'], ['Playground', 'playground'],
  ['Gymnasium', 'gym'], ['TSC', 'tsc'], ['Whole Campus', 'overview']]) {
  if (!navBar) break;
  const b = navBar.lastElementChild.cloneNode();
  b.textContent = label;
  b.addEventListener('click', () => {
    if (uav.isActive()) uav.setActive(false);
    // the overview is an aerial view, so leave the visit mode the way Map View does
    if (key === 'overview' && fpp.isActive()) fpp.setActive(false);
    fpp.teleportTo(key);
  });
  navBar.insertBefore(b, navBar.lastElementChild);
}
if (navBar) {
  for (const existing of navBar.querySelectorAll('button')) {
    existing.addEventListener('click', () => {
      if (uav.isActive()) uav.setActive(false);
    });
  }
  const uavBtn = navBar.lastElementChild.cloneNode();
  uavBtn.textContent = 'Fly UAV (U)';
  uavBtn.addEventListener('click', () => uav.toggle());
  const raceBtn = navBar.lastElementChild.cloneNode();
  raceBtn.textContent = 'Start Race';
  raceBtn.addEventListener('click', () => uav.startRace());
  navBar.insertBefore(raceBtn, navBar.firstElementChild);
  navBar.insertBefore(uavBtn, navBar.firstElementChild);
}
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.code !== 'KeyU') return;
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
  uav.toggle();
});

if (navBar) {
  const fxBtn = navBar.lastElementChild.cloneNode();
  fxBtn.textContent = 'Post-FX: Off';
  fxBtn.style.background = 'rgba(15,23,42,0.85)';
  fxBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    postFxEnabled = !postFxEnabled;
    fxBtn.textContent = postFxEnabled ? 'Post-FX: On' : 'Post-FX: Off';
    fxBtn.style.background = postFxEnabled ? '#0f766e' : 'rgba(15,23,42,0.85)';
  });
  navBar.appendChild(fxBtn);
}

// The shadow map covers the area being looked at: tight close up, wide from afar.
let shadowSize = 0;
const shadowAt = new THREE.Vector3(Infinity, 0, 0);
function followShadow() {
  const target = uav.isActive() ? uav.getShadowTarget() : fpp.isActive() ? fpp.getShadowTarget() : controls.target;
  const reach = camera.position.distanceTo(target);
  const size = [32, 68, 135, 265].find((s) => reach < s * 0.9) ?? 265;
  if (size === shadowSize && shadowAt.distanceTo(target) < size * 0.15) return;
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

// The hills arrive after the campus, which works without them.
loadOuterHills(sunDir)
  .then((hills) => scene.add(hills))
  .catch((err) => console.warn('Outer hills not loaded:', err));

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
  scene.fog.density = THREE.MathUtils.lerp(BASE_FOG_DENSITY, 0.00038, altFactor);
  if (postFxEnabled) {
    // Attenuate AO at high bird's-eye altitudes so Map View stays crisp and bright
    gtaoPass.blendIntensity = 0.54 * THREE.MathUtils.clamp(1 - (camera.position.y - 80) / 220, 0.18, 1);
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
  };
}
