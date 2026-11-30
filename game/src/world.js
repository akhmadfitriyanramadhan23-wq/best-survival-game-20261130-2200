// Terrain generation and the fresh game state.
// One job: build Embervale — its zones, gather nodes, shrine, beacon — and the state that plays on it.

import { BEACON_SHARDS, DAWN_MIN, DAY_COUNT, DAYS, DUSK_MIN, NODE_DEFS, WORLD_H, WORLD_W } from './config.js';
import { createRandom } from './random.js';

// Named places on the map, so every day has somewhere to go.
export const PLACES = {
  spawn: { x: 1200, y: 1350 },
  shrine: { x: 700, y: 620 },
  beacon: { x: 1200, y: 185 },
  lake: { x: 2050, y: 240 },
  ruins: { x: 600, y: 300 },
  pinewood: { x: 380, y: 800 },
};

const RIVER_X = 1780;
const RIVER_W = 90;

function scatter(rng, list, type, count, x0, y0, x1, y1, minGap) {
  let placed = 0;
  let tries = 0;
  while (placed < count && tries < count * 30) {
    tries += 1;
    const x = rng.range(x0, x1);
    const y = rng.range(y0, y1);
    if (x > RIVER_X - 70 && x < RIVER_X + RIVER_W + 70) continue; // keep the river clear
    if (Math.hypot(x - PLACES.spawn.x, y - PLACES.spawn.y) < 90) continue;
    if (Math.hypot(x - PLACES.beacon.x, y - PLACES.beacon.y) < 130) continue;
    if (Math.hypot(x - PLACES.shrine.x, y - PLACES.shrine.y) < 80) continue;
    let ok = true;
    for (const n of list) {
      if (n.type === type && Math.hypot(n.x - x, n.y - y) < minGap) { ok = false; break; }
    }
    if (!ok) continue;
    const hits = NODE_DEFS[type].hits;
    list.push({ type, x, y, hitsLeft: hits, maxHits: hits, cooldown: 0, wobble: rng.range(0, Math.PI * 2) });
    placed += 1;
  }
}

export function generateTerrain(rng) {
  const nodes = [];
  // The Pinewood is thick with pines; the Meadow keeps a few.
  scatter(rng, nodes, 'pine', 42, 60, 380, 820, 1250, 70);
  scatter(rng, nodes, 'pine', 16, 850, 900, 1700, 1520, 90);
  scatter(rng, nodes, 'pine', 10, 1900, 500, 2350, 1500, 110);
  scatter(rng, nodes, 'stone', 22, 100, 100, 2300, 1500, 120);
  scatter(rng, nodes, 'berry', 16, 700, 950, 1750, 1550, 110);
  scatter(rng, nodes, 'berry', 6, 100, 500, 800, 1200, 120);
  scatter(rng, nodes, 'herb', 14, 700, 950, 1750, 1550, 110);
  scatter(rng, nodes, 'herb', 6, 100, 500, 800, 1250, 120);
  scatter(rng, nodes, 'flint', 10, 100, 400, 820, 1250, 130);
  scatter(rng, nodes, 'flint', 4, 1900, 600, 2350, 1500, 140);
  // Ember crystals only grow in the Ashen Ruins.
  scatter(rng, nodes, 'ember', 4, 300, 130, 900, 480, 120);
  // Ice holes along the river and the Frozen Lake.
  for (let i = 0; i < 5; i += 1) {
    nodes.push({
      type: 'fish', x: RIVER_X + 45 + rng.range(-14, 14),
      y: 480 + i * 220 + rng.range(-40, 40), hitsLeft: 1, maxHits: 1, cooldown: 0, wobble: rng.range(0, 6),
    });
  }
  // Decorative pines ringing the peak and the lake, too far to chop.
  const decor = [];
  for (let i = 0; i < 26; i += 1) {
    decor.push({ x: rng.range(950, 1450), y: rng.range(40, 330), s: rng.range(0.7, 1.2) });
  }
  for (let i = 0; i < 18; i += 1) {
    decor.push({ x: rng.range(1850, 2350), y: rng.range(60, 420), s: rng.range(0.7, 1.1) });
  }
  return { nodes, decor };
}

