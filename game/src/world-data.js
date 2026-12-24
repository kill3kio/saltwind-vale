// The vale on paper: settlements, landmarks, the road graph the golden route
// follows, people, beacons, star shards and the quest chain. Pure data plus
// small deterministic builders; terrain.js grows the ground underneath it.
import { mulberry32 } from './random.js';

export const WORLD = { w: 5200, h: 3400, seed: 20261224 };

export const SETTLEMENTS = [
  { id: 'brinehaven', name: 'Brinehaven', kind: 'harbor town', x: 1020, y: 2180, r: 300,
    roof: ['#b5523c', '#c96f4a', '#8f4438', '#d08a4e'], wall: '#f2e3c2' },
  { id: 'millbrook', name: 'Millbrook', kind: 'mill village', x: 2180, y: 1520, r: 290,
    roof: ['#7d9b4e', '#a9713f', '#8a5a3b', '#6f8f57'], wall: '#f6ecd4' },
  { id: 'thornwick', name: 'Thornwick', kind: 'forest village', x: 3720, y: 1020, r: 280,
    roof: ['#4e6e5a', '#5d7a4a', '#71563a', '#44655c'], wall: '#e9dcbc' },
  { id: 'emberfall', name: 'Emberfall', kind: 'forge camp', x: 4480, y: 2300, r: 280,
    roof: ['#9a4a34', '#6e4a3a', '#b06a3c', '#7a3f30'], wall: '#e5d3ae' },
];

export const LANDMARKS = [
  { id: 'lighthouse', name: 'Gullspire Lighthouse', kind: 'lighthouse', x: 560, y: 1860 },
  { id: 'windmill', name: 'Windmill of Millbrook', kind: 'windmill', x: 1960, y: 1280 },
  { id: 'crystal', name: 'Crystal Spire', kind: 'crystal', x: 4720, y: 840 },
  { id: 'arch', name: 'Ruined Arch of Aurel', kind: 'arch', x: 2980, y: 820 },
  { id: 'stones', name: 'Stone Circle', kind: 'stones', x: 1580, y: 2720 },
  { id: 'falls', name: 'Falls of Liren', kind: 'falls', x: 2550, y: 680 },
  { id: 'tower', name: 'Thornwick Watchtower', kind: 'tower', x: 3860, y: 880 },
  { id: 'forge', name: 'Emberfall Forge', kind: 'forge', x: 4560, y: 2200 },
];

// Beacon braziers the second quest asks you to light, one per shore of the vale.
export const BEACONS = [
  { id: 'beacon-coast', name: 'Coast Beacon', x: 850, y: 1620 },
  { id: 'beacon-lake', name: 'Lake Beacon', x: 3180, y: 1440 },
  { id: 'beacon-east', name: 'East Beacon', x: 4160, y: 1820 },
];

// Star shards: eight fallen glints; the quest wants five, explorers take all.
export const SHARDS = [
  { x: 620, y: 1990 }, { x: 1580, y: 2620 }, { x: 2550, y: 760 }, { x: 2980, y: 940 },
  { x: 3400, y: 1960 }, { x: 4720, y: 980 }, { x: 3860, y: 760 }, { x: 4480, y: 2560 },
];

// Road graph: named nodes and the lanes between them. The dotted golden route
// is a shortest path over this graph, so it hugs real roads across the vale.
export const ROAD_NODES = {
  brinehaven: [1020, 2180], coastJunction: [1420, 1920], millbrook: [2180, 1520],
  thornwick: [3720, 1020], emberfall: [4480, 2300], lighthouse: [600, 1900],
  stones: [1580, 2720], arch: [2980, 880], crystal: [4660, 880],
  southJunction: [2520, 2160], lakeBridge: [3080, 2540], eastJunction: [4240, 1560],
  beaconCoast: [880, 1660], beaconLake: [3180, 1480], beaconEast: [4160, 1860],
};
export const ROAD_EDGES = [
  ['brinehaven', 'coastJunction', [[1200, 2050]]],
  ['coastJunction', 'millbrook', [[1760, 1700]]],
  ['millbrook', 'thornwick', [[2620, 1240], [3160, 1080]]],
  ['millbrook', 'southJunction', [[2380, 1840]]],
  ['southJunction', 'lakeBridge', [[2820, 2380]]],
  ['lakeBridge', 'emberfall', [[3780, 2500], [4180, 2400]]],
  ['thornwick', 'eastJunction', [[4020, 1300]]],
  ['eastJunction', 'emberfall', [[4420, 1920]]],
  ['brinehaven', 'lighthouse', [[760, 2020]]],
  ['brinehaven', 'stones', [[1260, 2480]]],
  ['millbrook', 'arch', [[2580, 1120]]],
  ['thornwick', 'crystal', [[4220, 920]]],
  ['coastJunction', 'beaconCoast', [[1160, 1780]]],
  ['millbrook', 'beaconLake', [[2720, 1460]]],
  ['eastJunction', 'beaconEast', []],
];

