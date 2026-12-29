import * as THREE from 'three';

// Procedural seamless PBR texture generators using HTML5 Canvas.
// Every noise and stroke wraps across tile boundaries so large surfaces
// show crisp micro-detail without visible seams.

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function parseColor(col) {
  if (Array.isArray(col)) return col;
  const s = String(col).trim();
  if (s.startsWith('#')) {
    const hex = s.length === 4
      ? s[1] + s[1] + s[2] + s[2] + s[3] + s[3]
      : s.slice(1);
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1].split(',').map((v) => parseFloat(v));
    return [parts[0] ?? 128, parts[1] ?? 128, parts[2] ?? 128];
  }
  return [128, 128, 128];
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/**
 * Wraps a canvas as a repeating Three.js texture.
 * UVs across the scene are in metres, so repeat is 1 / tileSizeMetres.
 * Color maps use SRGBColorSpace; normal/roughness maps remain linear.
 */
export function canvasTex(canvas, wMetres = 1, hMetres = 1, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / wMetres, 1 / hMetres);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/**
 * Generates seamless periodic fractal Brownian motion in [0, 1].
 */
export function periodicFbm(w, h, baseFreq = 8, octaves = 4, seed = 1, freqY = baseFreq) {
  const out = new Float32Array(w * h);
  let amp = 0.5;
  let totalAmp = 0;
  let fx = Math.max(1, Math.round(baseFreq));
  let fy = Math.max(1, Math.round(freqY));

  for (let o = 0; o < octaves; o++) {
    const r = makeRng((seed + o * 7919) >>> 0);
    const grid = new Float32Array(fx * fy);
    for (let i = 0; i < grid.length; i++) grid[i] = r();

    for (let y = 0; y < h; y++) {
      const gy = (y / h) * fy;
      const y0 = Math.floor(gy) % fy;
      const y1 = (y0 + 1) % fy;
      const ty = smoothstep(gy - Math.floor(gy));
      const row0 = y0 * fx;
      const row1 = y1 * fx;

      for (let x = 0; x < w; x++) {
        const gx = (x / w) * fx;
        const x0 = Math.floor(gx) % fx;
        const x1 = (x0 + 1) % fx;
        const tx = smoothstep(gx - Math.floor(gx));

        const a = grid[row0 + x0];
        const b = grid[row0 + x1];
        const c = grid[row1 + x0];
        const d = grid[row1 + x1];
        const v = lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
        out[y * w + x] += v * amp;
      }
    }
    totalAmp += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }

  const inv = totalAmp > 0 ? 1 / totalAmp : 1;
  for (let i = 0; i < out.length; i++) out[i] = clamp(out[i] * inv);
  return out;
}

/**
 * Converts a [0, 1] heightfield into a seamless tangent-space normal map
 * using a Sobel filter with periodic wrapping at all edges.
 */
