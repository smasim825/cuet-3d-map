import * as THREE from 'three';
import { groundHeight } from '../data/ground.js';

const EYE_HEIGHT = 1.72;
// Eye height is measured from the ground below the visitor.
const WALK_SPEED = 6.0;
const SPRINT_SPEED = 15.0;
const LOOK_SENSITIVITY = 0.0022;

/**
 * First-Person Perspective (FPP) Campus Visit Mode.
 * Supports WASD / Arrow keys to move forward, backward, left, and right,
 * Shift to sprint, mouse look (pointer-lock on click or drag-to-look),
 * plus an on-screen HUD for mode switching and quick teleporting.
 */
export function createFppVisitMode({ camera, controls, domElement, views, onTeleport }) {
  let active = false;
  let yaw = 0;
  let pitch = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const keys = new Set();
  const btnMove = { forward: false, backward: false, left: false, right: false };
  const velocity = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const shadowTarget = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  // --- HUD UI ---
  const hud = document.createElement('div');
  hud.style.cssText = [
    'position:fixed;top:14px;left:14px;z-index:20;display:flex;flex-wrap:wrap;gap:8px;align-items:center;',
    'font-family:system-ui,-apple-system,sans-serif;font-size:13px;user-select:none;',
  ].join('');

  const btnStyle = (bg, color = '#fff') =>
    `border:none;border-radius:999px;padding:8px 14px;cursor:pointer;font-weight:600;background:${bg};color:${color};box-shadow:0 2px 10px rgba(0,0,0,0.22);backdrop-filter:blur(6px);`;

  const toggleBtn = document.createElement('button');
  toggleBtn.style.cssText = btnStyle('#1d4ed8');
  toggleBtn.textContent = 'Enter FPP Visit (V)';

  const makeNavBtn = (label, key) => {
    const b = document.createElement('button');
    b.style.cssText = btnStyle('rgba(15,23,42,0.75)');
    b.textContent = label;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      teleportTo(key);
    });
    return b;
  };

  hud.append(
    toggleBtn,
    makeNavBtn('Main Gate', 'gate'),
    makeNavBtn('IT Incubator', 'incubator'),
    makeNavBtn('Map View', 'map')
  );
  document.body.appendChild(hud);

  const hint = document.createElement('div');
  hint.style.cssText = [
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:20;',
    'padding:8px 14px;border-radius:10px;background:rgba(15,23,42,0.78);color:#f8fafc;',
    'font-family:system-ui,-apple-system,sans-serif;font-size:12px;display:none;pointer-events:none;white-space:nowrap;',
  ].join('');
  hint.textContent = 'WASD / Arrows: Move · Drag Mouse (or Click) to Look · Q/E: Turn · Shift: Sprint · V: Exit FPP';
  document.body.appendChild(hint);

  // On-screen directional pad in bottom-right for click/touch movement
  const dpad = document.createElement('div');
  dpad.style.cssText = [
    'position:fixed;bottom:18px;right:18px;z-index:20;display:none;',
    'grid-template-columns:repeat(3,42px);grid-template-rows:repeat(2,42px);gap:6px;',
    'font-family:system-ui,-apple-system,sans-serif;user-select:none;',
  ].join('');

  const makePadBtn = (label, dir, col, row) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `grid-column:${col};grid-row:${row};border:none;border-radius:10px;background:rgba(15,23,42,0.78);color:#fff;font-size:16px;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.25);`;
    const set = (v) => (e) => {
      e.preventDefault();
      e.stopPropagation();
      btnMove[dir] = v;
    };
    b.addEventListener('pointerdown', set(true));
    b.addEventListener('pointerup', set(false));
    b.addEventListener('pointerleave', set(false));
    b.addEventListener('pointercancel', set(false));
    return b;
  };
  dpad.append(
    makePadBtn('▲', 'forward', 2, 1),
    makePadBtn('◀', 'left', 1, 2),
    makePadBtn('▼', 'backward', 2, 2),
    makePadBtn('▶', 'right', 3, 2)
  );
  document.body.appendChild(dpad);

  const eyeLevel = ({ x, z }) => groundHeight(x, z) + EYE_HEIGHT;

  function syncAnglesFromCamera() {
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = euler.y;
    pitch = THREE.MathUtils.clamp(euler.x, -Math.PI * 0.45, Math.PI * 0.45);
  }

  function applyAngles() {
    euler.set(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
  }

  function setActive(next) {
    if (active === next) return;
    active = next;
    controls.enabled = !active;
    if (active) {
      camera.position.y = eyeLevel(camera.position);
      syncAnglesFromCamera();
      applyAngles();
      velocity.set(0, 0, 0);
      toggleBtn.textContent = 'Exit FPP Visit (V)';
      toggleBtn.style.background = '#dc2626';
      hint.style.display = 'block';
      dpad.style.display = 'grid';
      domElement.style.cursor = 'grab';
    } else {
      if (document.pointerLockElement === domElement) document.exitPointerLock();
      dragging = false;
      domElement.style.cursor = '';
      keys.clear();
      Object.keys(btnMove).forEach((k) => (btnMove[k] = false));
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      controls.target.copy(camera.position).addScaledVector(look, 15);
      controls.target.y = Math.max(groundHeight(controls.target.x, controls.target.z), controls.target.y);
      toggleBtn.textContent = 'Enter FPP Visit (V)';
      toggleBtn.style.background = '#1d4ed8';
      hint.style.display = 'none';
      dpad.style.display = 'none';
    }
  }

  function teleportTo(key) {
    const v = views[key];
    if (!v) return;
    if (key === 'map' && active) setActive(false);
    camera.position.set(...v.from);
    if (active) {
      camera.position.y = eyeLevel(camera.position);
      const target = new THREE.Vector3(...v.to);
      target.y = eyeLevel(target);
      camera.lookAt(target);
      syncAnglesFromCamera();
      applyAngles();
    } else {
      controls.target.set(...v.to);
      controls.update();
    }
    if (onTeleport) onTeleport(key);
  }

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setActive(!active);
  });

  // --- Keyboard & Mouse Look ---
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyV' && !e.repeat) {
      setActive(!active);
      return;
    }
    if (!active) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  let downX = 0;
  let downY = 0;

  domElement.addEventListener('pointerdown', (e) => {
    if (!active || document.pointerLockElement === domElement) return;
    dragging = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    domElement.style.cursor = 'grabbing';
    if (domElement.setPointerCapture) {
      try { domElement.setPointerCapture(e.pointerId); } catch {}
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!active) return;
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    dragging = false;
    domElement.style.cursor = active ? 'grab' : '';
    if (domElement.releasePointerCapture) {
      try { domElement.releasePointerCapture(e.pointerId); } catch {}
    }
    // Only request pointer lock on a clean click (not after dragging)
    if (moved < 5 && e.target === domElement && document.pointerLockElement !== domElement && domElement.requestPointerLock) {
      try {
        const res = domElement.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {}
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!active) return;
    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === domElement) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (dragging) {
      dx = e.clientX - lastX;
      dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    } else {
      return;
    }
    yaw -= dx * LOOK_SENSITIVITY;
    pitch = THREE.MathUtils.clamp(pitch - dy * LOOK_SENSITIVITY, -Math.PI * 0.45, Math.PI * 0.45);
    applyAngles();
  });

  function update(dt) {
    if (!active) return;
    const clampedDt = Math.min(dt, 0.1);

    // Optional Q / E keyboard turning
    const turn = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);
    if (turn !== 0) {
      yaw += turn * 1.8 * clampedDt;
      applyAngles();
    }

    const fwd = (keys.has('KeyW') || keys.has('ArrowUp') || btnMove.forward ? 1 : 0)
      - (keys.has('KeyS') || keys.has('ArrowDown') || btnMove.backward ? 1 : 0);
    const strafe = (keys.has('KeyD') || keys.has('ArrowRight') || btnMove.right ? 1 : 0)
      - (keys.has('KeyA') || keys.has('ArrowLeft') || btnMove.left ? 1 : 0);

    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    moveDir.set(0, 0, 0).addScaledVector(forward, fwd).addScaledVector(right, strafe);
    if (moveDir.lengthSq() > 0) moveDir.normalize();

    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? SPRINT_SPEED : WALK_SPEED;
    const targetVelX = moveDir.x * speed;
    const targetVelZ = moveDir.z * speed;
    const blend = 1 - Math.exp(-14 * clampedDt);
    velocity.x = THREE.MathUtils.lerp(velocity.x, targetVelX, blend);
    velocity.z = THREE.MathUtils.lerp(velocity.z, targetVelZ, blend);

    camera.position.x += velocity.x * clampedDt;
    camera.position.z += velocity.z * clampedDt;
    camera.position.y = eyeLevel(camera.position);
  }

  function getShadowTarget() {
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    shadowTarget.copy(camera.position).addScaledVector(forward, 15);
    return shadowTarget.setY(groundHeight(shadowTarget.x, shadowTarget.z));
  }

  return {
    isActive: () => active,
    setActive,
    teleportTo,
    update,
    getShadowTarget,
  };
}