// Every lane as a drawable polyline, endpoints included.
export function roadPolylines() {
  return ROAD_EDGES.map(([a, b, via]) => [ROAD_NODES[a], ...via, ROAD_NODES[b]]);
}

// Rivers: the Liren falls to the lake, then the lake drains south to the sea.
export const RIVERS = [
  [[2550, 640], [2460, 980], [2310, 1300], [2400, 1620], [2720, 1840], [2980, 1960]],
  [[3320, 2340], [3060, 2520], [2620, 2760], [1960, 2920], [1280, 3000], [640, 3060]],
];
export const LAKE = { x: 3380, y: 2050, rx: 540, ry: 300 };
export const BRIDGES = [
  { x: 2310, y: 1300, angle: 0.5 }, { x: 3080, y: 2540, angle: -0.35 },
  { x: 2400, y: 1620, angle: 1.2 },
];

// Crop fields: golden wheat and green rows around the farming villages.
export const FIELDS = [
  { x: 2320, y: 1700, w: 340, h: 210, crop: 'wheat' },
  { x: 1980, y: 1760, w: 280, h: 180, crop: 'green' },
  { x: 1280, y: 2380, w: 300, h: 190, crop: 'wheat' },
  { x: 3560, y: 1280, w: 260, h: 170, crop: 'green' },
];

// Houses ring each settlement square with seeded jitter; tents at Emberfall.
export function buildHouses() {
  const rng = mulberry32(WORLD.seed ^ 0x51ab);
  const houses = [];
  for (const town of SETTLEMENTS) {
    const count = town.id === 'emberfall' ? 7 : 9;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rng() * 0.35;
      const ring = 120 + rng() * 110;
      const x = town.x + Math.cos(ang) * ring * 1.15;
      const y = town.y + Math.sin(ang) * ring * 0.82;
      if (town.id === 'brinehaven' && x < town.x - 170) continue; // keep the quay open
      houses.push({
        x, y, w: 74 + rng() * 30, h: 56 + rng() * 20,
        roof: town.roof[i % town.roof.length], wall: town.wall,
        tent: town.id === 'emberfall' && i > 2, chimney: rng() > 0.35,
        seed: rng(),
      });
    }
  }
  return houses;
}

// Lamp posts along squares and lanes; they bloom at dusk.
export function buildLamps() {
  const lamps = [];
  for (const town of SETTLEMENTS) {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.4;
      lamps.push({ x: town.x + Math.cos(ang) * 105, y: town.y + Math.sin(ang) * 78 });
    }
  }
  for (const [a, b, via] of ROAD_EDGES) {
    for (const [x, y] of via) lamps.push({ x: x + 34, y: y - 30 });
  }
  return lamps;
}

export const SIGNS = [
  { x: 1240, y: 2030, text: 'Brinehaven ← · Millbrook →' },
  { x: 2060, y: 1420, text: 'Thornwick → · Falls of Liren ↑' },
  { x: 3600, y: 1120, text: 'Crystal Spire → · Emberfall ↓' },
  { x: 4360, y: 2180, text: 'Emberfall Forge · mind the sparks' },
];