export function heightToNormalMap(height, w, h, strength = 1.6, wMetres = 1, hMetres = 1) {
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      // Canvas Y grows downwards while tangent-space +Y points up
      const dy = (tl + 2 * t + tr - (bl + 2 * b + br)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      d[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvasTex(c, wMetres, hMetres, false);
}

/**
 * Maps a [0, 1] field to a linear grayscale roughness map in [minR, maxR].
 */
export function valuesToRoughnessMap(values, w, h, minR = 0.7, maxR = 0.96, wMetres = 1, hMetres = 1) {
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const v = clampByte(lerp(minR, maxR, clamp(values[i])) * 255);
    const idx = i * 4;
    d[idx] = v;
    d[idx + 1] = v;
    d[idx + 2] = v;
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTex(c, wMetres, hMetres, false);
}

/**
 * Seamless organic surface generator for grass, lawn, moss, asphalt,
 * concrete, earth, stone, and sports court acrylic.
 */
export function pbrOrganicSurface({
  base,
  alt = null,
  accent = null,
  w = 512,
  metres = 6,
  freq = 6,
  microStrength = 0.24,
  normalStrength = 1.6,
  minR = 0.78,
  maxR = 0.98,
  bladeStrokes = 0,
  asphaltWear = false,
  seed = 5,
}) {
  const h = w;
  const macro = periodicFbm(w, h, freq, 4, seed);
  const micro = periodicFbm(w, h, Math.min(64, freq * 6), 3, seed + 101);
  const wear = asphaltWear ? periodicFbm(w, h, 3, 3, seed + 211, 8) : null;
  const cracks = asphaltWear ? periodicFbm(w, h, 10, 4, seed + 409) : null;
  const r = makeRng(seed + 313);

  const c0 = parseColor(base);
  const c1 = alt ? parseColor(alt) : c0.map((v) => clampByte(v * 0.84));
  const c2 = accent ? parseColor(accent) : c0.map((v) => clampByte(v * 1.12));

  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const height = new Float32Array(w * h);
  const rough = new Float32Array(w * h);

  for (let i = 0; i < w * h; i++) {
    const m = macro[i];
    const f = micro[i];
    const grain = (r() - 0.5) * microStrength;
    let t = clamp(m * 0.75 + f * 0.25 + grain * 0.35);

    if (asphaltWear) {
      // Longitudinal road wear bands mixed with subtle aggregate speckle
      const wVal = wear[i];
      t = clamp(m * 0.42 + wVal * 0.36 + f * 0.22 + grain * 0.45);
    }

    let cr, cg, cb;
    if (t < 0.55) {
      const k = t / 0.55;
      cr = lerp(c1[0], c0[0], k);
      cg = lerp(c1[1], c0[1], k);
      cb = lerp(c1[2], c0[2], k);
    } else {
      const k = (t - 0.55) / 0.45;
      cr = lerp(c0[0], c2[0], k);
      cg = lerp(c0[1], c2[1], k);
      cb = lerp(c0[2], c2[2], k);
    }

    let crackMask = 0;
    if (asphaltWear) {
      // Very faint hairline weathered micro-cracks where ridge approaches 0.5
      const ridge = 1 - Math.abs(cracks[i] - 0.5) * 2;
      crackMask = ridge > 0.94 ? (ridge - 0.94) / 0.06 : 0;
      const darken = 1 - crackMask * 0.26;
      cr *= darken;
      cg *= darken;
      cb *= darken;
    }

    const jitter = (r() - 0.5) * 14 * microStrength * 2;
    const idx = i * 4;
    d[idx] = clampByte(cr + jitter);
    d[idx + 1] = clampByte(cg + jitter);
    d[idx + 2] = clampByte(cb + jitter);
    d[idx + 3] = 255;

    // Heightfield combines subtle macro undulation + micro aggregate
    height[i] = clamp(m * 0.32 + f * 0.52 + (r() - 0.5) * 0.22 + 0.08 - crackMask * 0.32);
    // Low spots / crevices tend to be rougher; worn high spots slightly smoother
    if (asphaltWear) {
      rough[i] = clamp((1 - (wear[i] * 0.6 + f * 0.25)) + crackMask * 0.35 + (r() - 0.5) * 0.14);
    } else {
      rough[i] = clamp(1 - (m * 0.55 + f * 0.35) + (r() - 0.5) * 0.14);
    }
  }
  ctx.putImageData(img, 0, 0);

  if (bladeStrokes > 0) {
    // Wrap grass blades across tile boundaries with subtle sunlit/straw variation
    const [hc, hctx] = makeCanvas(w, h);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, w, h);

    ctx.lineCap = 'round';
    hctx.lineCap = 'round';
    const straw = [
      clampByte(c2[0] * 1.12),
      clampByte(c2[1] * 0.98),
      clampByte(c2[2] * 0.72),
    ];

    for (let i = 0; i < bladeStrokes; i++) {
      const x = r() * w;
      const y = r() * h;
      const ang = (r() - 0.5) * 1.6 + Math.PI * 0.5;
      const len = 3 + r() * 7;
      const dx = Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      const bright = r();
      const isDry = r() < 0.12;
      const col = isDry ? straw : bright > 0.62 ? c2 : bright > 0.26 ? c0 : c1;
      const shade = isDry ? 0.86 + bright * 0.18 : 0.82 + bright * 0.32;
      const alpha = isDry ? 0.36 : 0.44;
      const stroke = `rgba(${clampByte(col[0] * shade)},${clampByte(col[1] * shade)},${clampByte(col[2] * shade)},${alpha})`;
      const hVal = clampByte(85 + bright * 145);
      const hStroke = `rgba(${hVal},${hVal},${hVal},0.36)`;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.7 + r() * 1.05;
      hctx.strokeStyle = hStroke;
      hctx.lineWidth = 0.9 + r() * 0.95;

      for (const ox of [-w, 0, w]) {
        if (x + ox < -len || x + ox > w + len) continue;
        for (const oy of [-h, 0, h]) {
          if (y + oy < -len || y + oy > h + len) continue;
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.lineTo(x + ox + dx, y + oy + dy);
          ctx.stroke();

          hctx.beginPath();
          hctx.moveTo(x + ox, y + oy);
          hctx.lineTo(x + ox + dx, y + oy + dy);
          hctx.stroke();
        }
      }
    }

    const hData = hctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) {
      const bh = hData[i * 4] / 255;
      height[i] = clamp(height[i] * 0.58 + bh * 0.42);
      rough[i] = clamp(rough[i] * 0.62 + (1 - bh) * 0.38);
    }
  }

  return {
    map: canvasTex(c, metres, metres, true),
    normalMap: heightToNormalMap(height, w, h, normalStrength, metres, metres),
    roughnessMap: valuesToRoughnessMap(rough, w, h, minR, maxR, metres, metres),
  };
}

