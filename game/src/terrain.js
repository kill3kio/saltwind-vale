// Seeded terrain: elevation, biomes, water, and everything scattered on the
// ground (trees, rocks, flowers, grass). One pass at load grows the whole
// vale; rendering and collision then read from these tables.
import { mulberry32, makeNoise, clamp, dist, distToPolyline, hash2 } from './random.js';
import { WORLD, SETTLEMENTS, LANDMARKS, RIVERS, LAKE, roadPolylines, buildHouses } from './world-data.js';

export const TILE = 40;
export const COLS = Math.ceil(WORLD.w / TILE);
export const ROWS = Math.ceil(WORLD.h / TILE);

// Mountain hearts: a northern range and an eastern ridge.
const PEAKS = [
  [620, 430, 520], [1280, 360, 580], [1960, 420, 540], [2620, 370, 600],
  [3320, 430, 540], [4040, 390, 580], [4720, 470, 540], [5050, 1080, 420],
  [5100, 1760, 400], [900, 860, 320],
];
// Pine-forest hearts; moisture noise frays their edges.
const FORESTS = [
  [3720, 1000, 720], [1500, 940, 520], [4320, 1520, 560],
  [1180, 2880, 470], [2620, 2620, 430], [3300, 760, 420], [700, 1300, 380],
];

const moisture = makeNoise(WORLD.seed ^ 0x77c1, 420);
const mottle = makeNoise(WORLD.seed ^ 0x31d7, 260);
export const ROADS = roadPolylines();

export function coastX(y) {
  return 430 + 180 * Math.sin(y * 0.0016 + 1.2) + 90 * Math.sin(y * 0.0041);
}

export function elevation(x, y) {
  let e = 0;
  for (const [px, py, r] of PEAKS) {
    const d = dist(x, y, px, py) / r;
    if (d < 1.6) e += Math.max(0, 1 - d * d) ** 1.5;
  }
  e += clamp((x - 4350) / 1600, 0, 0.30); // eastern highlands shelf
  e += clamp((680 - y) / 1800, 0, 0.20); // land rises toward the range
  return e;
}

function forestness(x, y) {
  let f = 0;
  for (const [fx, fy, r] of FORESTS) {
    const d = dist(x, y, fx, fy) / r;
    if (d < 1.5) f = Math.max(f, 1 - d);
  }
  return f * (0.55 + moisture(x, y) * 0.8);
}

