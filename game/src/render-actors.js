// Living things: the wanderer, Bramble the horse, vale folk, wildlife, and
// the drifting weather of particles and clouds above them all.
import { TAU } from './random.js';
import { shadow, roundRect } from './render-world.js';

// One little person, drawn facing left or right with a bobbing walk cycle,
// swinging arms, a cloak that trails, and a hat that says who they are.
export function drawPerson(ctx, x, y, o) {
  const s = o.scale ?? 1;
  const bob = o.moving ? Math.abs(Math.sin(o.phase)) * 4.4 * s : Math.sin(o.phase * 0.4) * 1.1 * s;
  const swing = o.moving ? Math.sin(o.phase) * 11 * s : 0;
  shadow(ctx, x, y + 4, 17 * s, 6 * s);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(o.face * s, s);
  // Legs and boots.
  ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = 6.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3, -20); ctx.lineTo(-3 + swing, -1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -20); ctx.lineTo(4 - swing, -1); ctx.stroke();
  ctx.fillStyle = '#33261c';
  ctx.beginPath(); ctx.ellipse(-1 + swing, -1, 6, 3.4, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6 - swing, -1, 6, 3.4, 0, 0, TAU); ctx.fill();
  // Cloak: a trailing bell of cloth, darker at the hem.
  const trail = o.moving ? 7 : 2.5;
  ctx.fillStyle = o.cloak;
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.quadraticCurveTo(-17 - trail, -30, -15 - trail, -8);
  ctx.quadraticCurveTo(0, -3, 14, -9);
  ctx.quadraticCurveTo(15, -34, 6, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(-15 - trail, -8); ctx.quadraticCurveTo(0, -3, 14, -9);
  ctx.lineTo(13, -17); ctx.quadraticCurveTo(0, -11, -14 - trail * 0.8, -15);
  ctx.closePath(); ctx.fill();
  // Belt, satchel, and Mira's parcel when carrying it.
  ctx.fillStyle = '#5a4028'; ctx.fillRect(-11, -31, 24, 5.4);
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(0, -30.4, 5.4, 4.4);
  ctx.fillStyle = '#a87c50'; roundRect(ctx, -19 - trail * 0.5, -34, 13, 15, 3); ctx.fill();
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2; ctx.stroke();
  if (o.parcel) {
    ctx.fillStyle = '#c9a86a'; roundRect(ctx, 9, -46, 19, 16, 2.4); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18.5, -46); ctx.lineTo(18.5, -30);
    ctx.moveTo(9, -38); ctx.lineTo(28, -38); ctx.stroke();
    ctx.fillStyle = '#e85d4d';
    ctx.beginPath(); ctx.arc(18.5, -38, 3.2, 0, TAU); ctx.fill();
  }
  // Arms: one swinging free, the other steadying the parcel.
  ctx.strokeStyle = o.cloak; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(3, -48); ctx.quadraticCurveTo(11, -38, 9 - swing * 0.7, -27); ctx.stroke();
  ctx.strokeStyle = '#f0c297'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(9 - swing * 0.7, -27); ctx.lineTo(10 - swing * 0.7, -23); ctx.stroke();
  // Head, hair, face.
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(2, -60, 10.6, 0, TAU); ctx.fill();
  ctx.fillStyle = o.hair ?? '#5a3a22';
  ctx.beginPath(); ctx.arc(0.4, -63.5, 10.8, Math.PI * 0.92, Math.PI * 2.02); ctx.fill();
  if (!o.back) {
    ctx.fillStyle = '#33261c';
    ctx.beginPath(); ctx.arc(7.6, -60, 1.7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b57a52'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.arc(7.4, -55.4, 3.4, 0.25, 1.7); ctx.stroke();
    ctx.fillStyle = 'rgba(240,140,110,0.55)';
    ctx.beginPath(); ctx.arc(4.4, -55.6, 3.1, 0, TAU); ctx.fill();
  }
  if (o.hat === 'hood') {
    ctx.fillStyle = o.cloak;
    ctx.beginPath();
    ctx.moveTo(-11, -52);
    ctx.quadraticCurveTo(-13, -76, 2, -78);
    ctx.quadraticCurveTo(15, -76, 13, -58);
    ctx.quadraticCurveTo(6, -70, -3, -69);
    ctx.quadraticCurveTo(-10, -66, -11, -52);
    ctx.closePath(); ctx.fill();
  } else if (o.hat === 'cap') {
    ctx.fillStyle = o.cloak;
    ctx.beginPath(); ctx.arc(1, -66, 11, Math.PI, TAU); ctx.fill();
    ctx.fillRect(6, -67.5, 13, 4);
  } else if (o.hat === 'bun') {
    ctx.fillStyle = o.hair ?? '#5a3a22';
    ctx.beginPath(); ctx.arc(-6, -71, 5.6, 0, TAU); ctx.fill();
  }
  if (o.scarf) {
    const flutter = Math.sin(o.phase * 1.7) * (o.moving ? 5 : 2);
    ctx.fillStyle = '#e85d4d';
    ctx.beginPath();
    ctx.moveTo(-4, -52);
    ctx.quadraticCurveTo(-22 - trail, -48 + flutter, -30 - trail * 1.6, -38 + flutter * 1.6);
    ctx.quadraticCurveTo(-18, -40, -6, -44);
    ctx.closePath(); ctx.fill();
    roundRect(ctx, -6, -54, 17, 7.6, 3.6); ctx.fill();
  }
  ctx.restore();
}

