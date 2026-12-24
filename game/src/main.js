// Saltwind Vale: the game loop. Builds the seeded world, wires input,
// quests, people, wildlife, weather and the day-night cycle together, and
// paints each frame ground-first, actors y-sorted, sky-light last.
import { clamp, dist, mulberry32, TAU } from './random.js';
import { buildWorld, isWalkable, ROADS } from './terrain.js';
import { SETTLEMENTS, LANDMARKS, NPC_DEFS, SHARDS, buildLamps } from './world-data.js';
import { createInput, attachInput, tapped } from './input.js';
import { createAudio, updateAudio, toggleMute } from './audio.js';
import { createPlayer, createHorse, updatePlayer, tryMountToggle, floatText } from './player.js';
import { createQuestState, computeRoute, interact, nearestInteractable, updateShards } from './quests.js';
import { drawGround, worldDrawables } from './render-world.js';
import { drawPlayer, drawHorse, drawNpc, drawWildlife, drawClouds, drawParticles, drawRain, drawFloaters } from './render-actors.js';
import { buildMinimap, drawHud, drawTitle } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const world = buildWorld();
world.roadsForMap = ROADS;

const G = {
  world,
  lamps: buildLamps(),
  input: createInput(),
  audio: createAudio(),
  player: createPlayer(),
  horse: createHorse(),
  quest: createQuestState(),
  shards: SHARDS.map((s) => ({ ...s, taken: false })),
  npcs: NPC_DEFS.map((def, i) => ({
    ...def, face: i % 2 ? -1 : 1, moving: false, phase: i * 1.7,
    lineIdx: 0, tx: def.x, ty: def.y, waitT: i * 0.8,
    hair: ['#6e3a22', '#3a2a1c', '#c9c2ae', '#2a1c12', '#8a5a34', '#4a2e1a', '#b5523c', '#e8e2d0'][i],
  })),
  wildlife: [],
  birds: [],
  clouds: [],
  particles: [],
  floaters: [],
  coins: 12,
  t: 0,
  timeOfDay: 9.4,
  darkness: 0,
  warmth: 0,
  rain: 0,
  rainTarget: 0,
  rainTimer: 110,
  cam: { x: 1240, y: 1980, zoom: 0.86 },
  started: false,
  paused: false,
  mapOpen: false,
  helpOpen: false,
  logOpen: false,
  dialogue: null,
  banner: null,
  toast: null,
  prompt: null,
  waypoint: null,
  route: null,
  routeTarget: null,
  routeLength: 0,
  questTargetNpc: null,
  discovered: new Set(),
  frozen: false,
  routeTimer: 0,
};
G.minimap = buildMinimap(world);
attachInput(G, canvas);
seedLife();
computeRoute(G);
applyShotMode();

