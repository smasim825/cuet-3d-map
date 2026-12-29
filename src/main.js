import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createCuetMainGate } from './components/CuetMainGate.js';
import { createGateSurroundings } from './components/GateSurroundings.js';
import { createCampus } from './components/campus/index.js';
import { campusMaterials } from './components/campus/kit.js';
import { mainGate as gateLayout } from './data/campusLayout.js';
import { toScene, yaw } from './data/geo.js';

const container = document.getElementById('app');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd9ee);
scene.fog = new THREE.Fog(0xbfd9ee, 160, 760);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.3,
  1500
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the scene is static; see followShadow()
renderer.toneMapping = THREE.NeutralToneMapping;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.65; // may look up from the ground; animate() keeps it above ground
controls.maxDistance = 600;

// Opening view: ?view=gate (default), incubator or map.
const VIEWS = {
  gate: { from: [2, 3.2, 29], to: [2, 4, 4] },
  incubator: { from: [190, 3.2, -31], to: [197, 14, -90] },
  map: { from: [95, 330, 60], to: [95, 0, -45] },
};
const params = new URLSearchParams(location.search);
const view = VIEWS[params.get('view')] ?? VIEWS.gate;
camera.position.set(...view.from);
controls.target.set(...view.to);

// Sky-coloured environment: soft fill light, and something for metal to reflect.
function createSkyEnvironment() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#b4cbe2');
  grad.addColorStop(0.47, '#f2f5f7');
  grad.addColorStop(0.52, '#8f8b80');
  grad.addColorStop(1, '#8c867b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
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
scene.environmentIntensity = 0.8;

const SUN = new THREE.Vector3(-14, 24, 22);
const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(4096, 4096);
sunLight.shadow.bias = -0.0004;
scene.add(sunLight, sunLight.target);

// The shadow map covers the area being looked at: tight close up, wide from afar.
let shadowSize = 0;
const shadowAt = new THREE.Vector3(Infinity, 0, 0);
function followShadow() {
  const reach = camera.position.distanceTo(controls.target);
  const size = [35, 70, 140, 280].find((s) => reach < s * 0.9) ?? 280;
  if (size === shadowSize && shadowAt.distanceTo(controls.target) < size * 0.15) return;
  shadowSize = size;
  shadowAt.copy(controls.target);
  const cam = sunLight.shadow.camera;
  Object.assign(cam, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 2 + 260 });
  cam.updateProjectionMatrix();
  sunLight.shadow.normalBias = size * 0.0012;
  sunLight.target.position.copy(controls.target).setY(0);
  sunLight.position.copy(SUN).setLength(size + 130).add(sunLight.target.position);
  renderer.shadowMap.needsUpdate = true;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(2400, 2400),
  campusMaterials().grass.clone()
);
// the shared texture repeats every few metres; the plane's own UVs run 0-1
ground.material.map = ground.material.map.clone();
ground.material.map.repeat.multiplyScalar(2400);
ground.position.y = -0.03;
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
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
scene.add(gateSite, createGateSurroundings(), createCampus());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  if (camera.position.y < 0.6) {
    camera.position.y = 0.6;
    camera.lookAt(controls.target);
  }
  followShadow();
  // From high up a far near-plane keeps the thin ground layers from flickering.
  const near = THREE.MathUtils.clamp(camera.position.y * 0.05, 0.2, 10);
  if (Math.abs(near - camera.near) > 0.02) {
    camera.near = near;
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
}

animate();

if (import.meta.env.DEV) window.__campus = { THREE, scene, camera, controls, renderer, mainGate, followShadow };
