// The four screenshot scenes behind ?shot=cover|gather|night|dawn.
// One job: stage a dense mid-action frame deterministically — set the day, the clock,
// the gear, the wolves and the fire directly, so the same seed always gives the same frame.

import { SCREEN_PLAY } from './render.js';
import { computeScore } from './systems.js';
import { logLine } from './world.js';

function stock(state, inv) {
  Object.assign(state.player.inv, inv);
}

function placeWolves(state, cx, cy, spots) {
  state.wolves = spots.map(([ang, dist, alpha], i) => ({
    x: cx + Math.cos(ang) * dist,
    y: cy + Math.sin(ang) * dist,
    hp: alpha ? 6 : 3, maxHp: alpha ? 6 : 3,
    alpha: !!alpha, name: alpha ? 'the Alpha' : ['Grey', 'Ash', 'Briar'][i % 3],
    mode: 'stalk', biteCd: 0, howlT: 5, dir: cx > 0 ? -1 : 1, anim: 1.2 + i, stuck: 0,
  }));
}

function lightFire(state, x, y, fuel) {
  state.fires = [{ x, y, fuel: fuel || 80, crackle: 0.3 }];
}

function setLog(state, lines) {
  state.log = [];
  for (const line of lines) logLine(state, line);
}

/** Stage `state` (fresh from createGame) into the named scene; returns the screen to draw. */
export function stageShot(name, state) {
  const p = state.player;
  state.phase = 'play';
  state.time = 42; // mid-sway, so pines and flames are caught mid-motion
  if (name === 'gather') {
    state.day = 2;
    state.clockMin = 720; // noon
    state.weather = 'clear';
    state.rain = false;
    state.objective = 'Day 2 — Pinewood: craft a Torch and a Stone Axe. Flint hides among the pines.';
    // Stand Wren beside a pine near the river, mid-chop, with a deer and berries close by.
    let pine = state.nodes.find((n) => n.type === 'pine' && n.x > 1500 && n.y > 800 && n.y < 1150);
    if (!pine) pine = state.nodes.find((n) => n.type === 'pine');
    p.x = pine.x - 46;
    p.y = pine.y + 30;
    p.actionTarget = { kind: 'node', ref: pine };
    p.swing = 0.2;
    p.swingKind = 'chop';
    p.axe = true;
    p.spear = false;
    p.torch = false;
    stock(state, { wood: 14, stone: 8, berries: 6, herbs: 4, flint: 2, food: 3, shards: 0 });
    p.hunger = 78;
    p.warmth = 100;
    state.deer[0].x = pine.x + 90;
    state.deer[0].y = pine.y + 70;
    state.deer[0].tx = pine.x + 90;
    state.deer[0].ty = pine.y + 70;
    setLog(state, [
      'Chopped a pine. +2 wood.',
      'A deer grazes by the river — spear or no spear, it watches Wren.',
      'Berry bush nearby: +3 berries.',
      'Old Maren trades at the ruined shrine every dawn.',
    ]);
    state.banner = '';
    state.bannerT = 0;
    state.stats.daysSurvived = 1;
    state.stats.wolvesDriven = 0;
    state.stats.crafted = 1;
  } else if (name === 'night') {
    state.day = 4;
    state.clockMin = 1320; // 22:00, deep night
    state.weather = 'clear';
    state.rain = false;
    state.objective = 'Survive Night 4 — the pack hunts in force. Keep the fire fed.';
    p.x = 1200;
    p.y = 1000;
    p.hp = 62;
    p.hunger = 22;
    p.warmth = 58;
    p.torch = true;
    p.spear = true;
    p.axe = true;
    stock(state, { wood: 6, stone: 4, berries: 2, herbs: 3, flint: 1, food: 1, shards: 2 });
    p.bandages = 1;
    p.meals = 1;
    lightFire(state, 1245, 1040, 55);
    placeWolves(state, 1200, 1000, [[-0.6, 150, false], [0.9, 170, false], [2.4, 190, false], [3.6, 140, true]]);
    state.wolves[0].mode = 'chase';
    state.wolves[3].mode = 'chase';
    state.snares = [{ x: 1080, y: 920, caught: true, sprung: true }];
    state.danger = 0.7;
    setLog(state, [
      'The Alpha is hunting tonight.',
      'A wolf bites Wren! -12',
      'The snare caught a rabbit overnight! +2 raw food.',
      'The campfire burns low — feed it wood (E).',
      'Hunger is low. Eat berries or a cooked meal.',
    ]);
    state.banner = 'NIGHT 4';
    state.bannerT = 2.4;
    state.stats.daysSurvived = 3;
    state.stats.wolvesDriven = 5;
    state.stats.crafted = 4;
  } else if (name === 'dawn') {
    state.day = 6;
    state.clockMin = 390; // 06:30, dawn of Day 6
    state.weather = 'clear';
    state.rain = false;
    state.fog = 0.5;
    state.objective = 'The Beacon is lit. Dawn breaks over Ember Peak.';
    state.beaconLit = true;
    p.x = 1200;
    p.y = 300;
    p.hp = 74;
    p.hunger = 61;
    p.warmth = 88;
    p.torch = true;
    p.spear = true;
    p.axe = true;
    stock(state, { wood: 9, stone: 5, berries: 4, herbs: 2, flint: 1, food: 2, shards: 0 });
    p.bandages = 1;
    p.meals = 2;
    state.trader.present = true;
    state.trader.x = 1300;
    state.trader.y = 340;
    state.trader.line = 'Maren: You did it, Wren. The Long Night ends.';
    state.deer[0].x = 1080;
    state.deer[0].y = 380;
    state.deer[0].tx = 1080;
    state.deer[0].ty = 380;
    setLog(state, [
      'Fire climbs the Beacon! Now survive until dawn.',
      'Maren: You did it, Wren. The Long Night ends.',
      'Dawn breaks over Ember Peak. The Beacon burns.',
      'Wren survived all five nights.',
    ]);
    state.banner = 'THE LONG NIGHT ENDS';
    state.bannerT = 3;
    state.stats.daysSurvived = 5;
    state.stats.wolvesDriven = 8;
    state.stats.crafted = 6;
  } else {
    // cover: Day 3, dusk, rain starting, campfire burning, three wolves at the firelight's edge.
    state.day = 3;
    state.clockMin = 1180; // 19:40, dusk
    state.weather = 'rain';
    state.rain = true;
    state.objective = 'Survive Night 3 — the pack is circling. Keep the fire fed.';
    p.x = 1200;
    p.y = 900;
    p.hp = 84;
    p.hunger = 64;
    p.warmth = 71;
    p.torch = true;
    p.spear = true;
    p.axe = true;
    stock(state, { wood: 18, stone: 10, berries: 5, herbs: 6, flint: 3, food: 4, shards: 1 });
    p.bandages = 1;
    p.meals = 1;
    p.firekits = 1;
    lightFire(state, 1248, 946, 72);
    placeWolves(state, 1200, 900, [[-0.9, 210, false], [1.2, 230, false], [2.8, 200, false]]);
    state.danger = 0.45;
    setLog(state, [
      'Rain begins to fall. The fire will burn faster.',
      'A howl rolls out of the dark — Grey is hunting.',
      'Crafted Spear — click a wolf to strike it.',
      'Old Maren trades at the ruined shrine every dawn.',
      'The pack circles the firelight, waiting.',
    ]);
    state.banner = 'NIGHT 3';
    state.bannerT = 2.6;
    state.stats.daysSurvived = 2;
    state.stats.wolvesDriven = 3;
    state.stats.crafted = 4;
  }
  state.score = computeScore(state);
  return { screen: SCREEN_PLAY };
}
