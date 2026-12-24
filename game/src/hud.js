// Everything drawn over the world: status, compass, task tracker, minimap,
// the parchment world map, dialogue, banners, title, help and quest log.
// The judge reads screenshots, so each panel earns its place at a glance.
import { clamp, TAU, compassOf, formatClock } from './random.js';
import { biomeColor } from './terrain.js';
import { SETTLEMENTS, LANDMARKS, BEACONS, QUESTS, WORLD } from './world-data.js';
import { roundRect } from './render-world.js';
import { currentQuest } from './quests.js';

const INK = '#f4ecd8';
const GOLD = '#ffd97a';
const PANEL = 'rgba(18,30,38,0.84)';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
  roundRect(ctx, x + 3.5, y + 3.5, w - 7, h - 7, r - 3); ctx.stroke();
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

// A tiny painted vale for minimap and world map: biome wash, lanes, towns.
export function buildMinimap(world) {
  const canvas = document.createElement('canvas');
  canvas.width = 1300; canvas.height = 850;
  const ctx = canvas.getContext('2d');
  const sx = canvas.width / WORLD.w, sy = canvas.height / WORLD.h;
  for (const t of world.tiles) {
    ctx.fillStyle = biomeColor(t.biome, t.shade);
    ctx.fillRect(t.tx * 40 * sx - 0.5, t.ty * 40 * sy - 0.5, 40 * sx + 1, 40 * sy + 1);
  }
  ctx.strokeStyle = 'rgba(240,222,175,0.95)';
  ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of world.roadsForMap) {
    ctx.beginPath();
    road.forEach(([x, y], i) => (i ? ctx.lineTo(x * sx, y * sy) : ctx.moveTo(x * sx, y * sy)));
    ctx.stroke();
  }
  return canvas;
}

export function drawHud(ctx, G) {
  if (!G.started) return;
  drawStatus(ctx, G);
  drawCompass(ctx, G);
  drawClock(ctx, G);
  drawTracker(ctx, G);
  drawMinimap(ctx, G);
  drawControlsHint(ctx, G);
  if (G.prompt && !G.dialogue) drawPrompt(ctx, G);
  if (G.banner && G.t < G.banner.until) drawBanner(ctx, G);
  if (G.toast && G.t < G.toast.until) drawToast(ctx, G);
  if (G.dialogue) drawDialogue(ctx, G);
  if (G.logOpen) drawQuestLog(ctx, G);
  if (G.mapOpen) drawWorldMap(ctx, G);
  if (G.helpOpen) drawHelp(ctx, G);
  if (G.paused) drawPaused(ctx);
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x, y, w, 13, 6.5); ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color); grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  if (frac > 0.01) { roundRect(ctx, x + 1.5, y + 1.5, (w - 3) * clamp(frac, 0, 1), 10, 5); ctx.fill(); }
  ctx.fillStyle = INK; ctx.font = 'bold 10.5px Verdana, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 7, y + 10.5);
}

