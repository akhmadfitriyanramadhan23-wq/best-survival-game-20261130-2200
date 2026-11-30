// Wren, the warden: movement, gathering, fighting and interacting.
// One job: turn input into what Wren does in the world.

import {
  ATTACK_RANGE, INTERACT_RANGE, NODE_DEFS, SPRINT_SPEED, WALK_SPEED, WORLD_H, WORLD_W,
} from './config.js';
import { addFloat, addParticles, isNight, logLine } from './world.js';
import { driveWolfOff, nearTrader } from './entities.js';

function nearestNode(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of state.nodes) {
    if (n.hitsLeft <= 0 && n.type !== 'fish') continue;
    if (n.type === 'fish' && n.cooldown > 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** What a click on the world means: gather, attack, talk, or walk there. */
export function clickWorld(state, wx, wy, sfx) {
  const p = state.player;
  // A wolf or deer under the cursor is a fight, not a walk.
  let target = null;
  let bestD = 60;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - wx, w.y - wy);
    if (d < bestD) { bestD = d; target = { kind: 'wolf', ref: w }; }
  }
  if (!target) {
    for (const d of state.deer) {
      const dd = Math.hypot(d.x - wx, d.y - wy);
      if (dd < 55) { target = { kind: 'deer', ref: d }; break; }
    }
  }
  if (target && p.spear) {
    p.actionTarget = target;
    p.moveTarget = { x: target.ref.x, y: target.ref.y };
    return;
  }
  if (target && !p.spear) {
    logLine(state, 'Wren needs a Spear to hunt. Craft one first.');
    return;
  }
  const node = nearestNode(state, wx, wy, 70);
  if (node) {
    p.actionTarget = { kind: 'node', ref: node };
    p.moveTarget = { x: node.x, y: node.y };
    return;
  }
  if (nearTrader(state) && Math.hypot(wx - state.trader.x, wy - state.trader.y) < 70) {
    p.moveTarget = { x: state.trader.x, y: state.trader.y };
    return;
  }
  if (Math.hypot(wx - state.beacon.x, wy - state.beacon.y) < 70) {
    p.actionTarget = { kind: 'beacon' };
    p.moveTarget = { x: state.beacon.x, y: state.beacon.y + 60 };
    return;
  }
  p.actionTarget = null;
  p.moveTarget = { x: wx, y: wy };
}

/** One swing of the axe (or bare hands) at a node. */
export function hitNode(state, node, sfx) {
  const p = state.player;
  const def = NODE_DEFS[node.type];
  if (!def) return;
  if (node.type === 'fish' && node.cooldown > 0) return; // the hole is still refilling
  if (node.hitsLeft <= 0) return;
  const fast = p.axe && def.chop;
  node.hitsLeft -= fast ? 2 : 1;
  p.stamina = Math.max(0, p.stamina - (def.chop ? 8 : 5));
  p.swing = 0.28;
  p.swingKind = def.chop ? 'chop' : 'pick';
  state.stats.gathered += 1;
  addParticles(state, node.x, node.y - 10, node.type === 'pine' ? '#7fae5a' : '#d8c49a', 8, 90);
  if (sfx) sfx.chop(def.chop);
  // Every hit yields something: a pine is 2 wood a chop, a bush is berries at once.
  const parts = [];
  for (const [key, amount] of Object.entries(def.yield)) {
    p.inv[key] = (p.inv[key] || 0) + amount;
    parts.push(`+${amount} ${key === 'shards' ? 'ember shard' : key}`);
  }
  addFloat(state, node.x, node.y - 30, parts.join('  '), '#ffe9a8');
  if (node.hitsLeft <= 0) {
    logLine(state, `Gathered ${parts.join(', ')} — the ${def.label.toLowerCase()} is spent.`);
    if (node.type === 'fish') {
      node.cooldown = def.cooldown;
      state.stats.fishCaught += 1;
      node.hitsLeft = 1; // the hole stays; it refills after its cooldown
    }
    if (sfx) sfx.pickup();
  } else {
    logLine(state, `Gathered ${parts.join(', ')} from the ${def.label.toLowerCase()}.`);
  }
}