function seedLife() {
  const rng = mulberry32(987654);
  const deerHomes = [[3300, 1180], [1620, 1180], [4280, 1620], [2380, 2380]];
  for (const [hx, hy] of deerHomes) {
    for (let i = 0; i < 3; i++) {
      G.wildlife.push({
        kind: 'deer', x: hx + (rng() - 0.5) * 260, y: hy + (rng() - 0.5) * 200,
        hx, hy, face: rng() > 0.5 ? 1 : -1, moving: false, phase: rng() * 9,
        tx: hx, ty: hy, waitT: rng() * 4, state: 'graze', seed: rng(),
      });
    }
  }
  const rabbitHomes = [[1580, 2580], [2140, 1820], [3560, 1180], [1240, 2380], [4020, 2060]];
  for (const [hx, hy] of rabbitHomes) {
    for (let i = 0; i < 3; i++) {
      G.wildlife.push({
        kind: 'rabbit', x: hx + (rng() - 0.5) * 200, y: hy + (rng() - 0.5) * 160,
        hx, hy, face: 1, moving: false, phase: rng() * 9, tx: hx, ty: hy,
        waitT: rng() * 3, coat: ['#c9b8a6', '#a89a8a', '#e2d8cc'][(rng() * 3) | 0], seed: rng(),
      });
    }
  }
  for (let i = 0; i < 7; i++) {
    G.wildlife.push({
      kind: 'sheep', x: 2380 + (rng() - 0.5) * 300, y: 1900 + (rng() - 0.5) * 170,
      hx: 2380, hy: 1900, face: rng() > 0.5 ? 1 : -1, moving: false,
      phase: rng() * 9, tx: 2380, ty: 1900, waitT: rng() * 5, seed: rng(),
    });
  }
  for (let i = 0; i < 9; i++) {
    G.birds.push({
      cx: 2600, cy: 1300, r: 260 + i * 42, ang: (i / 9) * TAU, spd: 0.055,
      x: 0, y: 0, face: 1, phase: rng() * 9, gull: false, shadowDrop: 130,
    });
  }
  for (let i = 0; i < 6; i++) {
    G.birds.push({
      cx: 720, cy: 2140, r: 150 + i * 46, ang: (i / 6) * TAU, spd: 0.11,
      x: 0, y: 0, face: 1, phase: rng() * 9, gull: true, shadowDrop: 90,
    });
  }
  for (let i = 0; i < 15; i++) {
    const puffs = [];
    for (let p = 0; p < 5; p++) {
      puffs.push([(p - 2) * 52 + (rng() - 0.5) * 26, (rng() - 0.5) * 30, 40 + rng() * 34]);
    }
    G.clouds.push({
      x: rng() * 5600 - 200, y: rng() * 3600 - 100,
      s: 0.8 + rng() * 0.9, speed: 14 + rng() * 18, puffs,
    });
  }
}

// Deterministic scenes for the entry screenshots: real game state, posed.
function applyShotMode() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  G.frozen = true;
  G.started = true;
  const place = (x, y, face, camX, camY, zoom) => {
    G.player.x = x; G.player.y = y; G.player.face = face;
    G.player.vx = face * 130; G.player.vy = 24; G.player.moving = true;
    G.player.walkPhase = 2.3;
    G.cam.x = camX; G.cam.y = camY; G.cam.zoom = zoom;
  };
  if (shot === 'cover') {
    G.t = 14.2; G.timeOfDay = 9.6;
    G.quest.stage = 1; G.coins = 25; G.quest.shards = 1; G.shards[0].taken = true;
    place(1460, 1870, 1, 1460, 1660, 0.58);
    G.horse.x = 1368; G.horse.y = 1946; G.horse.face = 1; G.horse.phase = 1.4;
    G.toast = { text: '✦ Brinehaven Coast — the road to Millbrook', until: 9999 };
  } else if (shot === 'map') {
    G.t = 22.6; G.timeOfDay = 11.2;
    G.quest.stage = 2; G.quest.beaconsLit = ['beacon-coast'];
    G.coins = 65; G.quest.shards = 2; G.shards[0].taken = G.shards[1].taken = true;
    place(1760, 1700, 1, 1760, 1700, 0.82);
    G.horse.x = 1670; G.horse.y = 1760; G.horse.face = 1;
    G.mapOpen = true;
  } else if (shot === 'ride') {
    G.t = 31.7; G.timeOfDay = 17.85;
    G.quest.stage = 2; G.quest.beaconsLit = ['beacon-coast', 'beacon-lake'];
    G.coins = 105; G.quest.shards = 3;
    G.shards[0].taken = G.shards[1].taken = G.shards[3].taken = true;
    place(3960, 1290, 1, 4020, 1335, 0.74);
    G.player.mounted = true;
    G.player.vx = 560; G.player.vy = 150; G.player.speedNorm = 0.86;
    G.horse.x = G.player.x; G.horse.y = G.player.y; G.horse.face = 1;
    G.horse.phase = 2.9; G.horse.speedNorm = 0.86;
    for (let i = 0; i < 26; i++) {
      G.particles.push({
        kind: i % 2 ? 'firefly' : 'dust',
        x: 3560 + ((i * 173) % 980), y: 1080 + ((i * 211) % 560),
        vx: 0, vy: 0, r: 7, life: 2, maxLife: 2, seed: i * 0.37,
      });
    }
    G.toast = { text: '✦ Thornwick Pines — dusk ride to the East Beacon', until: 9999 };
  } else if (shot === 'quest') {
    G.t = 18.4; G.timeOfDay = 15.6;
    G.quest.stage = 2; G.quest.beaconsLit = ['beacon-coast'];
    G.coins = 65; G.quest.shards = 2; G.shards[0].taken = G.shards[1].taken = true;
    place(1472, 2576, 1, 1550, 2546, 0.82);
    G.player.moving = false; G.player.vx = 0; G.player.vy = 0;
    G.horse.x = 1376; G.horse.y = 2668; G.horse.face = 1; G.horse.phase = 0.8;
    const fen = G.npcs.find((n) => n.id === 'fen');
    fen.x = 1564; fen.y = 2562; fen.face = -1; fen.moving = false;
    G.dialogue = {
      npc: fen, until: 9999,
      text: 'One beacon lit, two to go. Follow the golden route north-east to the Lake Beacon — Bramble will make short work of the shore road.',
    };
    G.banner = {
      title: 'Coast Beacon Lit',
      sub: '1 of 3 beacons lit — next: the Lake Beacon, east of Millbrook',
      until: 9999,
    };
  }
  // Keep posed scenes clear: clouds drift to the edges, never over the cast.
  for (const cloud of G.clouds) {
    if (Math.abs(cloud.x - G.cam.x) < 760 && Math.abs(cloud.y - G.cam.y) < 480) {
      cloud.x += cloud.x < G.cam.x ? -980 : 980;
      cloud.y += cloud.y < G.cam.y ? -560 : 560;
    }
  }
  updateSky();
  computeRoute(G);
  // Posed actors should not wander off between load and shutter.
  for (const npc of G.npcs) { npc.tx = npc.x; npc.ty = npc.y; npc.waitT = 999; }
  for (const a of G.wildlife) { a.tx = a.x; a.ty = a.y; a.waitT = 999; }
}