export function lakeNorm(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

export function riverDist(x, y) {
  return Math.min(distToPolyline(x, y, RIVERS[0]), distToPolyline(x, y, RIVERS[1]));
}

export function roadDist(x, y) {
  let best = Infinity;
  for (const road of ROADS) best = Math.min(best, distToPolyline(x, y, road));
  return best;
}

// The biome at a point: the single source of truth for colour and collision.
export function biomeAt(x, y) {
  if (x < coastX(y)) return 'sea';
  if (lakeNorm(x, y) < 1) return 'lake';
  if (riverDist(x, y) < 30) return 'river';
  const e = elevation(x, y);
  if (e > 1.14) return 'snow';
  if (e > 0.60) return 'rock';
  const shore = Math.min(x - coastX(y), (lakeNorm(x, y) - 1) * 380, riverDist(x, y) - 30);
  if (shore < 64) return 'sand';
  if (forestness(x, y) > 0.42) return 'forest';
  if (e > 0.34) return 'highland';
  return 'meadow';
}

export const isWater = (x, y) => ['sea', 'lake', 'river'].includes(biomeAt(x, y));

// Bridges and lanes let you cross water where the road does.
export function isWalkable(x, y) {
  if (x < 60 || y < 60 || x > WORLD.w - 60 || y > WORLD.h - 60) return false;
  if (!isWater(x, y)) return true;
  return roadDist(x, y) < 44;
}

const BIOME_COLORS = {
  sea: [38, 105, 138], lake: [52, 128, 158], river: [64, 142, 170],
  sand: [232, 211, 160], meadow: [126, 184, 96], forest: [84, 148, 84],
  highland: [148, 168, 104], rock: [140, 134, 128], snow: [242, 246, 250],
};

export function biomeColor(biome, shade) {
  const [r, g, b] = BIOME_COLORS[biome];
  const s = 0.92 + shade * 0.16;
  return `rgb(${Math.min(255, r * s) | 0},${Math.min(255, g * s) | 0},${Math.min(255, b * s) | 0})`;
}

// Build every table the game needs, once, from the seed.
export function buildWorld() {
  const rng = mulberry32(WORLD.seed);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
      const biome = biomeAt(x, y);
      tiles.push({
        tx, ty, x, y, biome,
        shade: clamp(mottle(x, y) * 0.7 + hash2(tx, ty) * 0.45, 0, 1),
        elev: elevation(x, y),
      });
    }
  }
  // Foam where water meets land.
  const at = (tx, ty) => tiles[clamp(ty, 0, ROWS - 1) * COLS + clamp(tx, 0, COLS - 1)];
  for (const t of tiles) {
    t.shore = isWaterBiome(t.biome) && [at(t.tx + 1, t.ty), at(t.tx - 1, t.ty),
      at(t.tx, t.ty + 1), at(t.tx, t.ty - 1)].some((n) => !isWaterBiome(n.biome));
  }

  const houses = buildHouses();
  const clearOf = (x, y, pad) =>
    roadDist(x, y) > pad &&
    SETTLEMENTS.every((s) => dist(x, y, s.x, s.y) > s.r * 0.72) &&
    LANDMARKS.every((l) => dist(x, y, l.x, l.y) > 110) &&
    houses.every((h) => dist(x, y, h.x, h.y) > 86);

  const trees = [], rocks = [], flowers = [], grass = [], reeds = [];
  for (let i = 0; i < 26000 && trees.length < 1150; i++) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    const biome = biomeAt(x, y);
    const density = { forest: 0.92, meadow: 0.16, highland: 0.3, rock: 0.1 }[biome] ?? 0;
    if (rng() > density || !clearOf(x, y, 52)) continue;
    const pine = biome === 'forest' || biome === 'rock' || y < 1050 || rng() > 0.62;
    trees.push({ x, y, pine, s: 0.8 + rng() * 0.55, hue: rng(), sway: rng() * 6.28 });
  }
  for (let i = 0; i < 9000 && rocks.length < 300; i++) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    const biome = biomeAt(x, y);
    const density = { rock: 0.8, highland: 0.42, sand: 0.2, meadow: 0.06, forest: 0.14 }[biome] ?? 0;
    if (rng() > density || !clearOf(x, y, 46)) continue;
    rocks.push({ x, y, s: 0.6 + rng() * 1.15, seed: rng() });
  }
  for (let i = 0; i < 7000 && flowers.length < 1500; i++) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    const biome = biomeAt(x, y);
    if (!['meadow', 'forest', 'highland'].includes(biome) || roadDist(x, y) < 34) continue;
    if (moisture(x + 900, y) < 0.42) continue; // flowers gather in drifts
    flowers.push({ x, y, c: ['#ffd166', '#ff8fab', '#ffffff', '#c3a6ff', '#ff9e5e'][(rng() * 5) | 0], s: 0.7 + rng() * 0.7 });
  }
  for (let i = 0; i < 9000 && grass.length < 1900; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    const biome = biomeAt(x, y);
    if (isWaterBiome(biome) || biome === 'snow' || roadDist(x, y) < 30) continue;
    grass.push({ x, y, s: 0.7 + rng() * 0.9, lean: rng() * 6.28 });
  }
  for (let i = 0; i < 5000 && reeds.length < 260; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    const near = Math.min((lakeNorm(x, y) - 1) * 380, riverDist(x, y) - 30, x - coastX(y));
    if (near < -6 || near > 42 || roadDist(x, y) < 40) continue;
    reeds.push({ x, y, s: 0.8 + rng() * 0.6, sway: rng() * 6.28 });
  }

  // Cobble speckle along the lanes, so roads read as made, not painted.
  const cobbles = [];
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 26);
      for (let s = 0; s < steps; s++) {
        const t = s / Math.max(1, steps);
        cobbles.push({
          x: ax + (bx - ax) * t + (rng() - 0.5) * 44,
          y: ay + (by - ay) * t + (rng() - 0.5) * 44,
          r: 2.5 + rng() * 4,
        });
      }
    }
  }

  // Collision circles, bucketed so a step only tests its neighbourhood.
  const solids = [];
  for (const t of trees) solids.push({ x: t.x, y: t.y + 4, r: 11 * t.s });
  for (const r of rocks) if (r.s > 0.85) solids.push({ x: r.x, y: r.y, r: 15 * r.s });
  for (const h of houses) solids.push({ x: h.x, y: h.y + 6, r: h.w * 0.42 });
  for (const l of LANDMARKS) if (l.kind !== 'falls') solids.push({ x: l.x, y: l.y, r: 34 });
  const buckets = new Map();
  for (const s of solids) {
    const key = `${Math.floor(s.x / 220)},${Math.floor(s.y / 220)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(s);
  }

  return { tiles, trees, rocks, flowers, grass, reeds, cobbles, houses, solids, buckets };
}

export const isWaterBiome = (b) => b === 'sea' || b === 'lake' || b === 'river';

// Push a mover out of any solid it overlaps; returns the corrected position.
export function collide(world, x, y, radius) {
  const bx = Math.floor(x / 220), by = Math.floor(y / 220);
  for (let ix = bx - 1; ix <= bx + 1; ix++) {
    for (let iy = by - 1; iy <= by + 1; iy++) {
      for (const s of world.buckets.get(`${ix},${iy}`) ?? []) {
        const dx = x - s.x, dy = y - s.y;
        const d = Math.hypot(dx, dy), min = s.r + radius;
        if (d > 0.01 && d < min) { x = s.x + (dx / d) * min; y = s.y + (dy / d) * min; }
      }
    }
  }
  return [x, y];
}