/**
 * Seamless brickwork with per-brick variation, surface grain, beveled
 * recessed mortar joints, crisp normal relief, and matte-mortar /
 * slightly-smoother-brick roughness variation.
 */
export function pbrBrickwork({
  base,
  spread = 20,
  mortar = '#8e6a5f',
  cols = 4,
  rows = 8,
  wMetres = 1.0,
  hMetres = 1.0,
  w = 512,
  h = 512,
  soldier = false,
  jointRatio = 0.09,
  seed = 11,
}) {
  const r = makeRng(seed);
  const grain = periodicFbm(w, h, 24, 3, seed + 55);
  const mortarRgb = parseColor(mortar);

  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = `rgb(${mortarRgb[0]},${mortarRgb[1]},${mortarRgb[2]})`;
  ctx.fillRect(0, 0, w, h);

  const height = new Float32Array(w * h);
  const rough = new Float32Array(w * h);
  // Mortar sits recessed and rough
  height.fill(0.18);
  rough.fill(0.95);

  const bw = w / cols;
  const bh = h / rows;
  const mx = Math.max(2, Math.round(Math.min(bw, bh) * jointRatio));
  const my = Math.max(2, Math.round(Math.min(bw, bh) * jointRatio));
  const bevel = Math.max(1.5, Math.min(mx, my) * 0.85);

  const drawBrick = (x0, y0, pw, ph, col, brickRough, brickLift) => {
    const cr = clampByte(col[0]);
    const cg = clampByte(col[1]);
    const cb = clampByte(col[2]);

    for (const ox of [-w, 0, w]) {
      const rx = Math.floor(x0 + ox);
      if (rx + pw < 0 || rx >= w) continue;
      const sx = Math.max(0, rx);
      const ex = Math.min(w, Math.floor(rx + pw));
      const sy = Math.max(0, Math.floor(y0));
      const ey = Math.min(h, Math.floor(y0 + ph));

      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(rx, y0, pw, ph);

      for (let py = sy; py < ey; py++) {
        const dy = Math.min(py - y0, y0 + ph - py);
        const edgeY = dy < bevel ? dy / bevel : 1;
        const rowOff = py * w;
        for (let px = sx; px < ex; px++) {
          const dx = Math.min(px - rx, rx + pw - px);
          const edgeX = dx < bevel ? dx / bevel : 1;
          const bProfile = smoothstep(Math.min(edgeX, edgeY));
          const g = grain[rowOff + px];
          height[rowOff + px] = clamp(0.18 + (0.62 + brickLift * 0.14 + (g - 0.5) * 0.18) * bProfile);
          rough[rowOff + px] = clamp(lerp(0.95, brickRough + (g - 0.5) * 0.14, bProfile));
        }
      }
    }
  };

  for (let row = 0; row < rows; row++) {
    const shift = soldier || row % 2 === 0 ? 0 : bw / 2;
    for (let col = 0; col < cols; col++) {
      const k = (r() - 0.5) * 2 * spread;
      const rgb = [
        base[0] + k + (r() - 0.5) * 6,
        base[1] + k * 0.78 + (r() - 0.5) * 6,
        base[2] + k * 0.68 + (r() - 0.5) * 6,
      ];
      const brickRough = 0.7 + r() * 0.16;
      const brickLift = r();
      drawBrick(col * bw + shift + mx / 2, row * bh + my / 2, bw - mx, bh - my, rgb, brickRough, brickLift);
    }
  }

  // Modulate brick albedo subtly with periodic grain for natural fired clay look
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    const shade = 0.9 + grain[i] * 0.2;
    const idx = i * 4;
    d[idx] = clampByte(d[idx] * shade);
    d[idx + 1] = clampByte(d[idx + 1] * shade);
    d[idx + 2] = clampByte(d[idx + 2] * shade);
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: canvasTex(c, wMetres, hMetres, true),
    normalMap: heightToNormalMap(height, w, h, 2.6, wMetres, hMetres),
    roughnessMap: valuesToRoughnessMap(rough, w, h, 0, 1, wMetres, hMetres),
  };
}