function updateSky() {
  const sun = Math.sin(((G.timeOfDay - 6) / 12) * Math.PI);
  G.darkness = clamp(0.62 - (sun + 0.25) * 0.62, 0, 0.62);
  G.warmth = clamp(1 - Math.abs(sun - 0.05) * 2.1, 0, 1);
}

function wander(actor, dt, speed, radius, fleeFrom) {
  actor.waitT -= dt;
  let tx = actor.tx, ty = actor.ty;
  if (fleeFrom && dist(actor.x, actor.y, fleeFrom.x, fleeFrom.y) < 150) {
    tx = actor.x + (actor.x - fleeFrom.x) * 2.4;
    ty = actor.y + (actor.y - fleeFrom.y) * 2.4;
    speed *= 2.6;
    actor.state = 'flee';
  } else if (actor.waitT <= 0) {
    actor.tx = actor.hx !== undefined ? actor.hx + (Math.random() - 0.5) * radius * 2
      : actor.x + (Math.random() - 0.5) * radius;
    actor.ty = actor.hy !== undefined ? actor.hy + (Math.random() - 0.5) * radius * 1.4
      : actor.y + (Math.random() - 0.5) * radius * 0.7;
    actor.waitT = 3 + Math.random() * 5;
    actor.state = Math.random() > 0.5 ? 'graze' : 'idle';
    tx = actor.tx; ty = actor.ty;
  }
  const dx = tx - actor.x, dy = ty - actor.y;
  const d = Math.hypot(dx, dy);
  actor.moving = d > 14 && actor.waitT < 2.6;
  if (actor.moving) {
    const nx = actor.x + (dx / d) * speed * dt;
    const ny = actor.y + (dy / d) * speed * dt;
    if (isWalkable(nx, ny)) { actor.x = nx; actor.y = ny; }
    else actor.waitT = Math.min(actor.waitT, 0.2);
    if (Math.abs(dx) > 6) actor.face = dx > 0 ? 1 : -1;
    actor.phase += dt * (actor.kind === 'rabbit' ? 13 : 8.5);
  } else {
    actor.phase += dt * 1.6;
  }
}

