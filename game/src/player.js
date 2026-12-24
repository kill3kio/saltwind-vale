// Moving through the vale: walking, sprinting on stamina, hopping fences,
// riding Bramble, and click-to-walk for the mouse. Terrain pushes back:
// lanes are fast, forest and highland slow you, water stops you.
import { clamp, dist } from './random.js';
import { held, tapped } from './input.js';
import { biomeAt, isWalkable, collide, roadDist } from './terrain.js';
import { chime } from './audio.js';

export function createPlayer() {
  return {
    x: 1240, y: 2030, vx: 0, vy: 0, face: 1, moving: false,
    walkPhase: 0, stamina: 1, hp: 1, mounted: false, hopT: 0, speedNorm: 0,
  };
}

export function createHorse() {
  return { x: 1330, y: 2100, face: -1, phase: 0, speedNorm: 0, grazeT: 0 };
}

function terrainSpeed(x, y) {
  if (roadDist(x, y) < 30) return 1.16; // made lanes carry you
  return { forest: 0.78, rock: 0.66, snow: 0.6, sand: 0.86, highland: 0.9 }[biomeAt(x, y)] ?? 1;
}

export function updatePlayer(G, dt) {
  const p = G.player, h = G.horse;
  let mx = (held(G, 'd', 'arrowright') ? 1 : 0) - (held(G, 'a', 'arrowleft') ? 1 : 0);
  let my = (held(G, 's', 'arrowdown') ? 1 : 0) - (held(G, 'w', 'arrowup') ? 1 : 0);
  if (mx || my) G.waypoint = null;
  if (!mx && !my && G.waypoint) {
    const dx = G.waypoint.x - p.x, dy = G.waypoint.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) G.waypoint = null;
    else { mx = dx / d; my = dy / d; }
  }
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;

  const wantSprint = held(G, 'shift') && (mx || my);
  const sprinting = wantSprint && p.stamina > 0.02;
  if (sprinting) p.stamina = clamp(p.stamina - dt * (p.mounted ? 0.10 : 0.24), 0, 1);
  else p.stamina = clamp(p.stamina + dt * 0.16, 0, 1);

  if (tapped(G, ' ') && p.hopT <= 0 && !p.mounted) p.hopT = 0.42;
  p.hopT = Math.max(0, p.hopT - dt);

  const base = p.mounted ? 470 : 252;
  const speed = base * (sprinting ? 1.52 : 1) * terrainSpeed(p.x, p.y) * (p.hopT > 0 ? 1.12 : 1);
  const accel = p.mounted ? 3.2 : 7.5; // Bramble gathers herself; feet are nimble
  p.vx += (mx * speed - p.vx) * Math.min(1, accel * dt);
  p.vy += (my * speed - p.vy) * Math.min(1, accel * dt);
  if (!mx && !my && Math.hypot(p.vx, p.vy) < 6) { p.vx = 0; p.vy = 0; }

  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (isWalkable(nx, p.y)) p.x = nx; else p.vx *= 0.3;
  if (isWalkable(p.x, ny)) p.y = ny; else p.vy *= 0.3;
  [p.x, p.y] = collide(G.world, p.x, p.y, p.mounted ? 20 : 13);

  const spd = Math.hypot(p.vx, p.vy);
  p.moving = spd > 18;
  p.speedNorm = clamp(spd / (p.mounted ? 700 : 380), 0, 1);
  if (Math.abs(p.vx) > 14) p.face = p.vx > 0 ? 1 : -1;
  p.walkPhase += dt * (4 + spd * 0.045);

  if (p.mounted) {
    h.x = p.x; h.y = p.y; h.face = p.face;
    h.speedNorm = p.speedNorm;
    h.phase += dt * (3 + spd * 0.038);
    if (spd > 260 && Math.random() < dt * 22) spawnDust(G, p.x - p.face * 44, p.y + 6);
  } else {
    h.speedNorm = Math.max(0, h.speedNorm - dt * 2);
    h.phase += dt * 2;
    // Unattended, Bramble ambles a few steps and grazes.
    h.grazeT -= dt;
    if (h.grazeT < -6) h.grazeT = 4 + Math.random() * 5;
  }
  if (p.moving && !p.mounted && sprinting && Math.random() < dt * 9) {
    spawnDust(G, p.x, p.y + 4);
  }
}

function spawnDust(G, x, y) {
  G.particles.push({
    kind: 'dust', x: x + (Math.random() - 0.5) * 22, y: y + (Math.random() - 0.5) * 8,
    vx: (Math.random() - 0.5) * 26, vy: -14 - Math.random() * 18,
    r: 6 + Math.random() * 8, life: 0.85, maxLife: 0.85,
  });
}

// F mounts or dismounts when Bramble is close; the prompt lives in hud.js.
export function tryMountToggle(G) {
  const p = G.player, h = G.horse;
  if (p.mounted) {
    p.mounted = false;
    p.x = h.x + 34; p.y = h.y + 22;
    [p.x, p.y] = collide(G.world, p.x, p.y, 13);
    G.banner = null;
    floatText(G, p.x, p.y - 84, 'Bramble will wait here', '#ffe9b0');
    chime(G, 'mount');
    return true;
  }
  if (dist(p.x, p.y, h.x, h.y) < 96) {
    p.mounted = true;
    p.x = h.x; p.y = h.y;
    floatText(G, p.x, p.y - 130, 'Riding Bramble — Shift to gallop', '#ffe9b0');
    chime(G, 'mount');
    return true;
  }
  return false;
}

export function floatText(G, x, y, text, color = '#ffffff') {
  G.floaters.push({ x, y, text, color, life: 2.2 });
}

export function burst(G, x, y, kind = 'spark', count = 22) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 150;
    G.particles.push({
      kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
      r: 2.4 + Math.random() * 3.2, life: 0.9 + Math.random() * 0.7, maxLife: 1.4,
    });
  }
}
