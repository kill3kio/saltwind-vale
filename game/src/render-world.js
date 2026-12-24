// Painting the vale: ground, animated water, lanes, fields, and every built
// or grown thing that stands on it. Objects return as y-sorted drawables so
// the player can walk behind a pine and in front of a cottage correctly.
import { clamp, hash2, TAU } from './random.js';
import { TILE, COLS, biomeColor, isWaterBiome, ROADS } from './terrain.js';
import { SETTLEMENTS, LANDMARKS, BEACONS, FIELDS, BRIDGES, SIGNS, RIVERS } from './world-data.js';

const inView = (v, x, y, pad = 90) => x > v.x0 - pad && x < v.x1 + pad && y > v.y0 - pad && y < v.y1 + pad;

export function shadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(24,42,34,${alpha})`;
  ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y, rx, ry, 0, 0, TAU); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

// ---- ground: tiles, water sparkle, shore foam, fields, lanes, route ----
export function drawGround(ctx, G, view) {
  const { tiles } = G.world;
  const tx0 = clamp(Math.floor(view.x0 / TILE), 0, COLS - 1);
  const tx1 = clamp(Math.floor(view.x1 / TILE), 0, COLS - 1);
  const ty0 = clamp(Math.floor(view.y0 / TILE), 0, 84);
  const ty1 = clamp(Math.floor(view.y1 / TILE), 0, 84);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const t = tiles[ty * COLS + tx];
      ctx.fillStyle = biomeColor(t.biome, t.shade);
      ctx.fillRect(tx * TILE - 1, ty * TILE - 1, TILE + 2, TILE + 2);
      if (t.biome === 'rock' || t.biome === 'snow') {
        // Faceted high ground: a lighter shoulder toward the sun.
        ctx.fillStyle = t.biome === 'snow' ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(tx * TILE, (ty + 1) * TILE);
        ctx.lineTo(tx * TILE + TILE * (0.3 + t.shade * 0.4), ty * TILE);
        ctx.lineTo((tx + 1) * TILE, (ty + 1) * TILE);
        ctx.closePath(); ctx.fill();
      }
      if (isWaterBiome(t.biome)) drawWaterTile(ctx, G, t);
      else if (hash2(tx * 3, ty * 7) > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath();
        ctx.ellipse(t.x + (hash2(tx, ty) - 0.5) * 22, t.y + (hash2(ty, tx) - 0.5) * 22, 9, 4, 0.4, 0, TAU);
        ctx.fill();
      }
    }
  }
  drawFields(ctx, G, view);
  drawLanes(ctx, G, view);
  drawBridges(ctx, view);
  drawGroundScatter(ctx, G, view);
}

function drawWaterTile(ctx, G, t) {
  const phase = hash2(t.tx, t.ty) * TAU;
  const wave = Math.sin(G.t * 1.6 + phase + t.x * 0.012);
  ctx.strokeStyle = `rgba(220,245,255,${0.16 + wave * 0.10})`;
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath();
  const wy = t.y + Math.sin(G.t * 1.1 + phase) * 5;
  ctx.moveTo(t.x - 13, wy);
  ctx.quadraticCurveTo(t.x, wy - 4 - wave * 2, t.x + 13, wy);
  ctx.stroke();
  if (t.shore) {
    ctx.strokeStyle = `rgba(255,252,240,${0.5 + Math.sin(G.t * 2 + phase) * 0.22})`;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 17, phase, phase + 2.4);
    ctx.stroke();
  }
  if (hash2(t.tx * 9, t.ty * 5) > 0.93) { // sun glint
    ctx.fillStyle = `rgba(255,255,230,${0.35 + wave * 0.3})`;
    ctx.beginPath(); ctx.ellipse(t.x + 6, t.y - 6, 5, 2, -0.5, 0, TAU); ctx.fill();
  }
}

function drawFields(ctx, G, view) {
  for (const f of FIELDS) {
    if (!inView(view, f.x + f.w / 2, f.y + f.h / 2, 320)) continue;
    ctx.fillStyle = f.crop === 'wheat' ? '#e3c46a' : '#7fae56';
    roundRect(ctx, f.x, f.y, f.w, f.h, 16); ctx.fill();
    ctx.strokeStyle = f.crop === 'wheat' ? 'rgba(160,120,40,0.55)' : 'rgba(70,110,50,0.55)';
    ctx.lineWidth = 3;
    for (let x = f.x + 12; x < f.x + f.w - 6; x += 17) {
      ctx.beginPath();
      ctx.moveTo(x, f.y + 10);
      ctx.quadraticCurveTo(x + Math.sin(G.t * 1.3 + x) * 3, f.y + f.h / 2, x, f.y + f.h - 10);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(110,80,45,0.8)'; ctx.lineWidth = 4;
    roundRect(ctx, f.x, f.y, f.w, f.h, 16); ctx.stroke();
  }
}

function strokeSmooth(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i + 1 < points.length; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    ctx.quadraticCurveTo(points[i][0], points[i][1], mx, my);
  }
  ctx.lineTo(points[points.length - 1][0], points[points.length - 1][1]);
  ctx.stroke();
}

function drawLanes(ctx, G, view) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    if (!road.some(([x, y]) => inView(view, x, y, 420))) continue;
    ctx.strokeStyle = 'rgba(146,112,66,0.85)'; ctx.lineWidth = 46; strokeSmooth(ctx, road);
    ctx.strokeStyle = '#dec493'; ctx.lineWidth = 38; strokeSmooth(ctx, road);
    ctx.strokeStyle = 'rgba(255,244,205,0.5)'; ctx.lineWidth = 22; strokeSmooth(ctx, road);
  }
  ctx.fillStyle = 'rgba(150,118,74,0.5)';
  for (const c of G.world.cobbles) {
    if (!inView(view, c.x, c.y, 10)) continue;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill();
  }
  // The golden route: marching dots along real lanes to the current task.
  if (G.route && G.route.length > 1 && G.started && !G.mapOpen) {
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(120,80,0,0.65)'; ctx.lineWidth = 1.6;
    let carry = (G.t * 90) % 54;
    for (let i = 0; i + 1 < G.route.length; i++) {
      const [ax, ay] = G.route[i], [bx, by] = G.route[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = carry; d < len; d += 54) {
        const x = ax + ((bx - ax) * d) / len, y = ay + ((by - ay) * d) / len;
        if (!inView(view, x, y, 20)) continue;
        const pulse = 6.5 + Math.sin(G.t * 4 + d * 0.05) * 1.6;
        ctx.beginPath(); ctx.arc(x, y, pulse, 0, TAU); ctx.fill(); ctx.stroke();
      }
      carry = (carry + len) % 54;
    }
    const [tx, ty] = G.route[G.route.length - 1];
    drawObjectivePin(ctx, G, tx, ty);
  }
  if (G.waypoint) {
    const { x, y } = G.waypoint;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(G.t * 5) * 3, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
  }
}

export function drawObjectivePin(ctx, G, x, y) {
  const bob = Math.sin(G.t * 3.2) * 6;
  ctx.fillStyle = 'rgba(255,217,77,0.28)';
  ctx.beginPath(); ctx.arc(x, y, 34 + Math.sin(G.t * 3.2) * 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 6 + bob);
  ctx.quadraticCurveTo(x - 17, y - 34 + bob, x, y - 52 + bob);
  ctx.quadraticCurveTo(x + 17, y - 34 + bob, x, y - 6 + bob);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a5a00';
  ctx.beginPath(); ctx.arc(x, y - 36 + bob, 6.5, 0, TAU); ctx.fill();
}

function drawBridges(ctx, view) {
  for (const b of BRIDGES) {
    if (!inView(view, b.x, b.y, 160)) continue;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = 'rgba(30,50,60,0.3)';
    roundRect(ctx, -78, -20, 156, 48, 8); ctx.fill();
    ctx.fillStyle = '#a87c50'; roundRect(ctx, -82, -27, 164, 54, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.65)'; ctx.lineWidth = 2.5;
    for (let x = -72; x <= 72; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, -27); ctx.lineTo(x, 27); ctx.stroke();
    }
    ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-82, -27); ctx.lineTo(82, -27); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-82, 27); ctx.lineTo(82, 27); ctx.stroke();
    ctx.restore();
  }
}

function drawGroundScatter(ctx, G, view) {
  ctx.lineCap = 'round';
  for (const g of G.world.grass) {
    if (!inView(view, g.x, g.y, 8)) continue;
    const sway = Math.sin(G.t * 1.8 + g.lean) * 2.2;
    ctx.strokeStyle = 'rgba(58,116,52,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x + sway, g.y - 7 * g.s, g.x + sway * 1.6, g.y - 12 * g.s);
    ctx.moveTo(g.x + 4, g.y); ctx.quadraticCurveTo(g.x + 4 - sway, g.y - 6 * g.s, g.x + 6 - sway, g.y - 10 * g.s);
    ctx.stroke();
  }
  for (const f of G.world.flowers) {
    if (!inView(view, f.x, f.y, 8)) continue;
    ctx.fillStyle = f.c;
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * TAU + f.x;
      ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 3.4 * f.s, f.y + Math.sin(a) * 3.4 * f.s, 2.9 * f.s, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath(); ctx.arc(f.x, f.y, 2.2 * f.s, 0, TAU); ctx.fill();
  }
  for (const r of G.world.reeds) {
    if (!inView(view, r.x, r.y, 12)) continue;
    const sway = Math.sin(G.t * 1.5 + r.sway) * 3;
    ctx.strokeStyle = 'rgba(74,130,74,0.9)'; ctx.lineWidth = 2.6;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(r.x + i * 5, r.y);
      ctx.quadraticCurveTo(r.x + i * 5 + sway, r.y - 16 * r.s, r.x + i * 7 + sway * 1.7, r.y - 30 * r.s);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6238';
    ctx.beginPath(); ctx.ellipse(r.x + sway * 1.7, r.y - 30 * r.s, 3, 7, 0.2, 0, TAU); ctx.fill();
  }
}

// ---- standing things, returned for y-sorting with the actors ----
export function worldDrawables(ctx, G, view) {
  const items = [];
  const add = (x, y, fn) => { if (inView(view, x, y, 190)) items.push({ y, fn }); };
  for (const rock of G.world.rocks) add(rock.x, rock.y, () => drawRock(ctx, rock));
  for (const tree of G.world.trees) add(tree.x, tree.y, () => drawTree(ctx, G, tree));
  for (const house of G.world.houses) add(house.x, house.y, () => drawHouse(ctx, G, house));
  for (const lm of LANDMARKS) add(lm.x, lm.y, () => drawLandmark(ctx, G, lm));
  for (const beacon of BEACONS) add(beacon.x, beacon.y, () => drawBeacon(ctx, G, beacon));
  for (const lamp of G.lamps) add(lamp.x, lamp.y, () => drawLamp(ctx, G, lamp));
  for (const sign of SIGNS) add(sign.x, sign.y, () => drawSignpost(ctx, sign));
  for (const shard of G.shards) {
    if (!shard.taken) add(shard.x, shard.y, () => drawShard(ctx, G, shard));
  }
  add(820, 2300, () => drawHarbor(ctx, G));
  for (const town of SETTLEMENTS) add(town.x, town.y - 150, () => drawTownBanner(ctx, town));
  return items;
}

function drawRock(ctx, rock) {
  const s = rock.s;
  shadow(ctx, rock.x, rock.y + 8 * s, 24 * s, 8 * s);
  ctx.fillStyle = '#8d8a84';
  ctx.beginPath();
  ctx.moveTo(rock.x - 24 * s, rock.y + 10 * s);
  ctx.lineTo(rock.x - 12 * s, rock.y - 18 * s);
  ctx.lineTo(rock.x + 4 * s, rock.y - 26 * s);
  ctx.lineTo(rock.x + 22 * s, rock.y - 8 * s);
  ctx.lineTo(rock.x + 24 * s, rock.y + 10 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(rock.x - 12 * s, rock.y - 18 * s);
  ctx.lineTo(rock.x + 4 * s, rock.y - 26 * s);
  ctx.lineTo(rock.x + 10 * s, rock.y - 4 * s);
  ctx.lineTo(rock.x - 4 * s, rock.y - 2 * s);
  ctx.closePath(); ctx.fill();
  if (rock.seed > 0.72) { // moss cap
    ctx.fillStyle = 'rgba(96,150,80,0.8)';
    ctx.beginPath(); ctx.ellipse(rock.x - 2 * s, rock.y - 20 * s, 11 * s, 5 * s, -0.3, 0, TAU); ctx.fill();
  }
}

function drawTree(ctx, G, tree) {
  const s = tree.s;
  const sway = Math.sin(G.t * 1.1 + tree.sway) * 2.4;
  shadow(ctx, tree.x, tree.y + 6, 30 * s, 10 * s);
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(tree.x - 4.5 * s, tree.y - 22 * s, 9 * s, 26 * s);
  if (tree.pine) {
    const greens = ['#2e6b4a', '#357a52', '#3f8a5c'];
    for (let layer = 0; layer < 3; layer++) {
      const w = (44 - layer * 11) * s, top = tree.y - (52 + layer * 30) * s;
      ctx.fillStyle = greens[layer];
      ctx.beginPath();
      ctx.moveTo(tree.x - w / 2 + sway * layer * 0.4, top + 40 * s);
      ctx.lineTo(tree.x + sway * (0.5 + layer * 0.4), top);
      ctx.lineTo(tree.x + w / 2 + sway * layer * 0.4, top + 40 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.moveTo(tree.x + sway * 1.3, tree.y - 112 * s);
    ctx.lineTo(tree.x + 9 * s, tree.y - 84 * s);
    ctx.lineTo(tree.x + sway, tree.y - 84 * s);
    ctx.closePath(); ctx.fill();
  } else {
    const greens = tree.hue > 0.82 ? ['#d98e4a', '#e8a856', '#f2bc72'] : ['#4d9455', '#5da862', '#74bc74'];
    const blobs = [[0, -62, 34], [-26, -46, 25], [26, -46, 25], [0, -40, 27]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = greens[Math.min(i, 2)];
      ctx.beginPath(); ctx.arc(tree.x + dx * s + sway, tree.y + dy * s, r * s, 0, TAU); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,220,0.35)';
    ctx.beginPath(); ctx.arc(tree.x - 12 * s + sway, tree.y - 74 * s, 13 * s, 0, TAU); ctx.fill();
    if (tree.hue > 0.55 && tree.hue <= 0.82) { // orchard fruit
      ctx.fillStyle = '#e85d4d';
      for (let i = 0; i < 6; i++) {
        const a = hash2(tree.x | 0, i) * TAU;
        ctx.beginPath();
        ctx.arc(tree.x + Math.cos(a) * 26 * s + sway, tree.y - 52 * s + Math.sin(a) * 20 * s, 3.6 * s, 0, TAU);
        ctx.fill();
      }
    }
  }
}

function drawHouse(ctx, G, house) {
  const { x, y, w, h } = house;
  shadow(ctx, x, y + h * 0.42, w * 0.62, 13);
  if (house.tent) {
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y + h / 2); ctx.lineTo(x, y - h * 0.85); ctx.lineTo(x + w / 2, y + h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.85); ctx.lineTo(x + w / 2, y + h / 2); ctx.lineTo(x, y + h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath();
    ctx.moveTo(x - 11, y + h / 2); ctx.lineTo(x, y - h * 0.28); ctx.lineTo(x + 11, y + h / 2);
    ctx.closePath(); ctx.fill();
    return;
  }
  // Walls, timber frame, door and glowing windows.
  ctx.fillStyle = house.wall;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(110,76,44,0.75)'; ctx.lineWidth = 3.4;
  ctx.strokeRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x + w / 2, y + h / 2);
  ctx.moveTo(x + w / 2, y - h / 2); ctx.lineTo(x - w / 2, y + h / 2);
  ctx.strokeStyle = 'rgba(110,76,44,0.28)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#6e4a2f';
  roundRect(ctx, x - 9, y + h / 2 - 30, 18, 30, 7); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(x + 5, y + h / 2 - 15, 2.4, 0, TAU); ctx.fill();
  const lit = G.darkness > 0.22;
  for (const dx of [-w / 2 + 15, w / 2 - 15]) {
    ctx.fillStyle = lit ? '#ffca6a' : '#9fd4e8';
    roundRect(ctx, x + dx - 8, y - 8, 16, 17, 3); ctx.fill();
    ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + dx, y - 8); ctx.lineTo(x + dx, y + 9); ctx.stroke();
  }
  // Roof with ridge, shingle rows and a smoking chimney.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 - 40);
  ctx.lineTo(x + w / 2 + 12, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - h / 2 + 6); ctx.lineTo(x, y - h / 2 - 40); ctx.lineTo(x, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(x - (w / 2 + 12) * (1 - t), y - h / 2 + 6 - 46 * t);
    ctx.lineTo(x + (w / 2 + 12) * (1 - t), y - h / 2 + 6 - 46 * t);
    ctx.stroke();
  }
  if (house.chimney) {
    const cx = x + w * 0.28, cy = y - h / 2 - 30;
    ctx.fillStyle = '#9a8a7a'; ctx.fillRect(cx - 6, cy - 16, 12, 24);
    for (let i = 0; i < 4; i++) {
      const rise = ((G.t * 14 + house.seed * 90 + i * 26) % 104);
      ctx.fillStyle = `rgba(245,245,245,${0.5 - rise / 230})`;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(rise * 0.05 + house.seed * 9) * 7 + rise * 0.16, cy - 22 - rise, 6 + rise * 0.11, 0, TAU);
      ctx.fill();
    }
  }
  // Flower boxes and a fence stub keep cottages feeling lived-in.
  ctx.fillStyle = '#ff8fab';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(x - w / 2 + 8 + i * (w - 16) / 4, y + h / 2 + 5, 3.4, 0, TAU); ctx.fill();
  }
}

function drawLamp(ctx, G, lamp) {
  shadow(ctx, lamp.x, lamp.y + 3, 13, 4.5);
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y); ctx.lineTo(lamp.x, lamp.y - 46); ctx.stroke();
  ctx.fillStyle = G.darkness > 0.18 ? '#ffd98a' : '#cfe8f2';
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 2.4;
  roundRect(ctx, lamp.x - 7, lamp.y - 60, 14, 17, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a3a28';
  ctx.beginPath();
  ctx.moveTo(lamp.x - 10, lamp.y - 60); ctx.lineTo(lamp.x, lamp.y - 70); ctx.lineTo(lamp.x + 10, lamp.y - 60);
  ctx.closePath(); ctx.fill();
}

function drawSignpost(ctx, sign) {
  shadow(ctx, sign.x, sign.y + 3, 15, 5);
  ctx.fillStyle = '#6e4a2f'; ctx.fillRect(sign.x - 3.5, sign.y - 42, 7, 44);
  ctx.fillStyle = '#a87c50';
  roundRect(ctx, sign.x - 34, sign.y - 64, 68, 22, 4); ctx.fill();
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#3a2a18';
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(sign.text.split('·')[0].trim(), sign.x, sign.y - 49);
}

function drawShard(ctx, G, shard) {
  const bob = Math.sin(G.t * 2.6 + shard.x) * 6;
  ctx.fillStyle = `rgba(170,220,255,${0.30 + Math.sin(G.t * 3 + shard.x) * 0.12})`;
  ctx.beginPath(); ctx.arc(shard.x, shard.y - 26 + bob, 30, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(shard.x, shard.y - 26 + bob); ctx.rotate(Math.sin(G.t * 1.8 + shard.x) * 0.25);
  ctx.fillStyle = '#bfe9ff'; ctx.strokeStyle = '#5a9ec9'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(11, 0); ctx.lineTo(0, 24); ctx.lineTo(-11, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(11, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) {
    const a = G.t * 2 + i * 2.1 + shard.x;
    ctx.beginPath();
    ctx.arc(shard.x + Math.cos(a) * 24, shard.y - 26 + bob + Math.sin(a) * 14, 2.6, 0, TAU);
    ctx.fill();
  }
}

function drawBeacon(ctx, G, beacon) {
  const lit = G.quest.beaconsLit.includes(beacon.id);
  shadow(ctx, beacon.x, beacon.y + 10, 42, 13);
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(beacon.x - 30, beacon.y + 14); ctx.lineTo(beacon.x - 17, beacon.y - 74);
  ctx.lineTo(beacon.x + 17, beacon.y - 74); ctx.lineTo(beacon.x + 30, beacon.y + 14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,62,50,0.6)'; ctx.lineWidth = 2.4;
  for (let i = 1; i <= 3; i++) {
    const y = beacon.y + 14 - i * 22, w = 30 - i * 4.4;
    ctx.beginPath(); ctx.moveTo(beacon.x - w, y); ctx.lineTo(beacon.x + w, y); ctx.stroke();
  }
  ctx.fillStyle = '#5a4a38';
  ctx.beginPath(); ctx.ellipse(beacon.x, beacon.y - 80, 27, 10, 0, 0, TAU); ctx.fill();
  if (lit) {
    const flick = Math.sin(G.t * 11 + beacon.x) * 4;
    const grad = ctx.createRadialGradient(beacon.x, beacon.y - 104, 4, beacon.x, beacon.y - 104, 62);
    grad.addColorStop(0, 'rgba(255,220,130,0.95)');
    grad.addColorStop(0.45, 'rgba(255,140,50,0.75)');
    grad.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(beacon.x, beacon.y - 104, 62, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.moveTo(beacon.x - 15, beacon.y - 80);
    ctx.quadraticCurveTo(beacon.x - 8, beacon.y - 122 + flick, beacon.x, beacon.y - 140 - flick);
    ctx.quadraticCurveTo(beacon.x + 10, beacon.y - 118 - flick, beacon.x + 15, beacon.y - 80);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.ellipse(beacon.x, beacon.y - 94, 7, 15, 0, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#4a3a28';
    for (let i = -1; i <= 1; i++) {
      ctx.save(); ctx.translate(beacon.x + i * 9, beacon.y - 84); ctx.rotate(i * 0.5);
      ctx.fillRect(-3.4, -16, 6.8, 20); ctx.restore();
    }
  }
  ctx.fillStyle = 'rgba(20,32,38,0.78)';
  const label = beacon.name + (lit ? ' · lit' : '');
  ctx.font = 'bold 13px Georgia, serif';
  const w = ctx.measureText(label).width + 18;
  roundRect(ctx, beacon.x - w / 2, beacon.y + 22, w, 21, 10); ctx.fill();
  ctx.fillStyle = lit ? '#ffd98a' : '#e8e2d0'; ctx.textAlign = 'center';
  ctx.fillText(label, beacon.x, beacon.y + 37);
}

function drawTownBanner(ctx, town) {
  ctx.font = 'bold 21px Georgia, serif';
  const w = ctx.measureText(town.name).width + 34;
  ctx.fillStyle = 'rgba(20,34,40,0.72)';
  roundRect(ctx, town.x - w / 2, town.y - 196, w, 34, 17); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center';
  ctx.fillText(town.name, town.x, town.y - 172);
}

function drawHarbor(ctx, G) {
  // Brinehaven quay: planks into the sea, bobbing boats, crates and barrels.
  ctx.fillStyle = '#9a7250';
  roundRect(ctx, 560, 2226, 300, 42, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.6)'; ctx.lineWidth = 2.4;
  for (let x = 576; x < 852; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 2226); ctx.lineTo(x, 2268); ctx.stroke();
  }
  for (const [bx, by, hull, sail] of [[600, 2170, '#b5523c', '#fff6e0'], [700, 2320, '#3e7d8c', '#ffe9b0'], [520, 2290, '#7d9b4e', '#ffffff']]) {
    const bob = Math.sin(G.t * 1.7 + bx) * 4;
    ctx.fillStyle = 'rgba(20,50,70,0.3)';
    ctx.beginPath(); ctx.ellipse(bx, by + 16 + bob, 52, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(bx - 52, by + bob); ctx.lineTo(bx + 52, by + bob);
    ctx.lineTo(bx + 34, by + 22 + bob); ctx.lineTo(bx - 34, by + 22 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx, by + bob); ctx.lineTo(bx, by - 74 + bob); ctx.stroke();
    ctx.fillStyle = sail;
    ctx.beginPath();
    ctx.moveTo(bx + 4, by - 72 + bob);
    ctx.quadraticCurveTo(bx + 44, by - 40 + bob, bx + 4, by - 6 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e85d4d';
    ctx.beginPath();
    ctx.moveTo(bx, by - 74 + bob); ctx.lineTo(bx + 22, by - 67 + bob); ctx.lineTo(bx, by - 59 + bob);
    ctx.closePath(); ctx.fill();
  }
  for (const [cx, cy] of [[880, 2200], [906, 2224], [866, 2246]]) {
    ctx.fillStyle = '#b08a58'; ctx.fillRect(cx - 15, cy - 15, 30, 30);
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2.6; ctx.strokeRect(cx - 15, cy - 15, 30, 30);
    ctx.beginPath(); ctx.moveTo(cx - 15, cy - 15); ctx.lineTo(cx + 15, cy + 15); ctx.stroke();
  }
  for (const [cx, cy] of [[940, 2260], [966, 2244]]) {
    ctx.fillStyle = '#8a6238';
    ctx.beginPath(); ctx.ellipse(cx, cy, 14, 17, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(cx, cy - 6, 13, 5, 0, 0, TAU); ctx.stroke();
  }
  // Market stalls with striped awnings on the square.
  for (const [sx, sy, c] of [[1080, 2060, '#c95d4a'], [1160, 2120, '#3e7d8c']]) {
    shadow(ctx, sx, sy + 26, 52, 12);
    ctx.fillStyle = '#a87c50'; ctx.fillRect(sx - 44, sy, 88, 26);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff6e0' : c;
      ctx.beginPath();
      ctx.moveTo(sx - 52 + i * 17.3, sy - 4);
      ctx.lineTo(sx - 44 + i * 17.3, sy - 38);
      ctx.lineTo(sx - 27 + i * 17.3, sy - 38);
      ctx.lineTo(sx - 35 + i * 17.3, sy - 4);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffb84d';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath(); ctx.arc(sx - 34 + i * 11, sy + 12, 5, 0, TAU); ctx.fill();
    }
  }
}

function drawLandmark(ctx, G, lm) {
  const { x, y } = lm;
  if (lm.kind === 'lighthouse') {
    shadow(ctx, x, y + 16, 58, 16);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e85d4d' : '#fff6e8';
      const wBot = 46 - i * 4.6, wTop = 46 - (i + 1) * 4.6;
      ctx.beginPath();
      ctx.moveTo(x - wBot / 2, y + 14 - i * 38);
      ctx.lineTo(x - wTop / 2, y + 14 - (i + 1) * 38);
      ctx.lineTo(x + wTop / 2, y + 14 - (i + 1) * 38);
      ctx.lineTo(x + wBot / 2, y + 14 - i * 38);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3a4a56'; ctx.fillRect(x - 17, y - 208, 34, 30);
    ctx.fillStyle = G.darkness > 0.15 ? '#ffe98a' : '#bfe9ff';
    ctx.fillRect(x - 11, y - 202, 22, 19);
    ctx.fillStyle = '#b5523c';
    ctx.beginPath(); ctx.moveTo(x - 24, y - 208); ctx.lineTo(x, y - 240); ctx.lineTo(x + 24, y - 208);
    ctx.closePath(); ctx.fill();
    if (G.darkness > 0.15) { // rotating beam at dusk
      const a = G.t * 0.55;
      const grad = ctx.createRadialGradient(x, y - 192, 8, x, y - 192, 340);
      grad.addColorStop(0, 'rgba(255,240,170,0.5)');
      grad.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 192);
      ctx.arc(x, y - 192, 340, a - 0.16, a + 0.16);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#5a4028'; roundRect(ctx, x - 10, y - 24, 20, 38, 8); ctx.fill();
  } else if (lm.kind === 'windmill') {
    shadow(ctx, x, y + 18, 62, 16);
    ctx.fillStyle = '#e9dcbc';
    ctx.beginPath();
    ctx.moveTo(x - 38, y + 16); ctx.lineTo(x - 22, y - 118); ctx.lineTo(x + 22, y - 118); ctx.lineTo(x + 38, y + 16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(110,76,44,0.55)'; ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      const yy = y + 16 - i * 34, w = 38 - i * 4;
      ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    }
    ctx.fillStyle = '#7d9b4e';
    ctx.beginPath(); ctx.moveTo(x - 32, y - 116); ctx.lineTo(x, y - 162); ctx.lineTo(x + 32, y - 116);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e4a2f'; roundRect(ctx, x - 11, y - 26, 22, 42, 9); ctx.fill();
    ctx.save(); ctx.translate(x, y - 128); ctx.rotate(G.t * 0.45 + 0.6);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86); ctx.stroke();
      ctx.fillStyle = 'rgba(255,246,224,0.94)';
      ctx.beginPath();
      ctx.moveTo(3, -84); ctx.lineTo(30, -70); ctx.lineTo(28, -22); ctx.lineTo(3, -30);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(110,76,44,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#5a4028';
    ctx.beginPath(); ctx.arc(x, y - 128, 9, 0, TAU); ctx.fill();
  } else if (lm.kind === 'crystal') {
    shadow(ctx, x, y + 14, 64, 17);
    const shards = [[0, 210, 34, '#9fd8ff'], [-44, 128, 24, '#7fc4f2'], [46, 104, 21, '#bfe9ff'], [-18, 84, 16, '#c9a6ff']];
    for (const [dx, h, w, color] of shards) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + dx - w / 2, y + 14); ctx.lineTo(x + dx, y - h); ctx.lineTo(x + dx + w / 2, y + 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(x + dx, y - h); ctx.lineTo(x + dx + w / 2, y + 14); ctx.lineTo(x + dx, y + 14);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = `rgba(170,220,255,${0.22 + Math.sin(G.t * 2.2) * 0.08})`;
    ctx.beginPath(); ctx.arc(x, y - 96, 96, 0, TAU); ctx.fill();
  } else if (lm.kind === 'arch') {
    shadow(ctx, x, y + 16, 96, 18);
    ctx.fillStyle = '#a89c88';
    ctx.fillRect(x - 88, y - 128, 34, 144);
    ctx.fillRect(x + 54, y - 104, 34, 120);
    ctx.beginPath();
    ctx.moveTo(x - 96, y - 122);
    ctx.quadraticCurveTo(x, y - 196, x + 96, y - 100);
    ctx.lineTo(x + 70, y - 76);
    ctx.quadraticCurveTo(x, y - 146, x - 70, y - 98);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(80,70,54,0.65)'; ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(x - 88, y - 128 + i * 36, 34, 36);
      ctx.strokeRect(x + 54, y - 104 + i * 30, 34, 30);
    }
    ctx.fillStyle = 'rgba(96,150,80,0.85)'; // moss and a fallen block
    ctx.beginPath(); ctx.ellipse(x - 70, y - 130, 24, 9, -0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9a8f7a';
    ctx.save(); ctx.translate(x + 6, y + 8); ctx.rotate(0.24); ctx.fillRect(-26, -13, 52, 26); ctx.restore();
  } else if (lm.kind === 'stones') {
    ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.lineWidth = 3;
    ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.ellipse(x, y, 128, 92, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3;
      const sx = x + Math.cos(a) * 128, sy = y + Math.sin(a) * 92;
      const h = 42 + hash2(i, 7) * 26;
      shadow(ctx, sx, sy + 8, 26, 8);
      ctx.fillStyle = i % 2 ? '#98917f' : '#a89f8a';
      ctx.save(); ctx.translate(sx, sy); ctx.rotate((hash2(i, 3) - 0.5) * 0.16);
      roundRect(ctx, -15, -h, 30, h + 8, 9); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      roundRect(ctx, -15, -h, 12, h + 8, 6); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#8d8578';
    ctx.beginPath(); ctx.ellipse(x, y, 34, 15, 0, 0, TAU); ctx.fill();
  } else if (lm.kind === 'falls') {
    const grad = ctx.createLinearGradient(x, y - 170, x, y + 60);
    grad.addColorStop(0, 'rgba(200,238,255,0.95)');
    grad.addColorStop(1, 'rgba(120,190,230,0.85)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 34, y - 168);
    ctx.quadraticCurveTo(x - 44, y - 40, x - 52, y + 52);
    ctx.lineTo(x + 52, y + 52);
    ctx.quadraticCurveTo(x + 44, y - 40, x + 34, y - 168);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const off = ((G.t * 190 + i * 47) % 190);
      ctx.beginPath();
      ctx.moveTo(x + i * 15, y - 160 + off);
      ctx.lineTo(x + i * 17, y - 118 + off);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 7; i++) {
      const a = hash2(i, 11) * TAU;
      const r = 30 + Math.sin(G.t * 3 + i) * 9;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r, y + 56 + Math.sin(a) * 10, 17, 7, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y + 40, 74, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,205,170,0.45)';
    ctx.beginPath(); ctx.arc(x, y + 40, 86, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
  } else if (lm.kind === 'tower') {
    shadow(ctx, x, y + 14, 48, 14);
    ctx.fillStyle = '#8a6238';
    for (const dx of [-26, 26]) ctx.fillRect(x + dx - 6, y - 128, 12, 142);
    ctx.fillStyle = '#a87c50'; ctx.fillRect(x - 44, y - 168, 88, 52);
    ctx.strokeStyle = 'rgba(90,60,30,0.7)'; ctx.lineWidth = 3;
    ctx.strokeRect(x - 44, y - 168, 88, 52);
    ctx.fillStyle = '#44655c';
    ctx.beginPath(); ctx.moveTo(x - 56, y - 166); ctx.lineTo(x, y - 214); ctx.lineTo(x + 56, y - 166);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e85d4d';
    const wave = Math.sin(G.t * 4) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y - 214); ctx.lineTo(x + 34, y - 204 + wave); ctx.lineTo(x, y - 192);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = G.darkness > 0.2 ? '#ffca6a' : '#9fd4e8';
    ctx.fillRect(x - 13, y - 152, 26, 24);
  } else if (lm.kind === 'forge') {
    shadow(ctx, x, y + 16, 66, 16);
    ctx.fillStyle = '#7a6a58';
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 14); ctx.lineTo(x - 30, y - 74); ctx.lineTo(x + 30, y - 74); ctx.lineTo(x + 46, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 14); ctx.lineTo(x - 17, y - 38); ctx.lineTo(x + 17, y - 38); ctx.lineTo(x + 24, y + 14);
    ctx.closePath(); ctx.fill();
    const flick = Math.sin(G.t * 12) * 5;
    ctx.fillStyle = '#ff9e3d';
    ctx.beginPath();
    ctx.moveTo(x - 17, y + 12);
    ctx.quadraticCurveTo(x - 6, y - 30 + flick, x, y - 44 - flick);
    ctx.quadraticCurveTo(x + 8, y - 26 - flick, x + 17, y + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.ellipse(x, y - 6, 8, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x + 26, y - 128, 17, 58);
    for (let i = 0; i < 4; i++) {
      const rise = ((G.t * 22 + i * 30) % 120);
      ctx.fillStyle = `rgba(120,115,110,${0.5 - rise / 260})`;
      ctx.beginPath(); ctx.arc(x + 34 + rise * 0.22, y - 136 - rise, 8 + rise * 0.13, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#4a4a52'; // anvil
    ctx.fillRect(x - 74, y - 4, 40, 11);
    ctx.fillRect(x - 62, y + 7, 16, 14);
  }
  // Landmark name, small and steady, so the horizon teaches the map.
  ctx.font = 'bold 13.5px Georgia, serif';
  const w = ctx.measureText(lm.name).width + 18;
  ctx.fillStyle = 'rgba(20,32,38,0.66)';
  roundRect(ctx, x - w / 2, y + 26, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#f4ecd8'; ctx.textAlign = 'center';
  ctx.fillText(lm.name, x, y + 41);
}