function updatePeopleAndLife(dt) {
  for (const npc of G.npcs) {
    npc.hx = npc.x; // anchor wander to wherever they currently stand
    wander(npc, dt, 44, 130, null);
  }
  for (const a of G.wildlife) {
    wander(a, dt, a.kind === 'deer' ? 52 : a.kind === 'rabbit' ? 74 : 30,
      a.kind === 'sheep' ? 190 : 300, a.kind === 'sheep' ? null : G.player);
  }
  for (const bird of G.birds) {
    bird.ang += dt * bird.spd;
    if (!bird.gull) {
      bird.cx += dt * 26;
      if (bird.cx > 5600) bird.cx = -300;
    }
    const nx = bird.cx + Math.cos(bird.ang) * bird.r;
    const ny = bird.cy + Math.sin(bird.ang) * bird.r * 0.55;
    bird.face = nx >= bird.x ? 1 : -1;
    bird.x = nx; bird.y = ny;
  }
  for (const cloud of G.clouds) {
    cloud.x += dt * cloud.speed * (1 + G.rain);
    if (cloud.x > 5800) { cloud.x = -600; cloud.y = Math.random() * 3400; }
  }
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += (p.vx ?? 0) * dt;
    p.y += (p.vy ?? 0) * dt;
    if (p.kind === 'spark') p.vy += 190 * dt;
    if (p.kind === 'dust') { p.vx *= 0.94; p.vy *= 0.94; }
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= dt * 34; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
  // Ambient motes: pollen by day, fireflies as the light goes.
  const kind = G.darkness > 0.3 ? 'firefly' : 'pollen';
  if (Math.random() < dt * 7 && G.particles.length < 240) {
    G.particles.push({
      kind,
      x: G.player.x + (Math.random() - 0.5) * 980,
      y: G.player.y + (Math.random() - 0.5) * 620,
      vx: (Math.random() - 0.5) * 22, vy: -6 - Math.random() * 14,
      r: 2 + Math.random() * 2, life: 3.6, maxLife: 3.6, seed: Math.random(),
    });
  }
  if (G.rain > 0.3 && Math.random() < dt * 26) {
    G.particles.push({
      kind: 'splash',
      x: G.player.x + (Math.random() - 0.5) * 1100,
      y: G.player.y + (Math.random() - 0.5) * 680,
      vx: 0, vy: 0, r: 7, life: 0.55, maxLife: 0.55,
    });
  }
}

function checkDiscovery() {
  for (const town of SETTLEMENTS) {
    if (!G.discovered.has(town.id) && dist(G.player.x, G.player.y, town.x, town.y) < town.r) {
      G.discovered.add(town.id);
      G.toast = { text: `✦ ${town.name} — ${town.kind}`, until: G.t + 4.4 };
    }
  }
  for (const lm of LANDMARKS) {
    if (!G.discovered.has(lm.id) && dist(G.player.x, G.player.y, lm.x, lm.y) < 230) {
      G.discovered.add(lm.id);
      G.toast = { text: `✦ ${lm.name}`, until: G.t + 4.4 };
    }
  }
}

function screenToWorld(sx, sy) {
  return {
    x: G.cam.x + (sx - 640) / G.cam.zoom,
    y: G.cam.y + (sy - 360) / G.cam.zoom,
  };
}