/** One spear thrust at a wolf or a deer. */
export function attackTarget(state, target, sfx) {
  const p = state.player;
  if (p.attackCd > 0) return;
  p.attackCd = 0.45;
  p.swing = 0.3;
  p.swingKind = 'spear';
  p.stamina = Math.max(0, p.stamina - 10);
  const ref = target.ref;
  ref.hp -= 1;
  addParticles(state, ref.x, ref.y - 10, '#e8e8e8', 10, 130);
  if (sfx) sfx.swing();
  if (target.kind === 'wolf') {
    if (ref.hp <= 0) {
      ref.hp = 1;
      driveWolfOff(state, ref);
      addFloat(state, ref.x, ref.y - 30, 'Driven off!', '#ffd166');
      logLine(state, `${ref.alpha ? 'The Alpha' : 'A wolf'} is driven off into the dark.`);
      if (sfx) sfx.driveOff();
    } else {
      addFloat(state, ref.x, ref.y - 30, '-1', '#ff6b5e');
      ref.x += (ref.x - p.x) * 0.35;
      ref.y += (ref.y - p.y) * 0.35;
    }
  } else {
    if (ref.hp <= 0) {
      p.inv.food += 3;
      addFloat(state, ref.x, ref.y - 30, '+3 raw food', '#ffe9a8');
      logLine(state, 'Wren brings down the deer. +3 raw food.');
      state.deer = state.deer.filter((d) => d !== ref);
      if (sfx) sfx.pickup();
    } else {
      ref.flee = 1.2;
      addFloat(state, ref.x, ref.y - 30, '-1', '#ff6b5e');
    }
  }
}

/** E key: the beacon, Maren, or a campfire to feed. */
export function interact(state, sfx) {
  const p = state.player;
  const bd = Math.hypot(p.x - state.beacon.x, p.y - state.beacon.y);
  if (bd < 110) {
    tryLightBeacon(state, sfx);
    return;
  }
  if (nearTrader(state)) {
    logLine(state, state.trader.line || 'Maren: Wood for herbs, stone for flint. Fair is fair.');
    return;
  }
  for (const f of state.fires) {
    if (Math.hypot(p.x - f.x, p.y - f.y) < 100) {
      if (p.inv.wood > 0) {
        p.inv.wood -= 1;
        f.fuel = Math.min(100, f.fuel + 25);
        addFloat(state, f.x, f.y - 30, '+wood to fire', '#ffb347');
        logLine(state, 'Wren feeds the campfire. It burns brighter.');
        if (sfx) sfx.feedFire();
      } else {
        logLine(state, 'No wood to feed the fire. Chop a pine.');
      }
      return;
    }
  }
}

export function tryLightBeacon(state, sfx) {
  const p = state.player;
  if (state.beaconLit) {
    logLine(state, 'The Beacon already burns. Hold until dawn.');
    return;
  }
  if (!p.torch) {
    logLine(state, 'The Beacon needs a lit Torch. Craft one first.');
    return;
  }
  if (p.inv.shards < 3) {
    logLine(state, `The Beacon needs 3 Ember Shards (have ${p.inv.shards}). Search the Ashen Ruins.`);
    return;
  }
  p.inv.shards -= 3;
  state.beaconLit = true;
  state.banner = 'THE BEACON IS LIT';
  state.bannerT = 3;
  addParticles(state, state.beacon.x, state.beacon.y, '#ffb347', 40, 160);
  logLine(state, 'Fire climbs the Beacon! Now survive until dawn.');
  if (sfx) sfx.beacon();
}

