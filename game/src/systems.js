// The clock, the weather, the body's needs and the fire's hunger.
// One job: advance the world one fixed step — time, needs, fire, snares, day changes, win and loss.

import { DAYS, DAY_COUNT, DAY_SECONDS, DUSK_MIN, FIRE_BURN_DAY, FIRE_BURN_NIGHT, NODE_DEFS } from './config.js';
import { daylightFactor, isNight, logLine } from './world.js';
import { spawnNightWolves, updateDeer, updateTrader, updateWolves } from './entities.js';

const MIN_PER_SECOND = 1440 / DAY_SECONDS;

function startDay(state, day, sfx) {
  state.day = day;
  state.objective = DAYS[day - 1].tip;
  state.banner = `DAY ${day} — ${DAYS[day - 1].name.toUpperCase()}`;
  state.bannerT = 3.2;
  state.nightSpawned = 0;
  state.dawnDone = true;
  // Berries, herbs and fish come back with the morning.
  for (const n of state.nodes) {
    if ((n.type === 'berry' || n.type === 'herb') && n.hitsLeft <= 0) n.hitsLeft = NODE_DEFS[n.type].hits;
    if (n.type === 'fish') n.cooldown = 0;
  }
  // A snare left out overnight may have caught a rabbit.
  for (const s of state.snares) {
    if (!s.caught && state.rng.chance(0.6)) {
      s.caught = true;
      state.player.inv.food += 2;
      logLine(state, 'The snare caught a rabbit overnight! +2 raw food.');
    }
  }
  state.snares = state.snares.filter((s) => !s.caught);
  if (sfx) sfx.dawn();
}

function startNight(state, sfx) {
  logLine(state, `Night ${state.day} falls. Something howls, far off.`);
  state.banner = `NIGHT ${state.day}`;
  state.bannerT = 2.6;
  if (sfx) sfx.dusk();
}

function checkWinLose(state, sfx) {
  const p = state.player;
  if (p.hp <= 0 && !state.lost) {
    p.hp = 0;
    state.lost = true;
    state.phase = 'over';
    state.deathCause = p.hunger <= 0 ? 'Hunger took Wren on the cold ground.'
      : p.warmth <= 0 ? 'The cold took Wren before the fire could.'
      : 'The wolves took Wren in the dark.';
    logLine(state, state.deathCause);
    if (sfx) sfx.gameOver();
    return;
  }
  // Dawn of Day 6 with the Beacon lit: the Long Night ends.
  if (state.day > DAY_COUNT && state.beaconLit && !state.won) {
    state.won = true;
    state.phase = 'win';
    state.score = computeScore(state);
    if (sfx) sfx.win();
    return;
  }
  // Dawn of Day 6 without the Beacon: one last morning to light it.
  if (state.day > DAY_COUNT && !state.beaconLit && state.clockMin >= 720 && !state.won) {
    state.lost = true;
    state.phase = 'over';
    state.deathCause = 'Dawn came, and the Beacon stayed dark. Embervale forgets another warden.';
    if (sfx) sfx.gameOver();
  }
}

export function computeScore(state) {
  const inv = state.player.inv;
  const banked = inv.wood + inv.stone + inv.berries + inv.herbs + inv.flint + inv.food + inv.shards * 5;
  return state.stats.daysSurvived * 100 + banked + state.stats.wolvesDriven * 25 + state.stats.crafted * 10;
}

/** Advance the world `dt` seconds. Called from the fixed-step loop only. */
export function tickSystems(state, dt, sfx) {
  const p = state.player;
  state.time += dt;
  const wasNight = isNight(state);
  const prevMin = state.clockMin;
  state.clockMin += MIN_PER_SECOND * dt;
  if (state.clockMin >= 1440) {
    state.clockMin -= 1440;
    if (state.day <= DAY_COUNT) {
      state.stats.daysSurvived += 1;
      startDay(state, state.day + 1, sfx);
    } else {
      state.day += 1; // past Day 6 noon the run is already over
    }
  }
  const nowNight = isNight(state);
  if (!wasNight && nowNight && state.nightSpawned !== state.day) {
    startNight(state, sfx);
    spawnNightWolves(state);
  }

  // Weather: rain comes and goes; fog hangs over the dawn.
  state.fog = state.clockMin >= 300 && state.clockMin < 450 ? 0.5 : 0;
  if (state.rng.chance(dt * 0.01)) {
    state.rain = !state.rain;
    state.weather = state.rain ? 'rain' : 'clear';
    if (state.rain) logLine(state, 'Rain begins to fall. The fire will burn faster.');
  }

  // Needs: hunger always drains; warmth drains in the night and the rain; health follows.
  p.hunger = Math.max(0, p.hunger - dt * 0.32);
  const nearFire = state.fires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 150);
  if (nowNight) {
    p.warmth -= dt * (nearFire ? -14 : state.rain ? 2.4 : 1.4);
  } else {
    p.warmth += dt * (nearFire ? 16 : 4);
  }
  if (p.torch && nowNight) p.warmth += dt * 3;
  p.warmth = Math.max(0, Math.min(100, p.warmth));
  if (p.hunger <= 0) p.hp -= dt * 2;
  if (p.warmth <= 0) p.hp -= dt * 2;
  p.hp = Math.max(0, Math.min(100, p.hp));

  // Campfires burn wood. A fire out of fuel dies.
  for (const f of state.fires) {
    const burnRate = nowNight ? 100 / FIRE_BURN_NIGHT : 100 / FIRE_BURN_DAY;
    f.fuel -= burnRate * dt * (state.rain ? 1.5 : 1);
    f.crackle -= dt;
    if (f.crackle <= 0) {
      f.crackle = state.rng.range(0.2, 0.9);
      if (sfx && Math.hypot(f.x - p.x, f.y - p.y) < 320) sfx.crackle();
    }
  }
  state.fires = state.fires.filter((f) => f.fuel > 0);
  if (state.fires.length === 0 && prevMin < 1200 && state.clockMin >= 1200) {
    // fires dying right at dusk is a story the log tells once
  }

  // Fish holes refill after their cooldown.
  for (const n of state.nodes) {
    if (n.type === 'fish' && n.cooldown > 0) {
      n.cooldown -= dt;
      if (n.cooldown <= 0) n.hitsLeft = 1;
    }
  }

  // Danger: how close the nearest wolf is, for the red edge pulse.
  let nearest = Infinity;
  for (const w of state.wolves) nearest = Math.min(nearest, Math.hypot(w.x - p.x, w.y - p.y));
  state.danger = nearest === Infinity ? 0 : Math.max(0, 1 - nearest / 320);
  state.shake = Math.max(0, state.shake - dt * 22);

  updateWolves(state, dt, sfx);
  updateDeer(state, dt);
  updateTrader(state, dt);

  // Particles and floating text age out.
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const fl of state.floats) {
    fl.t += dt;
    fl.y -= 34 * dt;
  }
  state.floats = state.floats.filter((fl) => fl.t < 1.1);
  state.bannerT = Math.max(0, state.bannerT - dt);

  state.score = computeScore(state);
  checkWinLose(state, sfx);
}