/**
 * Shared seamless stucco/plaster normal + roughness maps for rendered walls.
 */
export function pbrPlasterMaps({
  w = 256,
  metres = 4,
  seed = 41,
  minR = 0.76,
  maxR = 0.94,
  normalStrength = 1.1,
} = {}) {
  const macro = periodicFbm(w, w, 6, 4, seed);
  const fine = periodicFbm(w, w, 24, 2, seed + 77);
  const height = new Float32Array(w * w);
  const rough = new Float32Array(w * w);
  for (let i = 0; i < w * w; i++) {
    height[i] = clamp(macro[i] * 0.55 + fine[i] * 0.45);
    rough[i] = clamp(macro[i] * 0.6 + (1 - fine[i]) * 0.4);
  }
  return {
    normalMap: heightToNormalMap(height, w, w, normalStrength, metres, metres),
    roughnessMap: valuesToRoughnessMap(rough, w, w, minR, maxR, metres, metres),
  };
}

/**
 * Exterior painted plaster / concrete wall set with subtle tonal mottling
 * (preserves original wall hue), fine trowel relief normal, and roughness variation.
 */
export function pbrPaintedWall({
  base,
  w = 256,
  metres = 5,
  seed = 41,
  minR = 0.74,
  maxR = 0.94,
  normalStrength = 1.0,
  mottle = 0.06,
} = {}) {
  const rgb = typeof base === 'number'
    ? [(base >> 16) & 255, (base >> 8) & 255, base & 255]
    : parseColor(base);
  const macro = periodicFbm(w, w, 5, 4, seed);
  const fine = periodicFbm(w, w, 24, 2, seed + 77);
  const [c, ctx] = makeCanvas(w, w);
  const img = ctx.createImageData(w, w);
  const d = img.data;
  const height = new Float32Array(w * w);
  const rough = new Float32Array(w * w);

  for (let i = 0; i < w * w; i++) {
    const m = macro[i];
    const f = fine[i];
    const shade = 1 + (m * 0.75 + f * 0.25 - 0.5) * 2 * mottle;
    const idx = i * 4;
    d[idx] = clampByte(rgb[0] * shade);
    d[idx + 1] = clampByte(rgb[1] * shade);
    d[idx + 2] = clampByte(rgb[2] * shade);
    d[idx + 3] = 255;

    height[i] = clamp(m * 0.5 + f * 0.5);
    rough[i] = clamp(m * 0.55 + (1 - f) * 0.45);
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: canvasTex(c, metres, metres, true),
    normalMap: heightToNormalMap(height, w, w, normalStrength, metres, metres),
    roughnessMap: valuesToRoughnessMap(rough, w, w, minR, maxR, metres, metres),
  };
}

/**
 * Seamless corrugated metal / clay tile sheet with matching ridge normal
 * and crest/trough roughness maps.
 */
export function pbrCorrugated({
  light,
  dark,
  wMetres = 0.5,
  hMetres = 0.5,
  w = 256,
  h = 64,
  cycles = 2,
  minR = 0.35,
  maxR = 0.65,
  normalStrength = 2.8,
  seed = 47,
}) {
  const cLight = parseColor(light);
  const cDark = parseColor(dark);
  const noise = periodicFbm(w, h, 8, 3, seed);
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const height = new Float32Array(w * h);
  const rough = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const wave = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * cycles);
      const i = y * w + x;
      const n = noise[i];
      const idx = i * 4;
      const weather = 0.92 + n * 0.16;
      d[idx] = clampByte(lerp(cDark[0], cLight[0], wave) * weather);
      d[idx + 1] = clampByte(lerp(cDark[1], cLight[1], wave) * weather);
      d[idx + 2] = clampByte(lerp(cDark[2], cLight[2], wave) * weather);
      d[idx + 3] = 255;

      height[i] = clamp(wave * 0.9 + n * 0.1);
      // Troughs collect subtle dust/weathering so they read slightly rougher
      rough[i] = clamp((1 - wave) * 0.65 + n * 0.35);
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: canvasTex(c, wMetres, hMetres, true),
    normalMap: heightToNormalMap(height, w, h, normalStrength, wMetres, hMetres),
    roughnessMap: valuesToRoughnessMap(rough, w, h, minR, maxR, wMetres, hMetres),
  };
}

