import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createCuetMainGate } from './components/CuetMainGate.js';

const container = document.getElementById('app');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd9ee);
scene.fog = new THREE.Fog(0xbfd9ee, 70, 220);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);
camera.position.set(2, 2.8, 21.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.target.set(2.4, 3, 0);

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

const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
sunLight.position.set(-14, 24, 22);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
Object.assign(sunLight.shadow.camera, { left: -26, right: 26, top: 14, bottom: -14, near: 1, far: 70 });
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.MeshStandardMaterial({ color: 0x5d7a4c, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Asphalt in front of the gate and through its openings.
const asphalt = new THREE.MeshStandardMaterial({ color: 0x55575b, roughness: 0.95 });
const pavers = new THREE.MeshStandardMaterial({ color: 0xb8958b, roughness: 0.95 });
function addPaving(width, depth, x, z, material = asphalt, y = 0.01) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  scene.add(m);
}

// ?detail=blockout shows the massing model only.
const detail = new URLSearchParams(location.search).get('detail') === 'blockout' ? 'blockout' : 'full';
const mainGate = createCuetMainGate({ detail });
const GATE_CENTRE_X = 11;
mainGate.position.x = -GATE_CENTRE_X;
scene.add(mainGate);
addPaving(60, 16.5, 2, 7.75);
addPaving(12.2, 26, 0, -11.5);
// Pink pavers in front of the planters on both sides.
addPaving(19, 3.6, -17.5, 3.4, pavers, 0.02);
addPaving(17, 5.6, 16.3, 3.6, pavers, 0.02);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();

if (import.meta.env.DEV) window.__campus = { THREE, scene, camera, controls, renderer, mainGate };
