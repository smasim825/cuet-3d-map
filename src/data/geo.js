/*
 * Coordinates.
 *
 * Plan positions are [east, north] in metres from the centre of the CUET Main
 * Gate. The scene uses +x = east, +y = up, -z = north, so north never changes
 * from one component to the next. One unit is one metre and y = 0 is the ground at
 * the Main Gate; see ground.js for heights.
 *
 * This is the only conversion between latitude / longitude and the scene: a plane
 * touching the WGS84 ellipsoid at ORIGIN. `npm run validate` compares it with UTM
 * zone 46N and lists every building with its confidence in docs/measurements.md.
 */
export const ORIGIN = { lat: 22.46009, lon: 91.97108 };

// Metres per degree at the origin (WGS84 ellipsoid).
const METRES_PER_DEG_LAT = 110736.5;
const METRES_PER_DEG_LON = 102925;

export const fromLatLon = (lat, lon) => [
  (lon - ORIGIN.lon) * METRES_PER_DEG_LON,
  (lat - ORIGIN.lat) * METRES_PER_DEG_LAT,
];
export const toLatLon = ([e, n]) => ({
  lat: ORIGIN.lat + n / METRES_PER_DEG_LAT,
  lon: ORIGIN.lon + e / METRES_PER_DEG_LON,
});

/** Plan [east, north] -> scene { x, z }. */
export const toScene = ([e, n]) => ({ x: e, z: -n });

/** Compass-plan angle (degrees, counter-clockwise seen from above) -> rotation.y. */
export const yaw = (deg) => (deg * Math.PI) / 180;

/** Smooth curve through points (Catmull-Rom); extra values such as widths are smoothed too. */
export function smooth(pts, per = 5) {
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t
        + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t
        + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** The points of one side of a building; `curved` sides are smoothed. */
export const sidePoints = (side) => (side.curved ? smooth(side.pts) : side.pts);

/** Closed outline of a building: from `outline`, or by joining its `sides`. */
export function footprint(b) {
  if (b.outline) return b.outline;
  return b.sides.flatMap((s) => sidePoints(s).slice(0, -1));
}

export function inside([e, n], poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[a, b], [c, d]] = [poly[i], poly[j]];
    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}

/** Distance from a point to a polyline. */
export function distanceToPath([e, n], path) {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const [[a, b], [c, d]] = [path[i], path[i + 1]];
    const [u, v] = [c - a, d - b];
    const t = Math.max(0, Math.min(1, ((e - a) * u + (n - b) * v) / (u * u + v * v || 1)));
    best = Math.min(best, Math.hypot(e - a - u * t, n - b - v * t));
  }
  return best;
}