function handleActions() {
  const click = G.input.mouse.clicked;
  G.input.mouse.clicked = null;
  if (!G.started) {
    if (click || tapped(G, 'enter', ' ')) {
      G.started = true;
      G.banner = {
        title: 'Saltwind Vale',
        sub: 'Speak with Mira in Brinehaven — follow the golden route',
        until: G.t + 5,
      };
      statusLine.textContent = 'Exploring Saltwind Vale. Current task: speak with Mira in Brinehaven.';
    }
    return;
  }
  if (tapped(G, 'escape')) {
    if (G.mapOpen || G.helpOpen || G.logOpen) {
      G.mapOpen = G.helpOpen = G.logOpen = false;
    } else G.paused = !G.paused;
    return;
  }
  if (tapped(G, 'p')) G.paused = !G.paused;
  if (G.paused) return;
  if (tapped(G, 'm')) { G.mapOpen = !G.mapOpen; G.helpOpen = false; }
  if (tapped(G, 'h')) { G.helpOpen = !G.helpOpen; G.mapOpen = false; }
  if (tapped(G, 'q')) G.logOpen = !G.logOpen;
  if (tapped(G, 'n')) {
    floatText(G, G.player.x, G.player.y - 110,
      toggleMute(G) ? 'Music muted (N)' : 'Music on (N)', '#ffe9b0');
  }
  if (tapped(G, 'r')) {
    G.rainTarget = G.rainTarget > 0.5 ? 0 : 1;
    floatText(G, G.player.x, G.player.y - 110,
      G.rainTarget ? 'A rain shower rolls in…' : 'The shower passes', '#bfe9ff');
  }
  if (G.mapOpen || G.helpOpen) return;
  if (tapped(G, 'e')) {
    if (G.dialogue) G.dialogue = null;
    else interact(G);
  }
  if (tapped(G, 'f')) tryMountToggle(G);
  if (click) {
    if (G.dialogue) { G.dialogue = null; return; }
    const target = screenToWorld(click.x, click.y);
    const hit = nearestInteractable(G);
    if (hit && dist(target.x, target.y,
      hit.npc?.x ?? hit.beacon.x, hit.npc?.y ?? hit.beacon.y) < 90) {
      interact(G);
    } else if (isWalkable(target.x, target.y)) {
      G.waypoint = target;
    }
  }
  if (G.input.wheel) {
    G.cam.zoom = clamp(G.cam.zoom * (G.input.wheel > 0 ? 0.9 : 1.11), 0.55, 1.35);
    G.input.wheel = 0;
  }
}

function update(dt) {
  handleActions();
  if (G.paused || G.mapOpen || G.helpOpen) { G.input.pressed.clear(); return; }
  G.t += dt;
  if (G.started) G.timeOfDay = (G.timeOfDay + dt / 15) % 24; // a day in six minutes
  updateSky();
  // Passing showers, unless the player is conducting the weather.
  G.rainTimer -= dt;
  if (G.rainTimer <= 0) {
    G.rainTarget = G.rainTarget > 0.5 ? 0 : 1;
    G.rainTimer = G.rainTarget ? 26 : 95 + Math.random() * 70;
  }
  G.rain += clamp(G.rainTarget - G.rain, -dt * 0.24, dt * 0.24);
  if (G.started) {
    updatePlayer(G, dt);
    updateShards(G);
    checkDiscovery();
    G.routeTimer -= dt;
    if (G.routeTimer <= 0) { G.routeTimer = 0.45; computeRoute(G); }
    const hit = nearestInteractable(G);
    if (hit) G.prompt = `E — ${hit.label}`;
    else if (!G.player.mounted && dist(G.player.x, G.player.y, G.horse.x, G.horse.y) < 110) {
      G.prompt = 'F — Ride Bramble';
    } else if (G.player.mounted) G.prompt = 'F — Dismount · Shift — Gallop';
    else G.prompt = null;
    if (G.dialogue && G.t > G.dialogue.until) G.dialogue = null;
  }
  updatePeopleAndLife(dt);
  updateParticles(dt);
  updateAudio(G);
  // Camera: lead the player a little, never show beyond the vale's edge.
  const lookX = G.player.x + G.player.vx * 0.32;
  const lookY = G.player.y + G.player.vy * 0.32;
  const k = Math.min(1, dt * 3.4);
  G.cam.x += (lookX - G.cam.x) * k;
  G.cam.y += (lookY - G.cam.y) * k;
  clampCamera();
  G.input.pressed.clear();
}

function clampCamera() {
  const halfW = 640 / G.cam.zoom, halfH = 360 / G.cam.zoom;
  G.cam.x = halfW * 2 >= 5200 ? 2600 : clamp(G.cam.x, halfW - 120, 5200 - halfW + 120);
  G.cam.y = halfH * 2 >= 3400 ? 1700 : clamp(G.cam.y, halfH - 90, 3400 - halfH + 90);
}

