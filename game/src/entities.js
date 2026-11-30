// Wolves, deer and the trader Old Maren.
// One job: the living things that are not the player — how they move, hunt, flee and trade.

import { ALPHA_SPEED, WOLF_NAMES, WOLF_SPEED, WORLD_H, WORLD_W } from './config.js';
import { addFloat, addParticles, isNight, logLine } from './world.js';

/** At dusk, the night's pack pads in from the treeline. Night n brings n wolves; Night 5 brings the Alpha. */
export function spawnNightWolves(state) {
  const night = state.day;
  const count = night >= 5 ? 5 : night;
  const pack = [];
  for (let i = 0; i < count; i += 1) {
    const edge = state.rng.pick(['n', 'w', 'e']);
    let x = state.rng.range(200, WORLD_W - 200);
    let y = state.rng.range(200, WORLD_H - 200);
    if (edge === 'n') y = 120;
    else if (edge === 'w') x = 120;
    else x = WORLD_W - 120;
    const alpha = night >= 5 && i === 0;
    pack.push({
      x, y, hp: alpha ? 6 : 3, maxHp: alpha ? 6 : 3,
      alpha, name: alpha ? 'the Alpha' : WOLF_NAMES[i % 4],
      mode: 'stalk', biteCd: 0, howlT: state.rng.range(0, 3),
      dir: 1, anim: state.rng.range(0, 6), stuck: 0,
    });
  }
  state.wolves.push(...pack);
  state.nightSpawned = night;
  state.howled = false;
  return pack;
}

function fireAt(state, x, y, radius) {
  for (const f of state.fires) {
    if (Math.hypot(f.x - x, f.y - y) < radius + 70) return true;
  }
  return false;
}

function nearestFireDist(state, x, y) {
  let best = Infinity;
  for (const f of state.fires) best = Math.min(best, Math.hypot(f.x - x, f.y - y));
  return best;
}

/** One wolf's brain: stalk in the dark, chase when close, shy from firelight and torches. */
export function updateWolves(state, dt, sfx) {
  const p = state.player;
  const night = isNight(state);
  for (const w of state.wolves) {
    w.anim += dt * 6;
    w.biteCd = Math.max(0, w.biteCd - dt);
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const nearFire = nearestFireDist(state, w.x, w.y) < 150;
    const torchScare = p.torch && d < 170 && !w.alpha;
    if (w.mode === 'flee') {
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * WOLF_SPEED * 1.25 * dt;
      w.y += Math.sin(away) * WOLF_SPEED * 1.25 * dt;
      if (d > 520) w.gone = true;
      continue;
    }
    if (!night && state.phase === 'play') {
      // Dawn breaks the pack: they melt back into the treeline.
      w.mode = 'flee';
      continue;
    }
    if (nearFire || torchScare) {
      // Circle the light, snarling, waiting for it to die.
      const ang = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.5;
      const want = 185;
      const tx = p.x + Math.cos(ang) * want;
      const ty = p.y + Math.sin(ang) * want;
      w.x += (tx - w.x) * dt * 0.8;
      w.y += (ty - w.y) * dt * 0.8;
      w.mode = 'stalk';
    } else if (d < 420) {
      w.mode = 'chase';
      const ang = Math.atan2(p.y - w.y, p.x - w.x);
      const speed = w.alpha ? ALPHA_SPEED : WOLF_SPEED;
      w.x += Math.cos(ang) * speed * dt;
      w.y += Math.sin(ang) * speed * dt;
      w.dir = Math.cos(ang) >= 0 ? 1 : -1;
      if (d < 34 && w.biteCd <= 0) {
        w.biteCd = 1.2;
        p.hp -= w.alpha ? 12 : 8;
        p.hurtFlash = 0.5;
        state.shake = 7;
        addFloat(state, p.x, p.y - 34, w.alpha ? '-12' : '-8', '#ff6b5e');
        addParticles(state, p.x, p.y, '#c0392b', 10, 120);
        logLine(state, `${w.alpha ? 'The Alpha' : 'A wolf'} bites Wren!`);
        if (sfx) sfx.hurt();
      }
    } else {
      w.mode = 'stalk';
      // Drift toward the player, never quite in a hurry — until they are.
      const ang = Math.atan2(p.y - w.y, p.x - w.x);
      w.x += Math.cos(ang) * 55 * dt;
      w.y += Math.sin(ang) * 55 * dt;
      w.dir = Math.cos(ang) >= 0 ? 1 : -1;
      w.howlT -= dt;
      if (w.howlT <= 0 && !state.howled) {
        w.howlT = state.rng.range(6, 12);
        state.howled = true;
        logLine(state, `A howl rolls out of the dark — ${w.name} is hunting.`);
        if (sfx) sfx.howl();
      }
    }
    w.x = Math.max(30, Math.min(WORLD_W - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD_H - 30, w.y));
  }
  const before = state.wolves.length;
  state.wolves = state.wolves.filter((w) => !w.gone && w.hp > 0);
  const driven = before - state.wolves.length;
  if (driven > 0) state.stats.wolvesDriven += driven;
}

