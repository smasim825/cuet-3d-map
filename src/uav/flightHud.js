import * as THREE from 'three';

const STATE_COLORS = {
  GROUND: '#94a3b8',
  TAKEOFF: '#f59e0b',
  FLIGHT: '#34d399',
  APPROACH: '#38bdf8',
  FLARE: '#a78bfa',
  TOUCHDOWN: '#fbbf24',
  ROLLOUT: '#60a5fa',
  LANDED: '#4ade80',
  LANDING: '#38bdf8',
  CRASHED: '#f87171',
};

/**
 * Clean, unobtrusive in-game UAV Flight HUD.
 * Displays flight state badge, camera mode pill, graphical airspeed & throttle
 * indicators (with stall/takeoff/cruise markers), numeric telemetry, and a
 * subtle center reticle when in FPV nose camera mode.
 */
export function createFlightHud({
  initialRacingAltitude = true,
  initialFullSpeed = false,
  initialHarderCollisions = false,
  onToggleRacingAltitude = () => {},
  onToggleFullSpeed = () => {},
  onToggleHarderCollisions = () => {},
  onStartRace = () => {},
  onRestartRace = () => {},
  onStopRace = () => {},
} = {}) {
  const root = document.createElement('div');
  root.id = 'uav-flight-hud';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:20;display:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;';

  // Top-center compact flight state + camera mode pill (sits cleanly below the campus nav bar)
  const topPill = document.createElement('div');
  topPill.style.cssText = [
    'position:fixed',
    'top:84px',
    'left:50%',
    'transform:translateX(-50%)',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'padding:6px 14px',
    'border-radius:999px',
    'background:rgba(15,23,42,0.72)',
    'backdrop-filter:blur(6px)',
    'border:1px solid rgba(255,255,255,0.14)',
    'color:#f1f5f9',
    'font-size:12px',
    'letter-spacing:0.04em',
  ].join(';');

  const stateBadge = document.createElement('span');
  stateBadge.style.cssText = 'font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(148,163,184,0.22);';

  const camBadge = document.createElement('span');
  camBadge.style.cssText = 'opacity:0.85;font-size:11px;';

  const alertSpan = document.createElement('span');
  alertSpan.style.cssText = 'color:#fca5a5;font-weight:700;display:none;';

  topPill.append(stateBadge, camBadge, alertSpan);

  // Centered touchdown notification banner (SUCCESSFUL LANDING / HARD LANDING / CRASHED)
  const banner = document.createElement('div');
  banner.style.cssText = [
    'position:fixed',
    'top:22%',
    'left:50%',
    'transform:translateX(-50%)',
    'padding:10px 20px',
    'border-radius:10px',
    'background:rgba(15,23,42,0.84)',
    'backdrop-filter:blur(8px)',
    'border:1px solid rgba(255,255,255,0.2)',
    'color:#f8fafc',
    'text-align:center',
    'display:none',
    'box-shadow:0 10px 28px rgba(0,0,0,0.35)',
  ].join(';');
  banner.innerHTML =
    '<div data-banner-title style="font-size:15px;font-weight:700;letter-spacing:0.06em;"></div>' +
    '<div data-banner-sub style="font-size:11px;opacity:0.8;margin-top:2px;"></div>';

  // Subtle center crosshair shown only in FPV mode
  const reticle = document.createElement('div');
  reticle.style.cssText = [
    'position:fixed',
    'top:50%',
    'left:50%',
    'width:22px',
    'height:22px',
    'transform:translate(-50%,-50%)',
    'display:none',
    'opacity:0.65',
  ].join(';');
  reticle.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#f8fafc" stroke-width="1.5">' +
    '<circle cx="12" cy="12" r="2.2"/>' +
    '<line x1="2" y1="12" x2="7" y2="12"/>' +
    '<line x1="17" y1="12" x2="22" y2="12"/>' +
    '<line x1="12" y1="3" x2="12" y2="7"/>' +
    '</svg>';

  // Bottom-left telemetry panel with graphical airspeed & throttle bars
  const panel = document.createElement('div');
  panel.style.cssText = [
    'position:fixed',
    'left:16px',
    'bottom:16px',
    'width:292px',
    'padding:12px 14px',
    'border-radius:12px',
    'background:rgba(15,23,42,0.78)',
    'backdrop-filter:blur(8px)',
    'border:1px solid rgba(255,255,255,0.14)',
    'color:#f1f5f9',
    'font-size:11.5px',
    'line-height:1.4',
    'box-shadow:0 8px 24px rgba(0,0,0,0.28)',
  ].join(';');

  panel.innerHTML = `
    <div style="margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
        <span style="opacity:0.75;">AIRSPEED</span>
        <strong data-spd>0.0 m/s</strong>
      </div>
      <div style="position:relative;height:8px;border-radius:4px;background:rgba(255,255,255,0.12);overflow:hidden;">
        <div data-stall-zone style="position:absolute;left:0;top:0;bottom:0;background:rgba(248,113,113,0.28);"></div>
        <div data-spd-fill style="position:relative;height:100%;width:0%;background:#38bdf8;border-radius:4px;"></div>
        <div data-to-tick style="position:absolute;top:0;bottom:0;width:2px;background:#f59e0b;"></div>
      </div>
    </div>
    <div style="margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
        <span style="opacity:0.75;">THROTTLE</span>
        <strong data-thr>0%</strong>
      </div>
      <div style="position:relative;height:8px;border-radius:4px;background:rgba(255,255,255,0.12);overflow:hidden;">
        <div data-thr-fill style="height:100%;width:0%;background:#34d399;border-radius:4px;"></div>
        <div style="position:absolute;left:38%;top:0;bottom:0;width:1px;background:rgba(255,255,255,0.5);" title="Cruise 38%"></div>
        <div style="position:absolute;left:70%;top:0;bottom:0;width:1px;background:rgba(245,158,11,0.85);" title="Takeoff 70%"></div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;margin-bottom:8px;font-size:11.5px;">
      <div style="display:flex;justify-content:space-between;"><span style="opacity:0.65;">ALT (AGL)</span><strong data-alt>0.0 m</strong></div>
      <div style="display:flex;justify-content:space-between;"><span style="opacity:0.65;">V/S</span><strong data-vs>+0.0 m/s</strong></div>
      <div style="display:flex;justify-content:space-between;"><span style="opacity:0.65;">PITCH</span><strong data-pitch>0.0&deg;</strong></div>
      <div style="display:flex;justify-content:space-between;"><span style="opacity:0.65;">ROLL</span><strong data-roll>0.0&deg;</strong></div>
      <div style="display:flex;justify-content:space-between;"><span style="opacity:0.65;">GND SPD</span><strong data-gnd>0.0 m/s</strong></div>
      <div style="display:flex;justify-content:space-between;"><span style="opacity:0.65;">BRAKE</span><strong data-brk>0%</strong></div>
      <div style="display:flex;justify-content:space-between;grid-column:1 / -1;"><span style="opacity:0.65;">TD V/S</span><strong data-tdvs>&mdash;</strong></div>
      <div style="display:flex;justify-content:space-between;grid-column:1 / -1;"><span style="opacity:0.65;">RESULT</span><strong data-res>&mdash;</strong></div>
      <div style="display:flex;justify-content:space-between;grid-column:1 / -1;"><span style="opacity:0.65;">POS</span><strong data-pos style="font-variant-numeric:tabular-nums;">X: 0.0  Z: 0.0  HDG: 0&deg;</strong></div>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:7px;pointer-events:auto;">
      <button type="button" data-mark-pt style="flex:1;padding:3px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.18);background:rgba(56,189,248,0.18);color:#e0f2fe;font:inherit;font-size:10.5px;cursor:pointer;">Mark Pt</button>
      <button type="button" data-copy-pts style="flex:1;padding:3px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.18);background:rgba(52,211,153,0.18);color:#d1fae5;font:inherit;font-size:10.5px;cursor:pointer;">Copy (0)</button>
      <button type="button" data-clear-pts style="padding:3px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.18);background:rgba(248,113,113,0.14);color:#fee2e2;font:inherit;font-size:10.5px;cursor:pointer;">Clear</button>
    </div>
    <label style="display:flex;align-items:center;gap:7px;margin-bottom:7px;font-size:11px;pointer-events:auto;cursor:pointer;user-select:none;opacity:0.9;">
      <input type="checkbox" data-racing-alt ${initialRacingAltitude ? 'checked' : ''} style="cursor:pointer;accent-color:#f59e0b;"/>
      <span>Racing Altitude (8m)</span>
    </label>
    <div style="opacity:0.62;font-size:10px;border-top:1px solid rgba(255,255,255,0.1);padding-top:6px;">
      W/S thr/brake &middot; Arrows pitch/turn &middot; Space airbrake<br/>
      C camera &middot; R reset &middot; P pause &middot; U exit
    </div>
  `;

  // Top-right "Remove Limitations" toggle box
  const limitsPanel = document.createElement('div');
  limitsPanel.style.cssText = [
    'position:fixed',
    'top:84px',
    'right:16px',
    'width:218px',
    'padding:10px 13px',
    'border-radius:12px',
    'background:rgba(15,23,42,0.78)',
    'backdrop-filter:blur(8px)',
    'border:1px solid rgba(255,255,255,0.14)',
    'color:#f1f5f9',
    'font-size:11.5px',
    'line-height:1.4',
    'pointer-events:auto',
    'box-shadow:0 8px 24px rgba(0,0,0,0.28)',
  ].join(';');

  limitsPanel.innerHTML = `
    <label style="display:flex;align-items:center;gap:8px;font-weight:700;padding-bottom:7px;margin-bottom:7px;border-bottom:1px solid rgba(255,255,255,0.12);cursor:pointer;user-select:none;">
      <input type="checkbox" data-remove-limits style="cursor:pointer;accent-color:#f59e0b;"/>
      <span>Remove Limitations</span>
    </label>
    <div style="display:flex;flex-direction:column;gap:6px;padding-left:2px;font-size:11px;">
      <label style="display:flex;align-items:center;gap:7px;cursor:pointer;user-select:none;opacity:0.92;">
        <input type="checkbox" data-unlim-alt ${!initialRacingAltitude ? 'checked' : ''} style="cursor:pointer;accent-color:#38bdf8;"/>
        <span>Unlimited Altitude</span>
      </label>
      <label style="display:flex;align-items:center;gap:7px;cursor:pointer;user-select:none;opacity:0.92;">
        <input type="checkbox" data-full-spd ${initialFullSpeed ? 'checked' : ''} style="cursor:pointer;accent-color:#34d399;"/>
        <span>Full Speed (36 m/s)</span>
      </label>
      <label style="display:flex;align-items:center;gap:7px;cursor:pointer;user-select:none;opacity:0.92;">
        <input type="checkbox" data-hard-col ${initialHarderCollisions ? 'checked' : ''} style="cursor:pointer;accent-color:#f87171;"/>
        <span>Harder Collisions</span>
      </label>
    </div>
    <button type="button" data-race-toggle style="width:100%;margin-top:9px;padding:6px 10px;border-radius:7px;border:1px solid rgba(34,211,238,0.45);background:rgba(14,116,144,0.42);color:#ecfeff;font:inherit;font-size:11.5px;font-weight:700;letter-spacing:0.04em;cursor:pointer;">Start Race</button>
  `;

  // Top-left Race Progression & Timer box (matches screenshot layout)
  const racePanel = document.createElement('div');
  racePanel.style.cssText = [
    'position:fixed',
    'top:84px',
    'left:16px',
    'width:214px',
    'padding:10px 13px',
    'border-radius:12px',
    'background:rgba(15,23,42,0.82)',
    'backdrop-filter:blur(8px)',
    'border:1px solid rgba(34,211,238,0.3)',
    'color:#f8fafc',
    'display:none',
    'pointer-events:auto',
    'box-shadow:0 8px 24px rgba(0,0,0,0.32)',
  ].join(';');
  racePanel.innerHTML = `
    <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#facc15;margin-bottom:3px;">RACE PROGRESSION</div>
    <div style="display:flex;align-items:baseline;justify-content:space-between;margin-bottom:4px;">
      <strong data-race-pct style="font-size:22px;line-height:1.1;font-variant-numeric:tabular-nums;">0%</strong>
      <span data-race-count style="font-size:12px;color:#67e8f9;font-weight:700;font-variant-numeric:tabular-nums;">0 / 15</span>
    </div>
    <div data-race-time style="font-size:21px;font-weight:700;letter-spacing:0.03em;padding:4px 8px;border-radius:6px;background:rgba(0,0,0,0.32);text-align:center;font-variant-numeric:tabular-nums;margin-bottom:5px;">00:00.000</div>
    <div data-race-sub style="font-size:10px;opacity:0.82;text-align:center;margin-bottom:7px;letter-spacing:0.03em;">PRESS W TO START</div>
    <div style="display:flex;gap:6px;">
      <button type="button" data-race-restart style="flex:1;padding:4px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.18);background:rgba(56,189,248,0.2);color:#e0f2fe;font:inherit;font-size:10.5px;cursor:pointer;">Restart</button>
      <button type="button" data-race-exit style="flex:1;padding:4px 6px;border-radius:6px;border:1px solid rgba(248,113,113,0.32);background:rgba(248,113,113,0.16);color:#fee2e2;font:inherit;font-size:10.5px;cursor:pointer;">Exit Race</button>
    </div>
  `;

  root.append(topPill, banner, reticle, panel, limitsPanel, racePanel);
  document.body.appendChild(root);

  const raceToggleBtn = limitsPanel.querySelector('[data-race-toggle]');
  const raceRestartBtn = racePanel.querySelector('[data-race-restart]');
  const raceExitBtn = racePanel.querySelector('[data-race-exit]');
  let raceActiveNow = false;

  raceToggleBtn.addEventListener('click', (e) => {
    if (raceActiveNow) onStopRace();
    else onStartRace();
    e.target.blur();
  });
  raceRestartBtn.addEventListener('click', (e) => {
    onRestartRace();
    e.target.blur();
  });
  raceExitBtn.addEventListener('click', (e) => {
    onStopRace();
    e.target.blur();
  });

  const racingCheckbox = panel.querySelector('[data-racing-alt]');
  const masterLimitsCheckbox = limitsPanel.querySelector('[data-remove-limits]');
  const unlimAltCheckbox = limitsPanel.querySelector('[data-unlim-alt]');
  const fullSpdCheckbox = limitsPanel.querySelector('[data-full-spd]');
  const hardColCheckbox = limitsPanel.querySelector('[data-hard-col]');

  function syncMasterState() {
    const states = [unlimAltCheckbox.checked, fullSpdCheckbox.checked, hardColCheckbox.checked];
    const onCount = states.filter(Boolean).length;
    masterLimitsCheckbox.checked = onCount === 3;
    masterLimitsCheckbox.indeterminate = onCount > 0 && onCount < 3;
  }

  syncMasterState();

  racingCheckbox.addEventListener('change', (e) => {
    const racing = e.target.checked;
    unlimAltCheckbox.checked = !racing;
    syncMasterState();
    onToggleRacingAltitude(racing);
    // Prevent Space (airbrake) from toggling the checkbox after clicking it
    e.target.blur();
  });

  masterLimitsCheckbox.addEventListener('change', (e) => {
    const on = e.target.checked;
    masterLimitsCheckbox.indeterminate = false;
    unlimAltCheckbox.checked = on;
    racingCheckbox.checked = !on;
    fullSpdCheckbox.checked = on;
    hardColCheckbox.checked = on;
    onToggleRacingAltitude(!on);
    onToggleFullSpeed(on);
    onToggleHarderCollisions(on);
    e.target.blur();
  });

  unlimAltCheckbox.addEventListener('change', (e) => {
    const unlim = e.target.checked;
    racingCheckbox.checked = !unlim;
    syncMasterState();
    onToggleRacingAltitude(!unlim);
    e.target.blur();
  });

  fullSpdCheckbox.addEventListener('change', (e) => {
    syncMasterState();
    onToggleFullSpeed(e.target.checked);
    e.target.blur();
  });

  hardColCheckbox.addEventListener('change', (e) => {
    syncMasterState();
    onToggleHarderCollisions(e.target.checked);
    e.target.blur();
  });

  const markBtn = panel.querySelector('[data-mark-pt]');
  const copyBtn = panel.querySelector('[data-copy-pts]');
  const clearBtn = panel.querySelector('[data-clear-pts]');
  const markedPoints = [];
  const lastCoords = { x: 0, z: 0, hdg: 0 };
  let copyResetTimer = null;

  function updateCopyLabel() {
    copyBtn.textContent = `Copy (${markedPoints.length})`;
  }

  markBtn.addEventListener('click', (e) => {
    markedPoints.push({
      x: Number(lastCoords.x.toFixed(1)),
      z: Number(lastCoords.z.toFixed(1)),
      hdg: lastCoords.hdg,
    });
    updateCopyLabel();
    e.target.blur();
  });

  copyBtn.addEventListener('click', (e) => {
    const text = markedPoints
      .map((p, i) => `#${i + 1}: X=${p.x.toFixed(1)}, Z=${p.z.toFixed(1)}, HDG=${p.hdg}°`)
      .join('\n');
    if (text && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    clearTimeout(copyResetTimer);
    copyBtn.textContent = markedPoints.length ? 'Copied!' : 'Copy (0)';
    copyResetTimer = setTimeout(updateCopyLabel, 1200);
    e.target.blur();
  });

  clearBtn.addEventListener('click', (e) => {
    markedPoints.length = 0;
    clearTimeout(copyResetTimer);
    updateCopyLabel();
    e.target.blur();
  });

  const el = {
    spd: panel.querySelector('[data-spd]'),
    spdFill: panel.querySelector('[data-spd-fill]'),
    stallZone: panel.querySelector('[data-stall-zone]'),
    toTick: panel.querySelector('[data-to-tick]'),
    thr: panel.querySelector('[data-thr]'),
    thrFill: panel.querySelector('[data-thr-fill]'),
    alt: panel.querySelector('[data-alt]'),
    vs: panel.querySelector('[data-vs]'),
    pitch: panel.querySelector('[data-pitch]'),
    roll: panel.querySelector('[data-roll]'),
    gnd: panel.querySelector('[data-gnd]'),
    brk: panel.querySelector('[data-brk]'),
    tdvs: panel.querySelector('[data-tdvs]'),
    res: panel.querySelector('[data-res]'),
    pos: panel.querySelector('[data-pos]'),
    racePct: racePanel.querySelector('[data-race-pct]'),
    raceCount: racePanel.querySelector('[data-race-count]'),
    raceTime: racePanel.querySelector('[data-race-time]'),
    raceSub: racePanel.querySelector('[data-race-sub]'),
    bannerTitle: banner.querySelector('[data-banner-title]'),
    bannerSub: banner.querySelector('[data-banner-sub]'),
  };

  function setVisible(visible) {
    root.style.display = visible ? 'block' : 'none';
  }

  function update(state, config, cameraMode, raceState = null) {
    const color = STATE_COLORS[state.flightState] ?? '#e2e8f0';
    stateBadge.textContent = state.paused ? `${state.flightState} · PAUSED` : state.flightState;
    stateBadge.style.color = color;
    stateBadge.style.background = `${color}28`;

    camBadge.textContent = `CAM: ${cameraMode}`;
    if (state.flightState === 'CRASHED') {
      alertSpan.style.display = 'inline';
      alertSpan.textContent = state.collision ? 'COLLISION' : 'Press R to reset';
    } else if (state.flightState !== 'GROUND' && state.airspeed < config.stallSpeed) {
      alertSpan.style.display = 'inline';
      alertSpan.textContent = 'STALL';
    } else {
      alertSpan.style.display = 'none';
    }

    reticle.style.display = cameraMode === 'FPV' ? 'block' : 'none';

    const maxBarSpd = config.maxFlightSpeed || 26.0;
    const spdPct = Math.min(100, (state.airspeed / maxBarSpd) * 100);
    const stallPct = Math.min(100, (config.stallSpeed / maxBarSpd) * 100);
    const toPct = Math.min(100, (config.takeoffSpeed / maxBarSpd) * 100);
    const thrPct = Math.min(100, Math.max(0, state.throttle * 100));

    el.spd.textContent = `${state.airspeed.toFixed(1)} m/s`;
    el.spdFill.style.width = `${spdPct.toFixed(1)}%`;
    el.spdFill.style.background =
      state.flightState !== 'GROUND' && state.airspeed < config.stallSpeed
        ? '#f87171'
        : state.airspeed >= config.takeoffSpeed
          ? '#34d399'
          : '#38bdf8';
    el.stallZone.style.width = `${stallPct.toFixed(1)}%`;
    el.toTick.style.left = `${toPct.toFixed(1)}%`;

    el.thr.textContent = `${thrPct.toFixed(0)}%`;
    el.thrFill.style.width = `${thrPct.toFixed(1)}%`;

    const vsSign = state.verticalSpeed >= 0 ? '+' : '';
    el.alt.textContent = `${state.altitude.toFixed(1)} m`;
    el.vs.textContent = `${vsSign}${state.verticalSpeed.toFixed(1)} m/s`;
    el.pitch.textContent = `${THREE.MathUtils.radToDeg(state.pitch).toFixed(1)}°`;
    el.roll.textContent = `${THREE.MathUtils.radToDeg(state.roll).toFixed(1)}°`;
    el.gnd.textContent = `${(state.groundSpeed ?? state.airspeed).toFixed(1)} m/s`;
    el.brk.textContent = `${((state.brakeInput ?? 0) * 100).toFixed(0)}%`;
    el.tdvs.textContent =
      state.touchdownVs === null || state.touchdownVs === undefined
        ? '—'
        : `${state.touchdownVs.toFixed(2)} m/s`;
    el.res.textContent = state.landingResult || '—';
    const x = state.position.x;
    const z = state.position.z;
    const hdg = ((Math.round(THREE.MathUtils.radToDeg(state.heading)) % 360) + 360) % 360;
    lastCoords.x = x;
    lastCoords.z = z;
    lastCoords.hdg = hdg;
    el.pos.textContent = `X: ${x.toFixed(1)}  Z: ${z.toFixed(1)}  HDG: ${hdg}°`;
    const resultColor =
      state.landingResult === 'SUCCESSFUL LANDING'
        ? '#4ade80'
        : state.landingResult === 'MINOR GRAZE'
          ? '#fde047'
          : state.landingResult === 'MODERATE GRAZE'
            ? '#fb923c'
            : state.landingResult === 'HARD LANDING'
              ? '#fbbf24'
              : state.landingResult === 'CRASHED' || state.landingResult === 'COLLISION'
                ? '#f87171'
                : '#f1f5f9';
    el.res.style.color = resultColor;

    // Race progression panel & Start/Exit toggle sync
    raceActiveNow = Boolean(raceState?.active);
    raceToggleBtn.textContent = raceActiveNow ? 'Exit Race' : 'Start Race';
    if (raceActiveNow) {
      racePanel.style.display = 'block';
      el.racePct.textContent = `${raceState.progressPct}%`;
      el.raceCount.textContent = `${raceState.currentRing} / ${raceState.totalRings}`;
      el.raceTime.textContent = raceState.formattedTime;
      if (raceState.status === 'READY') {
        el.raceSub.textContent = raceState.formattedBest
          ? `PRESS W · BEST ${raceState.formattedBest}`
          : 'PRESS W TO START';
      } else if (raceState.status === 'FINISHED') {
        el.raceSub.textContent = raceState.formattedBest
          ? `FINISHED · BEST ${raceState.formattedBest}`
          : 'RACE COMPLETE!';
      } else {
        el.raceSub.textContent = raceState.formattedBest
          ? `NEXT #${raceState.currentRing + 1} · BEST ${raceState.formattedBest}`
          : `NEXT: RING #${raceState.currentRing + 1}`;
      }
    } else {
      racePanel.style.display = 'none';
    }

    // Touchdown / grazing / race notification banner
    if (state.landingResult && state.notificationTimer > 0) {
      banner.style.display = 'block';
      el.bannerTitle.textContent = state.collision ? 'COLLISION — Press R to Reset' : state.landingResult;
      el.bannerTitle.style.color = resultColor;
      el.bannerSub.textContent =
        state.landingResult === 'CRASHED'
          ? `${state.landingReason} — Press R to reset`
          : state.landingReason;
    } else if (raceActiveNow && raceState.toastText && raceState.toastTimer > 0) {
      banner.style.display = 'block';
      el.bannerTitle.textContent = raceState.toastText;
      el.bannerTitle.style.color = raceState.status === 'FINISHED' ? '#facc15' : '#22d3ee';
      el.bannerSub.textContent =
        raceState.status === 'FINISHED' && raceState.formattedBest
          ? `Best time: ${raceState.formattedBest}`
          : '';
    } else {
      banner.style.display = 'none';
    }
  }

  function dispose() {
    root.remove();
  }

  return { setVisible, update, dispose };
}