/** Movement, stamina and the action the player is walking toward. */
export function updatePlayer(state, input, dt, sfx) {
  const p = state.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.stepT -= dt;

  const mv = input.moveVector();
  let tx = 0;
  let ty = 0;
  if (mv.x !== 0 || mv.y !== 0) {
    tx = mv.x;
    ty = mv.y;
    p.moveTarget = null;
  } else if (p.moveTarget) {
    const dx = p.moveTarget.x - p.x;
    const dy = p.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) {
      p.moveTarget = null;
    } else {
      tx = dx / d;
      ty = dy / d;
    }
  }

  // Arrived at an action target: do it.
  if (p.actionTarget && !p.moveTarget) {
    const t = p.actionTarget;
    if (t.kind === 'node') {
      const n = t.ref;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < INTERACT_RANGE) {
        if (p.swing <= 0) hitNode(state, n, sfx);
      } else {
        p.moveTarget = { x: n.x, y: n.y };
      }
      if (n.hitsLeft <= 0 && n.type !== 'fish') p.actionTarget = null;
    } else if (t.kind === 'wolf' || t.kind === 'deer') {
      const ref = t.ref;
      const d = Math.hypot(ref.x - p.x, ref.y - p.y);
      if (d < ATTACK_RANGE) {
        attackTarget(state, t, sfx);
        if (t.kind === 'wolf' && ref.mode === 'flee') p.actionTarget = null;
        if (t.kind === 'deer' && !state.deer.includes(ref)) p.actionTarget = null;
      } else {
        p.moveTarget = { x: ref.x, y: ref.y };
      }
    } else if (t.kind === 'beacon') {
      p.actionTarget = null;
      tryLightBeacon(state, sfx);
    }
  }

  const sprinting = (input.down.has('ShiftLeft') || input.down.has('ShiftRight') || input.down.has('Space')) && p.stamina > 1 && (tx !== 0 || ty !== 0);
  const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (sprinting) p.stamina = Math.max(0, p.stamina - 20 * dt);
  else p.stamina = Math.min(100, p.stamina + 12 * dt);

  if (tx !== 0 || ty !== 0) {
    p.x += tx * speed * dt;
    p.y += ty * speed * dt;
    p.moving = true;
    p.dir = tx !== 0 ? Math.sign(tx) : p.dir;
    p.walkPhase += dt * (sprinting ? 13 : 9);
    if (p.stepT <= 0) {
      p.stepT = sprinting ? 0.26 : 0.38;
      if (sfx) sfx.step(sprinting);
    }
  } else {
    p.moving = false;
  }
  p.x = Math.max(24, Math.min(WORLD_W - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD_H - 24, p.y));
}

/** Eat from the inventory. Berries and meals are food; bandages heal. */
export function eatItem(state, kind, sfx) {
  const p = state.player;
  if (kind === 'berries' && p.inv.berries > 0) {
    p.inv.berries -= 1;
    p.hunger = Math.min(100, p.hunger + 12);
    addFloat(state, p.x, p.y - 34, '+12 hunger', '#b6f09c');
    if (sfx) sfx.eat();
    return true;
  }
  if (kind === 'food' && p.inv.food > 0) {
    p.inv.food -= 1;
    p.hunger = Math.min(100, p.hunger + 15);
    addFloat(state, p.x, p.y - 34, '+15 hunger', '#b6f09c');
    if (sfx) sfx.eat();
    return true;
  }
  if (kind === 'meal' && p.meals > 0) {
    p.meals -= 1;
    p.hunger = Math.min(100, p.hunger + 45);
    p.hp = Math.min(100, p.hp + 10);
    addFloat(state, p.x, p.y - 34, '+45 hunger  +10 health', '#b6f09c');
    if (sfx) sfx.eat();
    return true;
  }
  if (kind === 'bandage' && p.bandages > 0) {
    p.bandages -= 1;
    p.hp = Math.min(100, p.hp + 30);
    addFloat(state, p.x, p.y - 34, '+30 health', '#b6f09c');
    if (sfx) sfx.eat();
    return true;
  }
  return false;
}
