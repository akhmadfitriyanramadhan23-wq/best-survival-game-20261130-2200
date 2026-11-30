// Headless logic self-test, run by ?test=1. No rendering, no sound: a silent stub sfx
// stands in for the audio module, and each check drives the real game functions.
// One job: prove gather, craft, trade, wolves, day advance, fire, win and loss all work.

import { NODE_DEFS } from './config.js';
import { createGame } from './world.js';
import { hitNode, tryLightBeacon } from './player.js';
import { craft, placeCampfire, trade } from './craft.js';
import { spawnNightWolves } from './entities.js';
import { tickSystems } from './systems.js';

const silent = new Proxy({}, { get: () => () => {} });

function check(name, fn) {
  try {
    const detail = fn();
    if (detail === true || detail === undefined) return { ok: true, name };
    return { ok: false, name, detail: String(detail) };
  } catch (err) {
    return { ok: false, name, detail: String(err && err.message ? err.message : err) };
  }
}

export function runSelfTest() {
  const results = [];

  results.push(check('gather pine yields wood', () => {
    const s = createGame(1);
    const pine = s.nodes.find((n) => n.type === 'pine');
    if (!pine) return 'no pine node';
    const before = s.player.inv.wood;
    hitNode(s, pine, silent);
    hitNode(s, pine, silent);
    hitNode(s, pine, silent);
    return s.player.inv.wood === before + 6 ? true : `wood ${before} -> ${s.player.inv.wood}, want +6`;
  }));

  results.push(check('gather berry yields berries', () => {
    const s = createGame(1);
    const bush = s.nodes.find((n) => n.type === 'berry');
    hitNode(s, bush, silent);
    return s.player.inv.berries === 3 ? true : `berries ${s.player.inv.berries}`;
  }));

  results.push(check('craft torch spends cost and grants torch', () => {
    const s = createGame(1);
    s.player.inv.wood = 2;
    s.player.inv.flint = 1;
    const ok = craft(s, 'torch', silent);
    return ok && s.player.torch && s.player.inv.wood === 0 && s.player.inv.flint === 0
      ? true : `ok=${ok} torch=${s.player.torch} wood=${s.player.inv.wood}`;
  }));

  results.push(check('craft fails when too poor', () => {
    const s = createGame(1);
    const ok = craft(s, 'spear', silent);
    return !ok && !s.player.spear ? true : 'crafted without resources';
  }));

  results.push(check('campfire kit places a fire', () => {
    const s = createGame(1);
    s.player.inv.wood = 3;
    s.player.inv.stone = 2;
    craft(s, 'firekit', silent);
    const ok = placeCampfire(s, silent);
    return ok && s.fires.length === 1 ? true : `ok=${ok} fires=${s.fires.length}`;
  }));

  results.push(check('trade wood for herb with Maren', () => {
    const s = createGame(1);
    s.player.inv.wood = 3;
    const ok = trade(s, 't_herb', silent);
    return ok && s.player.inv.herbs === 1 && s.player.inv.wood === 0 ? true : `ok=${ok}`;
  }));

  results.push(check('night 1 spawns 1 wolf, night 5 spawns alpha + 4', () => {
    const s = createGame(1);
    s.day = 1;
    spawnNightWolves(s);
    if (s.wolves.length !== 1) return `night 1: ${s.wolves.length} wolves`;
    s.wolves = [];
    s.day = 5;
    spawnNightWolves(s);
    if (s.wolves.length !== 5) return `night 5: ${s.wolves.length} wolves`;
    if (!s.wolves.some((w) => w.alpha)) return 'no alpha on night 5';
    return true;
  }));

  results.push(check('clock crosses midnight into the next day', () => {
    const s = createGame(1);
    s.phase = 'play';
    s.clockMin = 1439;
    s.day = 1;
    tickSystems(s, 2, silent);
    return s.day === 2 && s.stats.daysSurvived === 1 ? true : `day=${s.day} survived=${s.stats.daysSurvived}`;
  }));

  results.push(check('campfire fuel burns down', () => {
    const s = createGame(1);
    s.phase = 'play';
    s.fires = [{ x: 1200, y: 1300, fuel: 50, crackle: 0 }];
    s.clockMin = 720; // midday
    tickSystems(s, 10, silent);
    return s.fires.length === 1 && s.fires[0].fuel < 50 ? true : `fuel=${s.fires[0] && s.fires[0].fuel}`;
  }));

  results.push(check('hunger drains and health follows at zero', () => {
    const s = createGame(1);
    s.phase = 'play';
    s.player.hunger = 0;
    s.player.hp = 50;
    s.clockMin = 720;
    tickSystems(s, 5, silent);
    return s.player.hp < 50 ? true : `hp=${s.player.hp}`;
  }));

  results.push(check('beacon refuses without torch and shards', () => {
    const s = createGame(1);
    tryLightBeacon(s, silent);
    return !s.beaconLit ? true : 'lit without requirements';
  }));

  results.push(check('beacon lights with torch + 3 shards', () => {
    const s = createGame(1);
    s.player.torch = true;
    s.player.inv.shards = 3;
    tryLightBeacon(s, silent);
    return s.beaconLit && s.player.inv.shards === 0 ? true : `lit=${s.beaconLit}`;
  }));

  results.push(check('win path: beacon lit, dawn of day 6', () => {
    const s = createGame(1);
    s.phase = 'play';
    s.day = 6;
    s.clockMin = 360;
    s.beaconLit = true;
    tickSystems(s, 1, silent);
    return s.won && s.phase === 'win' ? true : `won=${s.won} phase=${s.phase}`;
  }));

  results.push(check('lose path: health reaches zero', () => {
    const s = createGame(1);
    s.phase = 'play';
    s.player.hp = 1;
    s.player.hunger = 0;
    s.clockMin = 720;
    tickSystems(s, 5, silent);
    return s.lost && s.phase === 'over' ? true : `lost=${s.lost} phase=${s.phase}`;
  }));

  results.push(check('node defs cover every node type', () => {
    const s = createGame(1);
    for (const n of s.nodes) {
      if (!NODE_DEFS[n.type]) return `no def for ${n.type}`;
      if (n.hitsLeft <= 0) return `${n.type} starts empty`;
    }
    return true;
  }));

  return results;
}