function viewBounds() {
  const halfW = 640 / G.cam.zoom, halfH = 360 / G.cam.zoom;
  return {
    x0: G.cam.x - halfW, x1: G.cam.x + halfW,
    y0: G.cam.y - halfH, y1: G.cam.y + halfH,
  };
}

function render() {
  const view = viewBounds();
  ctx.fillStyle = '#2a6b8c';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(G.cam.zoom, G.cam.zoom);
  ctx.translate(-G.cam.x, -G.cam.y);
  drawGround(ctx, G, view);
  drawWildlife(ctx, G, view);
  const drawables = worldDrawables(ctx, G, view);
  for (const npc of G.npcs) {
    if (npc.x > view.x0 - 120 && npc.x < view.x1 + 120 && npc.y > view.y0 - 160 && npc.y < view.y1 + 120) {
      drawables.push({ y: npc.y, fn: () => drawNpc(ctx, G, npc) });
    }
  }
  drawables.push({ y: G.horse.y, fn: () => drawHorse(ctx, G, G.player.mounted) });
  if (!G.player.mounted) drawables.push({ y: G.player.y, fn: () => drawPlayer(ctx, G) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.fn();
  drawParticles(ctx, G);
  drawFloaters(ctx, G);
  drawClouds(ctx, G, view);
  drawRain(ctx, G, view);
  ctx.restore();
  drawSkyLight(view);
  // Vignette: the vale glows in the middle, edges fall away.
  const vignette = ctx.createRadialGradient(640, 360, 380, 640, 360, 820);
  vignette.addColorStop(0, 'rgba(10,24,32,0)');
  vignette.addColorStop(1, 'rgba(10,24,32,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 1280, 720);
  if (G.started) drawHud(ctx, G);
  else drawTitle(ctx, G);
}

// Dusk warmth, night blue, lamp bloom: one grade over the whole painting.
function drawSkyLight(view) {
  if (G.warmth > 0.03 && G.darkness > 0.04) {
    ctx.fillStyle = `rgba(255,138,66,${G.warmth * G.darkness * 0.55})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
  if (G.darkness > 0.03) {
    ctx.fillStyle = `rgba(22,34,78,${G.darkness * (1 - G.warmth * 0.55) * 0.52})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
  if (G.rain > 0.03) {
    ctx.fillStyle = `rgba(70,96,120,${G.rain * 0.22})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
  if (G.darkness <= 0.16) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glowAt = (x, y, r, strength) => {
    const sx = 640 + (x - G.cam.x) * G.cam.zoom;
    const sy = 360 + (y - G.cam.y) * G.cam.zoom;
    if (sx < -r || sx > 1280 + r || sy < -r || sy > 720 + r) return;
    const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    grad.addColorStop(0, `rgba(255,196,96,${strength})`);
    grad.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
  };
  for (const lamp of G.lamps) {
    if (lamp.x > view.x0 - 120 && lamp.x < view.x1 + 120 && lamp.y > view.y0 - 120 && lamp.y < view.y1 + 120) {
      glowAt(lamp.x, lamp.y - 52, 86 * G.cam.zoom + 30, G.darkness * 0.5);
    }
  }
  for (const beaconId of G.quest.beaconsLit) {
    const beacon = { 'beacon-coast': [850, 1620], 'beacon-lake': [3180, 1440], 'beacon-east': [4160, 1820] }[beaconId];
    if (beacon) glowAt(beacon[0], beacon[1] - 104, 190 * G.cam.zoom + 50, G.darkness * 0.55);
  }
  glowAt(G.player.x, G.player.y - 44, 120 * G.cam.zoom + 34, G.darkness * 0.34);
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  if (!G.frozen) update(dt);
  else { updateSky(); G.input.pressed.clear(); }
  render();
  if (!window.__saltwindReady) {
    window.__saltwindReady = true;
    window.__saltwind = G;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