export function createPlayer() {
  return {
    x: PLACES.spawn.x, y: PLACES.spawn.y,
    hp: 100, hunger: 100, warmth: 100, stamina: 100,
    dir: 1, moving: false, walkPhase: 0,
    swing: 0, swingKind: '', attackCd: 0, hurtFlash: 0,
    moveTarget: null, actionTarget: null,
    inv: { wood: 0, stone: 0, berries: 0, herbs: 0, flint: 0, food: 0, shards: 0 },
    torch: false, axe: false, spear: false,
    bandages: 0, meals: 0, firekits: 0,
    stepT: 0,
  };
}

/** A fresh game state for a seed. The loop, the shots and the self-test all start here. */
export function createGame(seed) {
  const rng = createRandom(seed);
  const terrain = generateTerrain(rng);
  const state = {
    seed,
    rng,
    day: 1,
    clockMin: 360, // 06:00, dawn of Day 1
    weather: 'clear',
    rain: false,
    fog: 0,
    time: 0,
    phase: 'title',
    player: createPlayer(),
    nodes: terrain.nodes,
    decor: terrain.decor,
    fires: [],
    snares: [],
    wolves: [],
    deer: [
      { x: 980, y: 1150, hp: 2, dir: 1, wander: 0, tx: 980, ty: 1150, flee: 0 },
      { x: 1500, y: 900, hp: 2, dir: -1, wander: 0, tx: 1500, ty: 900, flee: 0 },
    ],
    trader: { x: PLACES.shrine.x, y: PLACES.shrine.y, present: false, shardStock: 3, line: '' },
    particles: [],
    floats: [],
    log: [],
    banner: '',
    bannerT: 0,
    beaconLit: false,
    beacon: { x: PLACES.beacon.x, y: PLACES.beacon.y },
    stats: { gathered: 0, crafted: 0, wolvesDriven: 0, daysSurvived: 0, fishCaught: 0 },
    score: 0,
    won: false,
    lost: false,
    deathCause: '',
    shake: 0,
    danger: 0, // 0..1, how close the nearest wolf is
    nightSpawned: 0, // which night's wolves are already out
    dawnDone: false,
    howled: false,
    groundCache: null,
  };
  state.objective = DAYS[0].tip;
  logLine(state, 'Wren wakes in the Meadow. Five days. One long night each.');
  logLine(state, 'Old Maren trades at the ruined shrine every dawn.');
  return state;
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#ffe9a8', t: 0 });
  if (state.floats.length > 24) state.floats.shift();
}

export function addParticles(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const v = state.rng.range(speed * 0.3, speed);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, life: state.rng.range(0.35, 0.7), color });
  }
  if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
}

export function dayName(state) {
  if (state.day > DAY_COUNT) return 'Day 6 — Dawn';
  return `Day ${state.day} — ${DAYS[state.day - 1].name}`;
}

export function isNight(state) {
  return state.clockMin >= DUSK_MIN || state.clockMin < DAWN_MIN;
}

export function daylightFactor(state) {
  const m = state.clockMin;
  if (m >= 480 && m < 1020) return 1; // 08:00-17:00 full day
  if (m >= 360 && m < 480) return (m - 360) / 120; // dawn ramp
  if (m >= 1020 && m < 1200) return 1 - (m - 1020) / 180; // dusk ramp
  return 0;
}

export function clockText(state) {
  const h = Math.floor(state.clockMin / 60) % 24;
  const m = Math.floor(state.clockMin % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function invTotal(state) {
  const inv = state.player.inv;
  return inv.wood + inv.stone + inv.berries + inv.herbs + inv.flint + inv.food + inv.shards;
}

export { BEACON_SHARDS };
