// Tasks and the golden route: a shortest path over the road graph, the
// quest chain state machine, talking, beacon-lighting and shard gathering.
import { dist } from './random.js';
import { ROAD_NODES, ROAD_EDGES, QUESTS, BEACONS, SHARDS } from './world-data.js';
import { floatText, burst } from './player.js';
import { chime } from './audio.js';

export function createQuestState() {
  return { stage: 0, beaconsLit: [], shards: 0, log: [] };
}

export function currentQuest(G) {
  return QUESTS[G.quest.stage];
}

// Where the golden dots lead right now (nearest unlit beacon / shard counts).
export function questTarget(G) {
  const q = currentQuest(G);
  if (q.target) return q.target;
  if (q.id === 'beacons') {
    const left = BEACONS.filter((b) => !G.quest.beaconsLit.includes(b.id));
    if (!left.length) return null;
    const near = left.sort((a, b) =>
      dist(G.player.x, G.player.y, a.x, a.y) - dist(G.player.x, G.player.y, b.x, b.y))[0];
    return { x: near.x, y: near.y, label: near.name };
  }
  if (q.id === 'shards') {
    const left = G.shards.filter((s) => !s.taken);
    if (!left.length) return null;
    const near = left.sort((a, b) =>
      dist(G.player.x, G.player.y, a.x, a.y) - dist(G.player.x, G.player.y, b.x, b.y))[0];
    return { x: near.x, y: near.y, label: 'star shard' };
  }
  return null;
}

const adjacency = new Map();
for (const [a, b, via] of ROAD_EDGES) {
  const pts = [ROAD_NODES[a], ...via, ROAD_NODES[b]];
  let length = 0;
  for (let i = 0; i + 1 < pts.length; i++) length += dist(...pts[i], ...pts[i + 1]);
  if (!adjacency.has(a)) adjacency.set(a, []);
  if (!adjacency.has(b)) adjacency.set(b, []);
  adjacency.get(a).push({ to: b, pts, length });
  adjacency.get(b).push({ to: a, pts: [...pts].reverse(), length });
}

function nearestNode(x, y) {
  let best = null, bestD = Infinity;
  for (const [name, [nx, ny]] of Object.entries(ROAD_NODES)) {
    const d = dist(x, y, nx, ny);
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}

// Dijkstra over lanes, then stitch player -> lanes -> target into one route.
export function computeRoute(G) {
  const target = questTarget(G);
  G.questTargetNpc = null;
  if (!target) { G.route = null; G.routeTarget = null; return; }
  G.routeTarget = target;
  const q = currentQuest(G);
  if (q.id === 'meet-mira' || q.id === 'return') G.questTargetNpc = 'mira';
  if (q.id === 'deliver') G.questTargetNpc = 'tomas';
  const start = nearestNode(G.player.x, G.player.y);
  const goal = nearestNode(target.x, target.y);
  const prev = new Map(), cost = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => (cost.get(a) ?? Infinity) - (cost.get(b) ?? Infinity));
    const node = queue.shift();
    if (node === goal) break;
    for (const edge of adjacency.get(node) ?? []) {
      const next = (cost.get(node) ?? Infinity) + edge.length;
      if (next < (cost.get(edge.to) ?? Infinity)) {
        cost.set(edge.to, next);
        prev.set(edge.to, { from: node, pts: edge.pts });
        queue.push(edge.to);
      }
    }
  }
  const legs = [];
  let node = goal;
  while (node && node !== start && prev.has(node)) {
    legs.unshift(prev.get(node).pts);
    node = prev.get(node).from;
  }
  const points = [[G.player.x, G.player.y]];
  for (const leg of legs) for (const pt of leg) points.push(pt);
  points.push([target.x, target.y]);
  G.route = points.filter((pt, i) => i === 0 || dist(...pt, ...points[i - 1]) > 30);
  G.routeLength = 0;
  for (let i = 0; i + 1 < G.route.length; i++) {
    G.routeLength += dist(...G.route[i], ...G.route[i + 1]);
  }
}

