// Deterministic randomness and small math helpers. The whole vale is grown
// from one seed, so every visitor (and every screenshot) sees the same world.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const distSq = (ax, ay, bx, by) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
export const TAU = Math.PI * 2;

// Stable 0..1 hash of an integer pair: per-tile speckle that never flickers.
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth value noise over a seeded lattice, for moisture and meadow mottling.
export function makeNoise(seed, cell) {
  const rng = mulberry32(seed);
  const grid = new Map();
  const at = (ix, iy) => {
    const key = ix * 4096 + iy;
    if (!grid.has(key)) grid.set(key, rng());
    return grid.get(key);
  };
  return function noise(x, y) {
    const gx = x / cell, gy = y / cell;
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return lerp(
      lerp(at(ix, iy), at(ix + 1, iy), sx),
      lerp(at(ix, iy + 1), at(ix + 1, iy + 1), sx),
      sy,
    );
  };
}

// Distance from a point to a segment; roads and rivers are polylines of these.
export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function distToPolyline(px, py, points) {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const d = distToSegment(px, py, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

// Compass point for a bearing in radians (0 = east, -PI/2 = north).
export function compassOf(angle) {
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(((angle % TAU) + TAU) % TAU / (TAU / 8)) % 8;
  return names[idx];
}

export function formatClock(hours) {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