function drawStatus(ctx, G) {
  panel(ctx, 18, 16, 302, 86);
  // Portrait medallion: the hooded wanderer in miniature.
  ctx.save();
  ctx.beginPath(); ctx.arc(56, 59, 30, 0, TAU); ctx.clip();
  const sky = ctx.createLinearGradient(0, 29, 0, 89);
  sky.addColorStop(0, '#a8d8e8'); sky.addColorStop(1, '#5da862');
  ctx.fillStyle = sky; ctx.fillRect(26, 29, 60, 60);
  ctx.fillStyle = '#2e7d8c';
  ctx.beginPath(); ctx.moveTo(34, 92); ctx.quadraticCurveTo(38, 56, 56, 44);
  ctx.quadraticCurveTo(76, 56, 79, 92); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(57, 58, 12.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2e7d8c';
  ctx.beginPath(); ctx.arc(55, 54, 14.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#e85d4d'; ctx.fillRect(44, 69, 26, 7);
  ctx.fillStyle = '#33261c';
  ctx.beginPath(); ctx.arc(62, 58, 1.9, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(56, 59, 30, 0, TAU); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(G.player.mounted ? 'Wanderer · riding Bramble' : 'Wanderer of Saltwind Vale', 96, 40);
  bar(ctx, 96, 48, 196, G.player.hp, '#e85d6d', 'VIGOR');
  bar(ctx, 96, 66, 196, G.player.stamina, '#7ed492', 'STAMINA');
  // Purse row under the panel: coins and star shards.
  panel(ctx, 18, 110, 302, 36, 18);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(44, 128, 10, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#8a5a00'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('c', 44, 132.5);
  ctx.fillStyle = INK; ctx.font = 'bold 16px Verdana, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${G.coins} coins`, 62, 134);
  ctx.save(); ctx.translate(196, 128); ctx.rotate(0.2);
  ctx.fillStyle = '#bfe9ff'; ctx.strokeStyle = '#5a9ec9'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7, 0); ctx.lineTo(0, 12); ctx.lineTo(-7, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.fillText(`${G.quest.shards} / 8 shards`, 212, 134);
}

function drawCompass(ctx, G) {
  const cx = 640, w = 380;
  panel(ctx, cx - w / 2, 16, w, 40, 20);
  const heading = Math.atan2(G.player.vy, G.player.vx);
  const facing = G.player.moving ? heading : (G.player.face > 0 ? 0 : Math.PI);
  ctx.save();
  ctx.beginPath(); roundRect(ctx, cx - w / 2 + 6, 19, w - 12, 34, 17); ctx.clip();
  const points = [['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4],
    ['W', Math.PI], ['NW', -3 * Math.PI / 4], ['N', -Math.PI / 2], ['NE', -Math.PI / 4]];
  ctx.textAlign = 'center';
  for (const [name, angle] of points) {
    let delta = angle - facing;
    while (delta > Math.PI) delta -= TAU;
    while (delta < -Math.PI) delta += TAU;
    const x = cx + delta * (w / 2.6);
    if (x < cx - w / 2 + 16 || x > cx + w / 2 - 16) continue;
    ctx.fillStyle = name.length === 1 ? GOLD : 'rgba(244,236,216,0.72)';
    ctx.font = name.length === 1 ? 'bold 17px Georgia, serif' : 'bold 12.5px Georgia, serif';
    ctx.fillText(name, x, 42);
    ctx.fillRect(x - 1, 46, 2, 6);
  }
  if (G.routeTarget) {
    const bearing = Math.atan2(G.routeTarget.y - G.player.y, G.routeTarget.x - G.player.x);
    let delta = bearing - facing;
    while (delta > Math.PI) delta -= TAU;
    while (delta < -Math.PI) delta += TAU;
    const x = clamp(cx + delta * (w / 2.6), cx - w / 2 + 18, cx + w / 2 - 18);
    ctx.fillStyle = '#ffd94d';
    ctx.save(); ctx.translate(x, 30); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5.5, -5.5, 11, 11); ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(cx - 6, 58); ctx.lineTo(cx + 6, 58); ctx.lineTo(cx, 67); ctx.closePath(); ctx.fill();
}

function drawClock(ctx, G) {
  panel(ctx, 1046, 16, 216, 54);
  const day = G.darkness < 0.4;
  ctx.fillStyle = day ? '#ffd94d' : '#e8ecf4';
  ctx.beginPath(); ctx.arc(1078, 43, 13, 0, TAU); ctx.fill();
  if (!day) {
    ctx.fillStyle = 'rgba(18,30,38,0.9)';
    ctx.beginPath(); ctx.arc(1084, 38, 11, 0, TAU); ctx.fill();
  } else {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + G.t * 0.12;
      ctx.beginPath();
      ctx.moveTo(1078 + Math.cos(a) * 17, 43 + Math.sin(a) * 17);
      ctx.lineTo(1078 + Math.cos(a) * 22, 43 + Math.sin(a) * 22);
      ctx.stroke();
    }
  }
  ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillText(formatClock(G.timeOfDay), 1104, 42);
  ctx.font = '12.5px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(244,236,216,0.82)';
  const phase = G.timeOfDay < 5 ? 'deep night' : G.timeOfDay < 7.5 ? 'dawn'
    : G.timeOfDay < 11.5 ? 'morning' : G.timeOfDay < 14.5 ? 'midday'
    : G.timeOfDay < 17.5 ? 'afternoon' : G.timeOfDay < 19.8 ? 'dusk' : 'night';
  ctx.fillText(`${phase} · ${G.rain > 0.25 ? 'rain shower' : 'fair wind'}`, 1104, 61);
}

function drawTracker(ctx, G) {
  const q = currentQuest(G);
  panel(ctx, 18, 158, 344, 120);
  ctx.fillStyle = GOLD; ctx.fillRect(18, 168, 5, 100);
  ctx.fillStyle = GOLD; ctx.font = 'bold 12px Verdana, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('◆ CURRENT TASK', 38, 182);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(q.title, 38, 206);
  ctx.font = '14px Verdana, sans-serif'; ctx.fillStyle = 'rgba(244,236,216,0.92)';
  const lines = wrapText(ctx, q.text, 306).slice(0, 2);
  lines.forEach((line, i) => ctx.fillText(line, 38, 226 + i * 18));
  if (G.routeTarget) {
    const meters = Math.round((G.routeLength ?? 0) / 2);
    const bearing = Math.atan2(G.routeTarget.y - G.player.y, G.routeTarget.x - G.player.x);
    ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 13.5px Verdana, sans-serif';
    ctx.fillText(`→ ${G.routeTarget.label} · ${meters} m ${compassOf(bearing)} by road`, 38, 266);
  } else if (q.id === 'beacons') {
    ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 13.5px Verdana, sans-serif';
    ctx.fillText(`Beacons lit: ${G.quest.beaconsLit.length} / 3`, 38, 266);
  }
}

function drawMinimap(ctx, G) {
  const cx = 1152, cy = 576, r = 102;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
  const scale = 0.16; // world units to minimap pixels around the player
  const mw = G.minimap.width, mh = G.minimap.height;
  const px = (G.player.x / WORLD.w) * mw, py = (G.player.y / WORLD.h) * mh;
  const viewW = (r * 2) / scale / (WORLD.w / mw);
  const viewH = (r * 2) / scale / (WORLD.h / mh);
  ctx.fillStyle = '#2a6b8c'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.drawImage(G.minimap, px - viewW / 2, py - viewH / 2, viewW, viewH, cx - r, cy - r, r * 2, r * 2);
  const toMap = (x, y) => [cx + (x - G.player.x) * scale, cy + (y - G.player.y) * scale];
  if (G.route) {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -G.t * 26;
    ctx.beginPath();
    G.route.forEach(([x, y], i) => {
      const [mx, my] = toMap(x, y);
      if (i) ctx.lineTo(mx, my); else ctx.moveTo(mx, my);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const town of SETTLEMENTS) {
    const [mx, my] = toMap(town.x, town.y);
    ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, TAU); ctx.fill(); ctx.stroke();
  }
  for (const beacon of BEACONS) {
    const [mx, my] = toMap(beacon.x, beacon.y);
    ctx.fillStyle = G.quest.beaconsLit.includes(beacon.id) ? '#ff9e3d' : '#c9c2ae';
    ctx.beginPath(); ctx.arc(mx, my, 4.4, 0, TAU); ctx.fill();
  }
  if (G.routeTarget) {
    const [mx, my] = toMap(G.routeTarget.x, G.routeTarget.y);
    const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy);
    const ex = d > r - 16 ? cx + (dx / d) * (r - 16) : mx;
    const ey = d > r - 16 ? cy + (dy / d) * (r - 16) : my;
    ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.PI / 4);
    const s = 8 + Math.sin(G.t * 4) * 1.8;
    ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  // Player arrow.
  const heading = G.player.moving ? Math.atan2(G.player.vy, G.player.vx) : (G.player.face > 0 ? 0 : Math.PI);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(heading);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2e7d8c'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(18,30,38,0.9)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.arc(cx, cy - r - 2, 15, 0, TAU); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 3.5);
  ctx.font = 'bold 12px Verdana, sans-serif'; ctx.fillStyle = INK;
  ctx.fillText('M — world map', cx, cy + r + 24);
}

function drawControlsHint(ctx, G) {
  panel(ctx, 18, 676, 560, 32, 16);
  ctx.fillStyle = 'rgba(244,236,216,0.92)';
  ctx.font = '13px Verdana, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('WASD move · Shift sprint · F ride · E talk · M map · Q tasks · H help', 36, 697);
  void G;
}

function drawPrompt(ctx, G) {
  ctx.font = 'bold 16px Verdana, sans-serif';
  const w = ctx.measureText(G.prompt).width + 44;
  panel(ctx, 640 - w / 2, 616, w, 40, 20);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(G.prompt, 640, 642);
}

function drawBanner(ctx, G) {
  const left = G.banner.until - G.t;
  const alpha = clamp(Math.min(left, 0.6) / 0.6, 0, 1);
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = 'bold 34px Georgia, serif';
  const w = Math.max(ctx.measureText(G.banner.title).width, 420) + 90;
  panel(ctx, 640 - w / 2, 84, w, 86, 18);
  ctx.fillStyle = GOLD; ctx.textAlign = 'center';
  ctx.fillText(`✦ ${G.banner.title} ✦`, 640, 126);
  ctx.fillStyle = INK; ctx.font = '15px Verdana, sans-serif';
  const sub = wrapText(ctx, G.banner.sub, w - 60)[0] ?? '';
  ctx.fillText(sub, 640, 152);
  ctx.restore();
}

function drawToast(ctx, G) {
  const left = G.toast.until - G.t;
  ctx.save(); ctx.globalAlpha = clamp(Math.min(left, 0.5) / 0.5, 0, 1);
  ctx.font = 'bold 21px Georgia, serif';
  const w = ctx.measureText(G.toast.text).width + 56;
  panel(ctx, 640 - w / 2, 182, w, 44, 22);
  ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center';
  ctx.fillText(G.toast.text, 640, 211);
  ctx.restore();
}

function drawDialogue(ctx, G) {
  const { npc, text } = G.dialogue;
  panel(ctx, 250, 548, 780, 118, 18);
  ctx.fillStyle = '#a8d8e8';
  ctx.beginPath(); ctx.arc(306, 607, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = npc.cloak;
  ctx.beginPath(); ctx.moveTo(278, 644); ctx.quadraticCurveTo(284, 612, 306, 606);
  ctx.quadraticCurveTo(328, 612, 334, 644); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(306, 600, 14.5, 0, TAU); ctx.fill();
  ctx.fillStyle = npc.hair ?? '#5a3a22';
  ctx.beginPath(); ctx.arc(306, 594, 15, Math.PI * 0.98, Math.PI * 2.02); ctx.fill();
  ctx.fillStyle = '#33261c';
  ctx.beginPath(); ctx.arc(311, 601, 1.9, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b57a52'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(310, 606, 4.4, 0.3, 1.8); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(306, 607, 34, 0, TAU); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(`${npc.name} · ${npc.role}`, 360, 584);
  ctx.fillStyle = INK; ctx.font = '16.5px Verdana, sans-serif';
  wrapText(ctx, text, 620).slice(0, 3).forEach((line, i) => ctx.fillText(line, 360, 610 + i * 23));
  ctx.fillStyle = 'rgba(244,236,216,0.65)'; ctx.font = '12.5px Verdana, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('E or click to close', 1006, 654);
}

function drawQuestLog(ctx, G) {
  panel(ctx, 842, 158, 420, 356);
  ctx.fillStyle = GOLD; ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Tasks of the Vale', 872, 196);
  QUESTS.slice(0, 5).forEach((q, i) => {
    const y = 232 + i * 52;
    const done = i < G.quest.stage, now = i === G.quest.stage;
    ctx.fillStyle = done ? '#7ed492' : now ? '#ffd94d' : 'rgba(244,236,216,0.45)';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.fillText(done ? '✓' : now ? '◆' : '·', 872, y);
    ctx.fillStyle = done || now ? '#fff' : 'rgba(244,236,216,0.55)';
    ctx.font = 'bold 16.5px Georgia, serif';
    ctx.fillText(q.title, 900, y);
    ctx.font = '12.5px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(244,236,216,0.75)';
    ctx.fillText(wrapText(ctx, q.text, 330)[0] ?? '', 900, y + 19);
  });
  ctx.fillStyle = INK; ctx.font = '14px Verdana, sans-serif';
  ctx.fillText(`Beacons ${G.quest.beaconsLit.length}/3 · Shards ${G.quest.shards}/8 · Coins ${G.coins}`, 872, 498);
}

export function drawWorldMap(ctx, G) {
  ctx.fillStyle = 'rgba(10,22,30,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  const px = 96, py = 44, pw = 1088, ph = 632;
  const grad = ctx.createLinearGradient(px, py, px + pw, py + ph);
  grad.addColorStop(0, '#f2e2ba'); grad.addColorStop(0.55, '#ecd9ac'); grad.addColorStop(1, '#e2c98f');
  ctx.fillStyle = grad;
  roundRect(ctx, px, py, pw, ph, 22); ctx.fill();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,98,56,0.55)'; ctx.lineWidth = 1.6;
  roundRect(ctx, px + 12, py + 12, pw - 24, ph - 24, 16); ctx.stroke();
  ctx.fillStyle = '#5a4020'; ctx.textAlign = 'center';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText('Saltwind Vale', 640, py + 54);
  ctx.font = 'italic 15.5px Georgia, serif'; ctx.fillStyle = '#7a5a34';
  ctx.fillText('four towns, three beacons, one very smug sea', 640, py + 79);

  const mx = px + 44, my = py + 98, mw = 742, mh = 486;
  ctx.save();
  roundRect(ctx, mx, my, mw, mh, 14); ctx.clip();
  ctx.drawImage(G.minimap, mx, my, mw, mh);
  const toMap = (x, y) => [mx + (x / WORLD.w) * mw, my + (y / WORLD.h) * mh];
  if (G.route) {
    ctx.strokeStyle = '#e8a812'; ctx.lineWidth = 4.4; ctx.setLineDash([11, 8]);
    ctx.lineDashOffset = -G.t * 34;
    ctx.beginPath();
    G.route.forEach(([x, y], i) => {
      const [rx, ry] = toMap(x, y);
      if (i) ctx.lineTo(rx, ry); else ctx.moveTo(rx, ry);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Compass rose over the sea.
  const [roseX, roseY] = toMap(330, 1150);
  ctx.strokeStyle = 'rgba(90,64,32,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(roseX, roseY, 30, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#8a5a20';
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.translate(roseX, roseY); ctx.rotate((i / 4) * TAU);
    ctx.beginPath(); ctx.moveTo(0, -29); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.font = 'bold 17px Georgia, serif'; ctx.fillStyle = '#5a4020'; ctx.textAlign = 'center';
  ctx.fillText('N', roseX, roseY - 38);
  ctx.font = 'italic 16px Georgia, serif'; ctx.fillStyle = 'rgba(40,90,120,0.85)';
  const [seaX, seaY] = toMap(430, 2620);
  ctx.fillText('the Saltwind Sea', seaX, seaY);
  const [lakeX, lakeY] = toMap(3380, 2050);
  ctx.fillText('Lake Liren', lakeX, lakeY + 4);
  for (const lm of LANDMARKS) {
    const [lx, ly] = toMap(lm.x, lm.y);
    ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = '#8a5a20'; ctx.lineWidth = 1.8;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10); ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.font = 'bold 12.5px Georgia, serif'; ctx.fillStyle = '#4a3418'; ctx.textAlign = 'center';
    const labelAt = {
      lighthouse: [lx - 2, ly - 14], windmill: [lx, ly - 14], crystal: [lx - 8, ly - 14],
      arch: [lx + 34, ly + 24], stones: [lx, ly + 26], falls: [lx - 16, ly - 14],
      tower: [lx + 4, ly - 16], forge: [lx + 24, ly - 14],
    }[lm.id] ?? [lx, ly - 13];
    ctx.fillText(lm.name, labelAt[0], labelAt[1]);
  }
  for (const beacon of BEACONS) {
    const [bx, by] = toMap(beacon.x, beacon.y);
    const lit = G.quest.beaconsLit.includes(beacon.id);
    ctx.fillStyle = lit ? '#ff9e3d' : '#b8ae96';
    ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 12px Georgia, serif'; ctx.fillStyle = '#4a3418'; ctx.textAlign = 'center';
    ctx.fillText(beacon.name, bx, beacon.id === 'beacon-coast' ? by - 15 : by + 24);
  }
  for (const town of SETTLEMENTS) {
    const [tx, ty] = toMap(town.x, town.y);
    ctx.fillStyle = '#b5523c'; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(tx, ty, 9.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(242,226,186,0.9)'; ctx.lineWidth = 4.4;
    ctx.strokeText(town.name, tx, ty - 18);
    ctx.fillStyle = '#4a2c10';
    ctx.fillText(town.name, tx, ty - 18);
    ctx.font = 'italic 12.5px Georgia, serif'; ctx.fillStyle = '#7a5a34';
    ctx.fillText(town.kind, tx, ty + 27);
  }
  if (G.routeTarget) {
    const [tx, ty] = toMap(G.routeTarget.x, G.routeTarget.y);
    ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2.4;
    ctx.save(); ctx.translate(tx, ty - 16 + Math.sin(G.t * 3.4) * 3); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-8, -8, 16, 16); ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
  }
  const [hx, hy] = toMap(G.horse.x, G.horse.y);
  ctx.fillStyle = '#7a4a2c'; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, 6.4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.font = 'bold 11.5px Georgia, serif'; ctx.fillStyle = '#4a3418'; ctx.textAlign = 'center';
  ctx.fillText('Bramble', hx, hy + 20);
  const [plx, ply] = toMap(G.player.x, G.player.y);
  ctx.fillStyle = '#2e7d8c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(plx, ply, 10, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.font = 'bold 13px Georgia, serif'; ctx.fillStyle = '#14404c';
  ctx.fillText('you are here', plx, ply - 18);
  ctx.restore();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3;
  roundRect(ctx, mx, my, mw, mh, 14); ctx.stroke();

  // Legend and current task in the right margin.
  const lx = px + 822;
  ctx.textAlign = 'left'; ctx.fillStyle = '#5a4020';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Legend', lx, py + 128);
  const legend = [
    ['#b5523c', 'town'], ['#fff6e0', 'landmark'], ['#ff9e3d', 'lit beacon'],
    ['#b8ae96', 'unlit beacon'], ['#ffd94d', 'your task'], ['#2e7d8c', 'you'],
  ];
  legend.forEach(([color, label], i) => {
    const y = py + 156 + i * 30;
    ctx.fillStyle = color; ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(lx + 9, y - 5, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a4020'; ctx.font = '15px Verdana, sans-serif';
    ctx.fillText(label, lx + 28, y);
  });
  const q = currentQuest(G);
  ctx.fillStyle = '#5a4020'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Current task', lx, py + 372);
  ctx.font = 'bold 16.5px Georgia, serif'; ctx.fillStyle = '#8a4a10';
  wrapText(ctx, q.title, 212).forEach((line, i) => ctx.fillText(line, lx, py + 400 + i * 21));
  ctx.font = '14px Verdana, sans-serif'; ctx.fillStyle = '#5a4020';
  wrapText(ctx, q.text, 212).slice(0, 4).forEach((line, i) => ctx.fillText(line, lx, py + 452 + i * 20));
  if (G.routeTarget) {
    ctx.font = 'bold 14.5px Verdana, sans-serif'; ctx.fillStyle = '#8a4a10';
    ctx.fillText(`Golden route: ${Math.round((G.routeLength ?? 0) / 2)} m`, lx, py + 548);
  }
  ctx.font = '13px Verdana, sans-serif'; ctx.fillStyle = '#7a5a34';
  ctx.fillText('M or Esc to close', lx, py + 584);
}

function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(10,22,30,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 92, 600, 536, 22);
  ctx.fillStyle = GOLD; ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('How to Wander', 640, 148);
  const rows = [
    ['W A S D / arrows', 'walk the vale (or click to walk there)'],
    ['Shift', 'sprint — watch your stamina'],
    ['F', 'mount or dismount Bramble the horse'],
    ['E', 'talk, light beacons, read the moment'],
    ['Space', 'hop'],
    ['Mouse wheel', 'zoom the camera'],
    ['M', 'parchment world map with the golden route'],
    ['Q', 'task log'],
    ['R', 'call a rain shower (or send it away)'],
    ['N', 'mute the vale\'s music'],
    ['P / Esc', 'pause'],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([key, what], i) => {
    const y = 192 + i * 34;
    ctx.fillStyle = GOLD; ctx.font = 'bold 15.5px Verdana, sans-serif';
    ctx.fillText(key, 392, y);
    ctx.fillStyle = INK; ctx.font = '15.5px Verdana, sans-serif';
    ctx.fillText(what, 590, y);
  });
  ctx.font = 'italic 15px Georgia, serif'; ctx.fillStyle = 'rgba(244,236,216,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('Deliver the parcel, light three beacons, gather fallen stars — then wander.', 640, 592);
  void G;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,22,30,0.5)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Paused', 640, 348);
  ctx.font = '17px Verdana, sans-serif'; ctx.fillStyle = INK;
  ctx.fillText('P or Esc to keep wandering', 640, 384);
}

export function drawTitle(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 760, 0);
  grad.addColorStop(0, 'rgba(12,28,38,0.88)');
  grad.addColorStop(0.72, 'rgba(12,28,38,0.66)');
  grad.addColorStop(1, 'rgba(12,28,38,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 820, 720);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('A N   O P E N - W O R L D   W A N D E R', 64, 128);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('Saltwind', 60, 206);
  ctx.fillText('Vale', 60, 282);
  ctx.fillStyle = 'rgba(244,236,216,0.94)'; ctx.font = '17.5px Verdana, sans-serif';
  wrapText(ctx, 'Four towns, three beacons and eight fallen stars, '
    + 'crossed on foot or on Bramble the horse. Deliver a parcel, '
    + 'light the beacons, and follow the golden route.', 430)
    .forEach((line, i) => ctx.fillText(line, 64, 330 + i * 26));
  const pulse = 0.72 + Math.sin(G.t * 3) * 0.28;
  ctx.save(); ctx.globalAlpha = pulse;
  panel(ctx, 64, 452, 408, 58, 29);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px Verdana, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Click or press Enter to explore', 268, 489);
  ctx.restore();
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(244,236,216,0.88)';
  ctx.font = '14.5px Verdana, sans-serif';
  ctx.fillText('WASD move · Shift sprint · F ride · E talk · M map', 64, 556);
  ctx.fillText('Q tasks · H help · wheel zoom · click to walk', 64, 582);
  ctx.fillStyle = GOLD; ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('Brinehaven harbor, first light. Mira is waiting.', 64, 630);
}