// Vale folk: home square, look, and what they say when you press E nearby.
export const NPC_DEFS = [
  { id: 'mira', name: 'Mira', role: 'harbor keeper', x: 980, y: 2110, home: 'brinehaven',
    cloak: '#b5523c', hat: 'bun', lines: [
      'Salt on the wind, traveler. Brinehaven keeps the vale fed and afloat.',
      'Take the coast road east, then follow the river up to Millbrook.',
      'Your horse, Bramble, knows every lane. Press F to ride.'] },
  { id: 'tomas', name: 'Tomas', role: 'miller', x: 2140, y: 1470, home: 'millbrook',
    cloak: '#7d9b4e', hat: 'cap', lines: [
      'Mind the wheel, it turns whether we watch or not.',
      'Wheat from these fields rides to all four towns by week\'s end.',
      'The falls north of here sing loudest after rain.'] },
  { id: 'fen', name: 'Warden Fen', role: 'stone keeper', x: 1620, y: 2660, home: 'stones',
    cloak: '#5d6e8a', hat: 'hood', lines: [
      'The circle is older than the roads. It hums when shards fall near.',
      'Light the three beacons and the vale can find its way home at night.',
      'Rabbits here are bold. The deer, less so.'] },
  { id: 'sable', name: 'Elder Sable', role: 'thorn elder', x: 3680, y: 980, home: 'thornwick',
    cloak: '#44655c', hat: 'hood', lines: [
      'Thornwick grows slow and stands long, like its pines.',
      'The Crystal Spire east of us catches first light. Worth the walk.',
      'Rain is coming when the birds go quiet. Press R and see.'] },
  { id: 'bram', name: 'Bram', role: 'forge smith', x: 4520, y: 2240, home: 'emberfall',
    cloak: '#9a4a34', hat: 'cap', lines: [
      'Emberfall shoes every horse in the vale. Bramble included.',
      'East hills are rocky going. Sprint with Shift, rest when winded.',
      'Coins spend best where the forge smoke rises. That is here.'] },
  { id: 'pip', name: 'Pip', role: 'fisher', x: 880, y: 2240, home: 'brinehaven',
    cloak: '#3e7d8c', hat: 'cap', lines: [
      'Gulls steal chips. I steal them back. We have an understanding.',
      'The lake east is calm at dawn, glass all the way to the beacon.',
      'Press M for the map. It has never once lied to me.'] },
  { id: 'wren', name: 'Wren', role: 'baker', x: 2240, y: 1580, home: 'millbrook',
    cloak: '#c96f4a', hat: 'bun', lines: [
      'Fresh loaves at sunrise, and I mean sunrise. Come hungry.',
      'Star shards fell last winter. Five would light a whole street.',
      'Hold Shift to sprint, but do not outrun your own stamina.'] },
  { id: 'cobb', name: 'Old Cobb', role: 'lighthouse keeper', x: 620, y: 1930, home: 'lighthouse',
    cloak: '#71563a', hat: 'cap', lines: [
      'Gullspire has burned every night for sixty years. My doing, mostly.',
      'From the point you can see three towns and one very smug sea.',
      'Space to hop a fence, traveler. Or just walk around like the rest of us.'] },
];

// The quest chain. Each stage names its target; quests.js runs the machine.
export const QUESTS = [
  { id: 'meet-mira', title: 'A Parcel for Millbrook', reward: 0,
    text: 'Speak with Mira, harbor keeper of Brinehaven', target: { x: 980, y: 2110, label: 'Mira' } },
  { id: 'deliver', title: 'A Parcel for Millbrook', reward: 40,
    text: 'Carry Mira\'s parcel to Tomas the miller in Millbrook', target: { x: 2140, y: 1470, label: 'Tomas' } },
  { id: 'beacons', title: 'Three Beacons', reward: 60,
    text: 'Light the coast, lake and east beacons (E at each brazier)', target: null },
  { id: 'shards', title: 'Fallen Stars', reward: 50,
    text: 'Gather 5 star shards scattered across the vale', target: null },
  { id: 'return', title: 'Home by Beaconlight', reward: 80,
    text: 'Return to Mira in Brinehaven with the vale lit behind you', target: { x: 980, y: 2110, label: 'Mira' } },
  { id: 'done', title: 'Wanderer of the Vale', reward: 0,
    text: 'The vale is yours: ride, explore, and chase the remaining shards', target: null },
];
