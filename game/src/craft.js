// Crafting and trading: spend one resource to save another.
// One job: the recipes, their costs, and whether Wren can afford them.

import { RECIPES, TRADES } from './config.js';
import { addFloat, logLine } from './world.js';

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([key, amount]) => (inv[key] || 0) >= amount);
}

export function payCost(inv, cost) {
  for (const [key, amount] of Object.entries(cost)) inv[key] -= amount;
}

export function craft(state, recipeId, sfx) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  const p = state.player;
  if (!canAfford(p.inv, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([key, amount]) => (p.inv[key] || 0) < amount)
      .map(([key, amount]) => `${amount - (p.inv[key] || 0)} more ${key}`)
      .join(', ');
    logLine(state, `Cannot craft ${recipe.name}: need ${missing}.`);
    return false;
  }
  if (recipe.id === 'meal') {
    const nearFire = state.fires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 160);
    if (!nearFire) {
      logLine(state, 'A Cooked Meal needs a campfire nearby.');
      return false;
    }
  }
  payCost(p.inv, recipe.cost);
  state.stats.crafted += 1;
  if (recipe.id === 'torch') p.torch = true;
  else if (recipe.id === 'axe') p.axe = true;
  else if (recipe.id === 'spear') p.spear = true;
  else if (recipe.id === 'snare') placeSnare(state);
  else if (recipe.id === 'bandage') p.bandages += 1;
  else if (recipe.id === 'meal') p.meals += 1;
  else if (recipe.id === 'firekit') p.firekits += 1;
  addFloat(state, p.x, p.y - 36, `Crafted ${recipe.name}!`, '#ffd166');
  logLine(state, `Crafted ${recipe.name} — ${recipe.desc}`);
  if (sfx) sfx.craft();
  return true;
}

/** A snare goes down by the treeline, where rabbits run. */
export function placeSnare(state) {
  const p = state.player;
  const angle = state.rng.range(0, Math.PI * 2);
  state.snares.push({
    x: Math.max(60, Math.min(2340, p.x + Math.cos(angle) * 120)),
    y: Math.max(60, Math.min(1540, p.y + Math.sin(angle) * 120)),
    caught: false, sprung: false,
  });
}

/** F sets down a campfire kit, if Wren carries one. */
export function placeCampfire(state, sfx) {
  const p = state.player;
  if (p.firekits <= 0) {
    logLine(state, 'No Campfire Kit. Craft one first (key 7: 3 wood, 2 stone).');
    return false;
  }
  p.firekits -= 1;
  state.fires.push({ x: p.x + 40 * p.dir, y: p.y + 26, fuel: 50, crackle: 0 });
  addFloat(state, p.x, p.y - 36, 'Campfire lit!', '#ffb347');
  logLine(state, 'A campfire catches. The dark pulls back a little.');
  if (sfx) sfx.fire();
  return true;
}

/** One of Maren's trades, if Wren can pay and she still has stock. */
export function trade(state, tradeId, sfx) {
  const deal = TRADES.find((t) => t.id === tradeId);
  if (!deal) return false;
  const p = state.player;
  if (deal.daily && state.trader.shardStock <= 0) {
    logLine(state, 'Maren: No more ember shards today, Wren.');
    return false;
  }
  if (!canAfford(p.inv, deal.give)) {
    logLine(state, `Maren: ${deal.label}, and you are short.`);
    return false;
  }
  payCost(p.inv, deal.give);
  for (const [key, amount] of Object.entries(deal.get)) p.inv[key] = (p.inv[key] || 0) + amount;
  if (deal.daily) state.trader.shardStock -= 1;
  addFloat(state, p.x, p.y - 36, `Traded: ${deal.label}`, '#d8b4fe');
  logLine(state, `Maren trades: ${deal.label}.`);
  if (sfx) sfx.trade();
  return true;
}