/**
 * Vertical anisotropic wood bark / timber grain with crevices.
 */
export function pbrWoodBark({
  base = [96, 76, 58],
  dark = [44, 34, 26],
  wMetres = 1.2,
  hMetres = 2.0,
  w = 256,
  h = 256,
  minR = 0.82,
  maxR = 0.98,
  seed = 53,
} = {}) {
  const c0 = parseColor(base);
  const c1 = parseColor(dark);
  const mossTint = [78, 88, 56];
  // Higher horizontal frequency than vertical creates authentic bark ridges
  const ridges = periodicFbm(w, h, 16, 4, seed, 3);
  const micro = periodicFbm(w, h, 36, 2, seed + 29, 10);
  const lichen = periodicFbm(w, h, 6, 3, seed + 97, 5);
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const height = new Float32Array(w * h);
  const rough = new Float32Array(w * h);

  for (let i = 0; i < w * h; i++) {
    const f = clamp(ridges[i] * 0.76 + micro[i] * 0.24);
    const groove = smoothstep(f);
    const moss = clamp((lichen[i] - 0.62) * 2.2) * groove * 0.28;
    const idx = i * 4;
    const cr = lerp(c1[0], c0[0], groove);
    const cg = lerp(c1[1], c0[1], groove);
    const cb = lerp(c1[2], c0[2], groove);
    d[idx] = clampByte(lerp(cr, mossTint[0], moss));
    d[idx + 1] = clampByte(lerp(cg, mossTint[1], moss));
    d[idx + 2] = clampByte(lerp(cb, mossTint[2], moss));
    d[idx + 3] = 255;

    height[i] = groove;
    rough[i] = clamp(1 - groove * 0.68 + moss * 0.3);
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: canvasTex(c, wMetres, hMetres, true),
    normalMap: heightToNormalMap(height, w, h, 3.1, wMetres, hMetres),
    roughnessMap: valuesToRoughnessMap(rough, w, h, minR, maxR, wMetres, hMetres),
  };
}

/**
 * Multi-octave seamless gentle water ripple normal map.
 */
export function pbrWaterNormal({ w = 256, metres = 6, seed = 61 } = {}) {
  const a = periodicFbm(w, w, 6, 3, seed, 10);
  const b = periodicFbm(w, w, 12, 3, seed + 43, 8);
  const height = new Float32Array(w * w);
  for (let i = 0; i < w * w; i++) {
    height[i] = clamp(a[i] * 0.55 + b[i] * 0.45);
  }
  return heightToNormalMap(height, w, w, 1.5, metres, metres);
}

/**
 * Softer, layered botanical leaf clusters over macro canopy depth.
 * Reduces high-frequency speckle noise while retaining natural leaf relief
 * and waxy roughness variation (0.54 - 0.84).
 */