function completeStage(G) {
  const q = currentQuest(G);
  if (q.reward) {
    G.coins += q.reward;
    floatText(G, G.player.x, G.player.y - 120, `+${q.reward} coins`, '#ffd94d');
  }
  G.quest.log.push(q.title);
  G.quest.stage = Math.min(G.quest.stage + 1, QUESTS.length - 1);
  const next = currentQuest(G);
  G.banner = {
    title: q.id === 'return' ? 'The Vale Is Lit' : 'Task Complete',
    sub: `${q.title} — next: ${next.text}`,
    until: G.t + 5.2,
  };
  chime(G, 'quest');
  burst(G, G.player.x, G.player.y - 60, 'spark', 30);
  computeRoute(G);
}

// The nearest thing E would act on: a person, a brazier, or a signpost.
export function nearestInteractable(G) {
  const p = G.player;
  let best = null, bestD = 92;
  for (const npc of G.npcs) {
    const d = dist(p.x, p.y, npc.x, npc.y);
    if (d < bestD) { bestD = d; best = { kind: 'npc', npc, label: `Talk to ${npc.name}` }; }
  }
  for (const beacon of BEACONS) {
    const d = dist(p.x, p.y, beacon.x, beacon.y);
    const lit = G.quest.beaconsLit.includes(beacon.id);
    if (d < bestD + 26) {
      bestD = d;
      best = { kind: 'beacon', beacon, label: lit ? `${beacon.name} burns bright` : `Light the ${beacon.name}` };
    }
  }
  return best;
}

export function interact(G) {
  const hit = nearestInteractable(G);
  if (!hit) return false;
  const q = currentQuest(G);
  if (hit.kind === 'beacon') {
    if (G.quest.beaconsLit.includes(hit.beacon.id)) {
      floatText(G, hit.beacon.x, hit.beacon.y - 150, 'Already lit — it will burn all night', '#ffe9b0');
      return true;
    }
    G.quest.beaconsLit.push(hit.beacon.id);
    chime(G, 'beacon');
    burst(G, hit.beacon.x, hit.beacon.y - 110, 'spark', 36);
    const n = G.quest.beaconsLit.length;
    G.banner = {
      title: `${hit.beacon.name} Lit`,
      sub: n >= 3 ? 'All three beacons burn — the vale can find its way home'
        : `${n} of 3 beacons lit — follow the golden route to the next`,
      until: G.t + 4.6,
    };
    if (q.id === 'beacons' && n >= 3) completeStage(G);
    else computeRoute(G);
    return true;
  }
  const npc = hit.npc;
  npc.face = G.player.x >= npc.x ? 1 : -1;
  let line = npc.lines[npc.lineIdx % npc.lines.length];
  npc.lineIdx++;
  if (npc.id === 'mira' && q.id === 'meet-mira') {
    line = 'Ah, a wanderer with good boots. Carry this parcel to Tomas the miller in Millbrook — follow the golden route, and take Bramble. F to ride, Shift to gallop.';
    G.dialogue = { npc, text: line, until: G.t + 9 };
    completeStage(G);
    return true;
  }
  if (npc.id === 'tomas' && q.id === 'deliver') {
    line = 'Mira\'s parcel, and not a crumb out of place! While you are road-wise: light the three beacons — coast, lake and east — so night travelers can steer by them.';
    G.dialogue = { npc, text: line, until: G.t + 9 };
    completeStage(G);
    return true;
  }
  if (npc.id === 'mira' && q.id === 'return') {
    line = 'Three beacons burning and starlight in your pocket. Brinehaven owes you a harbor\'s worth of thanks, Wanderer of the Vale.';
    G.dialogue = { npc, text: line, until: G.t + 10 };
    completeStage(G);
    return true;
  }
  G.dialogue = { npc, text: line, until: G.t + 7.5 };
  chime(G, 'talk');
  return true;
}

// Walking over a fallen star gathers it, quest or no quest.
export function updateShards(G) {
  for (const shard of G.shards) {
    if (shard.taken) continue;
    if (dist(G.player.x, G.player.y, shard.x, shard.y) < 44) {
      shard.taken = true;
      G.quest.shards++;
      G.coins += 5;
      chime(G, 'pickup');
      burst(G, shard.x, shard.y - 30, 'spark', 24);
      floatText(G, shard.x, shard.y - 86,
        `Star shard ${G.quest.shards} of ${SHARDS.length} · +5 coins`, '#bfe9ff');
      if (currentQuest(G).id === 'shards' && G.quest.shards >= 5) completeStage(G);
      else computeRoute(G);
    }
  }
}