export function drawPlayer(ctx, G) {
  const p = G.player;
  const hop = p.hopT > 0 ? Math.sin((0.42 - p.hopT) / 0.42 * Math.PI) * 26 : 0;
  if (p.mounted) return; // drawn seated on Bramble
  drawPerson(ctx, p.x, p.y - hop, {
    cloak: '#2e7d8c', hat: 'hood', scarf: true, face: p.face,
    moving: p.moving, phase: p.walkPhase, back: p.vy < -0.4 && Math.abs(p.vx) < 0.4,
    parcel: G.quest.stage === 1, hair: '#4a2e1a',
  });
  if (hop > 2) shadow(ctx, p.x, p.y + 4, 14, 5, 0.16);
}

// Bramble: chestnut coat, flaxen mane, a gallop with real suspension.
export function drawHorse(ctx, G, withRider) {
  const h = G.horse;
  const gallop = h.speedNorm;
  const bob = Math.sin(h.phase * 2) * (2 + gallop * 5);
  const s = 1.12;
  shadow(ctx, h.x, h.y + 8, 52 * s, 13 * s);
  ctx.save(); ctx.translate(h.x, h.y - bob); ctx.scale(h.face * s, s);
  ctx.lineCap = 'round';
  // Tail streaming behind.
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-44, -52);
  ctx.quadraticCurveTo(-66, -40 + Math.sin(h.phase * 2) * 6, -62 - gallop * 16, -12);
  ctx.stroke();
  // Legs: diagonal pairs at trot, gathered pairs at gallop.
  ctx.strokeStyle = '#7a4a2c'; ctx.lineWidth = 7.4;
  const legs = [[-32, 0], [-24, Math.PI], [30, Math.PI * 0.9], [38, Math.PI * 1.9]];
  for (const [lx, off] of legs) {
    const swing = Math.sin(h.phase + off) * (8 + gallop * 17);
    const lift = Math.max(0, Math.cos(h.phase + off)) * (3 + gallop * 11);
    ctx.beginPath();
    ctx.moveTo(lx, -34);
    ctx.quadraticCurveTo(lx + swing * 0.4, -18, lx + swing, -lift);
    ctx.stroke();
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath(); ctx.ellipse(lx + swing + 2, -lift, 5.4, 3.4, 0, 0, TAU); ctx.fill();
  }
  // Body, chest and hindquarters.
  const bodyGrad = ctx.createLinearGradient(0, -72, 0, -28);
  bodyGrad.addColorStop(0, '#a06840'); bodyGrad.addColorStop(1, '#7a4a2c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath(); ctx.ellipse(0, -50, 50, 23, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-36, -52, 24, 21, 0.3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(36, -54, 22, 20, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,200,0.35)';
  ctx.beginPath(); ctx.ellipse(-6, -66, 34, 9, -0.06, 0, TAU); ctx.fill();
  // Neck and head, ears pricked, blaze down the face.
  ctx.fillStyle = '#96603a';
  ctx.beginPath();
  ctx.moveTo(34, -66);
  ctx.quadraticCurveTo(56, -92, 70, -96);
  ctx.lineTo(84, -76);
  ctx.quadraticCurveTo(66, -62, 48, -44);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(76, -84, 19, 11.4, 0.62, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff2e0';
  ctx.beginPath(); ctx.ellipse(84, -78, 9, 5.6, 0.62, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7a4a2c';
  ctx.beginPath(); ctx.moveTo(58, -98); ctx.lineTo(62, -114); ctx.lineTo(69, -100); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(68, -100); ctx.lineTo(76, -113); ctx.lineTo(79, -98); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a1c12';
  ctx.beginPath(); ctx.arc(72, -90, 2.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(90, -74, 2.4, 0, TAU); ctx.fill();
  // Mane and forelock.
  ctx.fillStyle = '#e8c88a';
  ctx.beginPath();
  ctx.moveTo(64, -104);
  ctx.quadraticCurveTo(40, -96, 30, -66);
  ctx.quadraticCurveTo(44, -72, 48, -60);
  ctx.quadraticCurveTo(52, -84, 70, -92);
  ctx.closePath(); ctx.fill();
  // Saddle blanket, saddle, bridle, saddlebags.
  ctx.fillStyle = '#b5523c';
  roundRect(ctx, -24, -66, 46, 30, 6); ctx.fill();
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(-24, -42, 46, 5);
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.ellipse(0, -70, 21, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a6238'; roundRect(ctx, -38, -58, 17, 19, 4); ctx.fill();
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(62, -94); ctx.quadraticCurveTo(80, -88, 88, -76); ctx.stroke();
  if (withRider) {
    const p = G.player;
    ctx.save(); ctx.translate(-2, -64); ctx.scale(1 / s, 1 / s);
    // Rider legs hug the barrel; the rest is the usual little person.
    ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -16); ctx.quadraticCurveTo(14, -2, 10, 16); ctx.stroke();
    drawPerson(ctx, 0, -6, {
      cloak: '#2e7d8c', hat: 'hood', scarf: true, face: 1,
      moving: gallop > 0.08, phase: h.phase * 1.4, parcel: G.quest.stage === 1, hair: '#4a2e1a',
    });
    ctx.restore();
  }
  ctx.restore();
}

export function drawNpc(ctx, G, npc) {
  drawPerson(ctx, npc.x, npc.y, {
    cloak: npc.cloak, hat: npc.hat, face: npc.face,
    moving: npc.moving, phase: npc.phase, hair: npc.hair,
  });
  // Name tag: who they are, readable before you ever press E.
  ctx.font = 'bold 13px Georgia, serif';
  const label = `${npc.name} · ${npc.role}`;
  const w = ctx.measureText(label).width + 16;
  const bob = Math.sin(G.t * 2 + npc.x) * 1.6;
  ctx.fillStyle = 'rgba(20,32,38,0.72)';
  roundRect(ctx, npc.x - w / 2, npc.y - 104 + bob, w, 20, 10); ctx.fill();
  ctx.fillStyle = '#f4ecd8'; ctx.textAlign = 'center';
  ctx.fillText(label, npc.x, npc.y - 90 + bob);
  if (G.questTargetNpc === npc.id) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('!', npc.x, npc.y - 112 + bob);
  }
}

// ---- wildlife: deer, rabbits, sheep, gulls and a travelling bird flock ----
export function drawWildlife(ctx, G, view) {
  for (const a of G.wildlife) {
    if (a.x < view.x0 - 90 || a.x > view.x1 + 90 || a.y < view.y0 - 90 || a.y > view.y1 + 90) continue;
    if (a.kind === 'deer') drawDeer(ctx, G, a);
    else if (a.kind === 'rabbit') drawRabbit(ctx, G, a);
    else if (a.kind === 'sheep') drawSheep(ctx, G, a);
  }
  for (const bird of G.birds) drawBird(ctx, G, bird);
}

function drawDeer(ctx, G, a) {
  const graze = a.state === 'graze' ? Math.sin(G.t * 0.9 + a.seed * 9) * 0.5 + 0.5 : 0;
  shadow(ctx, a.x, a.y + 5, 30, 9);
  ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.face, 1); ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a5f3d'; ctx.lineWidth = 5;
  const step = a.moving ? Math.sin(a.phase) * 8 : 0;
  for (const [lx, off] of [[-18, 0], [-12, 3.1], [16, 3.1], [22, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, -26); ctx.lineTo(lx + Math.sin(a.phase + off) * (a.moving ? 7 : 0), 0); ctx.stroke();
  }
  void step;
  ctx.fillStyle = '#b07a4a';
  ctx.beginPath(); ctx.ellipse(0, -36, 31, 16, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,224,0.8)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(-18 + i * 9, -42 + (i % 2) * 8, 2.8, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath(); ctx.ellipse(-30, -42, 7, 9, 0.4, 0, TAU); ctx.fill();
  const headY = -58 + graze * 30, headX = 34 + graze * 8;
  ctx.strokeStyle = '#a06a3e'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(24, -44); ctx.quadraticCurveTo(32, -56 + graze * 16, headX, headY); ctx.stroke();
  ctx.fillStyle = '#b07a4a';
  ctx.beginPath(); ctx.ellipse(headX + 6, headY - 2, 12, 7.6, 0.5 + graze * 0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(headX, headY - 8);
    ctx.quadraticCurveTo(headX - 4 + dir * 5, headY - 26, headX - 10 + dir * 9, headY - 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX - 3 + dir * 4, headY - 20);
    ctx.lineTo(headX - 12 + dir * 7, headY - 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a1c12';
  ctx.beginPath(); ctx.arc(headX + 8, headY - 5, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawRabbit(ctx, G, a) {
  const hop = a.moving ? Math.abs(Math.sin(a.phase)) * 9 : 0;
  shadow(ctx, a.x, a.y + 3, 13, 4.4);
  ctx.save(); ctx.translate(a.x, a.y - hop); ctx.scale(a.face, 1);
  ctx.fillStyle = a.coat;
  ctx.beginPath(); ctx.ellipse(0, -10, 15, 10, -0.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(13, -17, 8.4, 0, TAU); ctx.fill();
  for (const dx of [9, 15]) {
    ctx.beginPath(); ctx.ellipse(dx, -32, 3.6, 11, dx === 9 ? -0.18 : 0.22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb6c4';
    ctx.beginPath(); ctx.ellipse(dx, -32, 1.7, 7.4, dx === 9 ? -0.18 : 0.22, 0, TAU); ctx.fill();
    ctx.fillStyle = a.coat;
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-15, -13, 5.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a1c12';
  ctx.beginPath(); ctx.arc(16, -18, 1.9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff9eb0';
  ctx.beginPath(); ctx.arc(21, -15.4, 1.8, 0, TAU); ctx.fill();
  void G;
  ctx.restore();
}

function drawSheep(ctx, G, a) {
  const graze = Math.sin(G.t * 0.7 + a.seed * 12) > 0.1;
  shadow(ctx, a.x, a.y + 4, 26, 8);
  ctx.save(); ctx.translate(a.x, a.y); ctx.scale(a.face, 1); ctx.lineCap = 'round';
  ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 4.6;
  for (const lx of [-15, -8, 12, 19]) {
    ctx.beginPath(); ctx.moveTo(lx, -16); ctx.lineTo(lx, 0); ctx.stroke();
  }
  ctx.fillStyle = '#f6f0e2';
  for (const [dx, dy, r] of [[0, -30, 21], [-17, -26, 15], [17, -26, 15], [0, -42, 16]]) {
    ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(190,175,150,0.5)';
  ctx.beginPath(); ctx.arc(-6, -22, 13, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a3a30';
  const hy = graze ? -18 : -34;
  ctx.beginPath(); ctx.ellipse(28, hy, 9.6, 7.4, 0.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(22, hy - 6, 6.4, 3.6, -0.7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(31, hy - 2, 1.9, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawBird(ctx, G, bird) {
  const flap = Math.sin(G.t * 9 + bird.phase) * 9;
  ctx.save(); ctx.translate(bird.x, bird.y); ctx.scale(bird.face, 1);
  ctx.fillStyle = 'rgba(24,42,34,0.16)';
  ctx.beginPath(); ctx.ellipse(10, bird.shadowDrop, 13, 4, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = bird.gull ? '#eef4f6' : '#3a4a56';
  ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-15, -flap * 0.4);
  ctx.quadraticCurveTo(-6, -5 - flap, 0, 0);
  ctx.quadraticCurveTo(6, -5 - flap, 15, -flap * 0.4);
  ctx.stroke();
  ctx.fillStyle = bird.gull ? '#ffffff' : '#4a5a68';
  ctx.beginPath(); ctx.ellipse(1, 0, 8.6, 4.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.moveTo(9, -1); ctx.lineTo(15, 0.6); ctx.lineTo(9, 2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---- air: clouds, pollen, fireflies, dust, rain, floating words ----
export function drawClouds(ctx, G, view) {
  for (const cloud of G.clouds) {
    if (cloud.x < view.x0 - 420 || cloud.x > view.x1 + 420 || cloud.y < view.y0 - 300 || cloud.y > view.y1 + 300) continue;
    ctx.fillStyle = 'rgba(30,60,50,0.09)';
    for (const [dx, dy, r] of cloud.puffs) {
      ctx.beginPath(); ctx.ellipse(cloud.x + dx + 46, cloud.y + dy + 58, r * cloud.s, r * 0.42 * cloud.s, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = `rgba(255,255,255,${0.34 - G.darkness * 0.16})`;
    for (const [dx, dy, r] of cloud.puffs) {
      ctx.beginPath(); ctx.ellipse(cloud.x + dx, cloud.y + dy, r * cloud.s, r * 0.46 * cloud.s, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = `rgba(255,255,255,${0.28 - G.darkness * 0.13})`;
    for (const [dx, dy, r] of cloud.puffs) {
      ctx.beginPath(); ctx.ellipse(cloud.x + dx - 8, cloud.y + dy - r * 0.3, r * 0.62 * cloud.s, r * 0.36 * cloud.s, 0, 0, TAU); ctx.fill();
    }
  }
}

export function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = clamp01(p.life / p.maxLife);
    if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(222,196,147,${a * 0.5})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.6 - a * 0.6), 0, TAU); ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255,217,110,${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    } else if (p.kind === 'pollen') {
      ctx.fillStyle = `rgba(255,246,200,${a * 0.75})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    } else if (p.kind === 'firefly') {
      const glow = 0.4 + Math.sin(G.t * 4 + p.seed * 20) * 0.6;
      ctx.fillStyle = `rgba(255,240,150,${a * glow * 0.32})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,248,190,${a * glow})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, TAU); ctx.fill();
    } else if (p.kind === 'splash') {
      ctx.strokeStyle = `rgba(210,238,255,${a * 0.8})`; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (1.6 - a), p.r * 0.4 * (1.6 - a), 0, 0, TAU); ctx.stroke();
    }
  }
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function drawRain(ctx, G, view) {
  if (G.rain <= 0.02) return;
  ctx.strokeStyle = `rgba(200,228,250,${0.42 * G.rain})`;
  ctx.lineWidth = 1.7; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 150 * G.rain; i++) {
    const seed = i * 137.5;
    const x = view.x0 + ((seed * 7.3 + G.t * 240) % (view.x1 - view.x0));
    const y = view.y0 + ((seed * 13.7 + G.t * 980) % (view.y1 - view.y0));
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 19);
  }
  ctx.stroke();
}

export function drawFloaters(ctx, G) {
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    const a = clamp01(f.life / 1.6);
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillStyle = `rgba(20,32,38,${a * 0.75})`;
    const w = ctx.measureText(f.text).width + 22;
    roundRect(ctx, f.x - w / 2, f.y - 17, w, 28, 14); ctx.fill();
    ctx.fillStyle = f.color;
    ctx.globalAlpha = a;
    ctx.fillText(f.text, f.x, f.y + 3);
    ctx.globalAlpha = 1;
  }
}