export function pbrFoliage({ w = 256, seed = 31 } = {}) {
  const r = makeRng(seed);
  const macro = periodicFbm(w, w, 5, 3, seed + 17);
  const [c, ctx] = makeCanvas(w, w);
  const [hc, hctx] = makeCanvas(w, w);

  const baseImg = ctx.createImageData(w, w);
  const hImg = hctx.createImageData(w, w);
  for (let i = 0; i < w * w; i++) {
    const m = macro[i];
    const v = clampByte(108 + m * 78);
    const bv = clampByte(v * 0.89);
    const hv = clampByte(70 + m * 85);
    const idx = i * 4;
    baseImg.data[idx] = v;
    baseImg.data[idx + 1] = v;
    baseImg.data[idx + 2] = bv;
    baseImg.data[idx + 3] = 255;
    hImg.data[idx] = hv;
    hImg.data[idx + 1] = hv;
    hImg.data[idx + 2] = hv;
    hImg.data[idx + 3] = 255;
  }
  ctx.putImageData(baseImg, 0, 0);
  hctx.putImageData(hImg, 0, 0);

  // Soft overlapping leaf-group clusters for organic botanical canopy feel
  const count = 1100;
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * w;
    const rx = 5 + r() * 8;
    const ry = 3 + r() * 4.2;
    const rot = r() * Math.PI * 2;
    const depth = i / count;
    const v = clampByte(120 + depth * 82 + (r() - 0.5) * 28);
    const blue = clampByte(v * 0.88);
    const hv = clampByte(78 + depth * 155);
    const fill = `rgba(${v},${v},${blue},0.52)`;
    const hFill = `rgba(${hv},${hv},${hv},0.48)`;

    for (const ox of [-w, 0, w]) {
      if (x + ox < -rx || x + ox > w + rx) continue;
      for (const oy of [-w, 0, w]) {
        if (y + oy < -rx || y + oy > w + rx) continue;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();

        hctx.fillStyle = hFill;
        hctx.beginPath();
        hctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, Math.PI * 2);
        hctx.fill();
      }
    }
  }

  const hData = hctx.getImageData(0, 0, w, w).data;
  const height = new Float32Array(w * w);
  const rough = new Float32Array(w * w);
  for (let i = 0; i < w * w; i++) {
    const hv = hData[i * 4] / 255;
    height[i] = hv;
    rough[i] = clamp(1 - hv * 0.82);
  }

  // Note: crowns use 0-1 sphere UVs; slightly lower repeat reduces distant noise
  return {
    map: canvasTex(c, 1 / 4, 1 / 2.5, true),
    normalMap: heightToNormalMap(height, w, w, 1.55, 1 / 4, 1 / 2.5),
    roughnessMap: valuesToRoughnessMap(rough, w, w, 0.54, 0.84, 1 / 4, 1 / 2.5),
  };
}

/**
 * Blue-and-white pebble tiles with matching height-to-normal and glossy roughness.
 */
export function pbrPebbleTiles({ w = 256, metres = 0.6, seed = 23 } = {}) {
  const r = makeRng(seed);
  const [c, ctx] = makeCanvas(w, w);
  const [hc, hctx] = makeCanvas(w, w);

  ctx.fillStyle = '#e6e8ea';
  ctx.fillRect(0, 0, w, w);
  hctx.fillStyle = '#282828';
  hctx.fillRect(0, 0, w, w);

  const palette = ['#53637f', '#8d97a8', '#2f3d5c'];
  const cell = w / 4;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const cx = (x + 0.5) * cell + (r() * 14 - 7) * (w / 256);
      const cy = (y + 0.5) * cell + (r() * 10 - 5) * (w / 256);
      const rx = (22 + r() * 9) * (w / 256);
      const ry = (11 + r() * 8) * (w / 256);
      const rot = r() * 1.2 - 0.6;
      const fill = palette[Math.floor(r() * palette.length)];

      for (const ox of [-w, 0, w]) {
        for (const oy of [-w, 0, w]) {
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2);
          ctx.fill();

          const grad = hctx.createRadialGradient(cx + ox, cy + oy, ry * 0.1, cx + ox, cy + oy, rx);
          grad.addColorStop(0, '#f2f2f2');
          grad.addColorStop(0.75, '#b8b8b8');
          grad.addColorStop(1, '#303030');
          hctx.fillStyle = grad;
          hctx.beginPath();
          hctx.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2);
          hctx.fill();
        }
      }
    }
  }

  const hData = hctx.getImageData(0, 0, w, w).data;
  const height = new Float32Array(w * w);
  const rough = new Float32Array(w * w);
  for (let i = 0; i < w * w; i++) {
    const hv = hData[i * 4] / 255;
    height[i] = hv;
    rough[i] = clamp(1 - hv * 0.85);
  }

  return {
    map: canvasTex(c, metres, metres, true),
    normalMap: heightToNormalMap(height, w, w, 2.2, metres, metres),
    roughnessMap: valuesToRoughnessMap(rough, w, w, 0.22, 0.45, metres, metres),
  };
}

/**
 * Subtle linear roughness variation map for metals (steel, painted dark metal).
 */
export function pbrMetalRoughness({ w = 256, metres = 2, minR = 0.18, maxR = 0.36, seed = 67 } = {}) {
  const f = periodicFbm(w, w, 6, 3, seed);
  return valuesToRoughnessMap(f, w, w, minR, maxR, metres, metres);
}