/** A wolf driven off by spear or firelight. Returns true when it fled. */
export function driveWolfOff(state, wolf) {
  wolf.mode = 'flee';
  wolf.hp = Math.max(wolf.hp, 1);
  addParticles(state, wolf.x, wolf.y, '#ffd166', 8, 100);
}

/** Deer wander the meadow, graze, and bolt when Wren gets close. A spear can bring one down. */
export function updateDeer(state, dt) {
  const p = state.player;
  for (const d of state.deer) {
    d.wander -= dt;
    const dp = Math.hypot(p.x - d.x, p.y - d.y);
    if (dp < 120 || d.flee > 0) {
      d.flee = Math.max(0, d.flee - dt);
      if (dp < 120) d.flee = 0.8;
      const ang = Math.atan2(d.y - p.y, d.x - p.x);
      d.x += Math.cos(ang) * 190 * dt;
      d.y += Math.sin(ang) * 190 * dt;
      d.dir = Math.cos(ang) >= 0 ? 1 : -1;
    } else if (d.wander <= 0) {
      d.wander = state.rng.range(2, 6);
      d.tx = Math.max(80, Math.min(WORLD_W - 80, d.x + state.rng.range(-220, 220)));
      d.ty = Math.max(80, Math.min(WORLD_H - 80, d.y + state.rng.range(-160, 160)));
    } else {
      const dd = Math.hypot(d.tx - d.x, d.ty - d.y);
      if (dd > 12) {
        d.x += ((d.tx - d.x) / dd) * 55 * dt;
        d.y += ((d.ty - d.y) / dd) * 55 * dt;
        d.dir = d.tx - d.x >= 0 ? 1 : -1;
      }
    }
    d.x = Math.max(40, Math.min(WORLD_W - 40, d.x));
    d.y = Math.max(40, Math.min(WORLD_H - 40, d.y));
  }
}

/** Maren arrives at the shrine each dawn and leaves at dusk. */
export function updateTrader(state, dt) {
  const t = state.trader;
  const dawn = state.clockMin >= 360 && state.clockMin < 1200;
  if (dawn && !t.present) {
    t.present = true;
    t.shardStock = 3;
    t.line = state.rng.pick([
      'Maren: The alpha hunts tonight, Wren.',
      'Maren: Wood for herbs, stone for flint. Fair is fair.',
      'Maren: The Beacon remembers every warden who lit it.',
    ]);
    if (state.phase === 'play') logLine(state, t.line);
  } else if (!dawn && t.present) {
    t.present = false;
    if (state.phase === 'play') logLine(state, 'Old Maren packs her cart and slips away into the dusk.');
  }
}

/** Is Wren close enough to Maren to trade? */
export function nearTrader(state) {
  return state.trader.present && Math.hypot(state.player.x - state.trader.x, state.player.y - state.trader.y) < 130;
}
