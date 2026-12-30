/*
 * Outer hill terrain. The heights are baked by `npm run terrain` into
 * src/assets/outer-hills.bin; this file says how to read them.
 *
 * The hills are invented scenery in the style of the Chittagong hill country.
 * They are not surveyed, unlike the campus layout they surround.
 */
export const TERRAIN = {
  centre: [60, 230], // plan [east, north] of the middle of the grid
  size: 2400, // metres along each side
  cells: 600, // height samples are size / cells = 4 m apart
  step: 0.02, // metres per stored height unit
};

const N = TERRAIN.cells + 1;

/** Heights (Float32Array, row by row from north to south) -> bytes to compress. */
export function packHeights(h) {
  const out = new Uint8Array(N * N * 2);
  const q = Int32Array.from(h, (v) => Math.round(v / TERRAIN.step));
  for (let i = 0; i < q.length; i++) {
    const x = i % N;
    const guess = (x ? q[i - 1] : 0) + (i >= N ? q[i - N] : 0) - (x && i >= N ? q[i - N - 1] : 0);
    const d = q[i] - guess;
    const z = d >= 0 ? d * 2 : -d * 2 - 1; // small numbers either side of zero
    out[i] = z & 255;
    out[N * N + i] = z >> 8;
  }
  return out;
}

export function unpackHeights(bytes) {
  const q = new Int32Array(N * N);
  const h = new Float32Array(N * N);
  for (let i = 0; i < q.length; i++) {
    const x = i % N;
    const z = bytes[i] | (bytes[N * N + i] << 8);
    q[i] = (z & 1 ? -(z + 1) / 2 : z / 2) + (x ? q[i - 1] : 0) + (i >= N ? q[i - N] : 0) - (x && i >= N ? q[i - N - 1] : 0);
    h[i] = q[i] * TERRAIN.step;
  }
  return h;
}
