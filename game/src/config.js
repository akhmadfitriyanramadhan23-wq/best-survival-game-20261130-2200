// Embervale: Survive the Long Night — shared constants.
// One job: every number and name the other modules agree on.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_X = 960; // the world viewport is 0..960, the HUD panel is 960..1280
export const WORLD_W = 2400;
export const WORLD_H = 1600;

// A full day-night cycle lasts this long in real seconds. Dawn is 06:00, dusk 20:00.
export const DAY_SECONDS = 120;
export const DAWN_MIN = 360;
export const DUSK_MIN = 1200;
export const DAY_COUNT = 5;

export const DAYS = [
  { n: 1, name: 'Meadow', zone: 'the Meadow', tip: 'Gather wood and stone. Build a campfire before dark.' },
  { n: 2, name: 'Pinewood', zone: 'the Pinewood', tip: 'Craft a Torch and a Stone Axe. Flint hides among the pines.' },
  { n: 3, name: 'Ashen Ruins', zone: 'the Ashen Ruins', tip: 'Search the ruins for Ember Shards. The old stones remember fire.' },
  { n: 4, name: 'Frozen Lake', zone: 'the Frozen Lake', tip: 'Fish the ice holes. Stock food for the last night.' },
  { n: 5, name: 'Ember Peak', zone: 'Ember Peak', tip: 'Reach the Beacon. Light it with a Torch and 3 Ember Shards.' },
];

export const WALK_SPEED = 175;
export const SPRINT_SPEED = 265;
export const WOLF_SPEED = 158;
export const ALPHA_SPEED = 172;
export const INTERACT_RANGE = 110;
export const ATTACK_RANGE = 105;

// Gathering: how many hits a node takes and what each hit yields.
export const NODE_DEFS = {
  pine: { label: 'Pine', hits: 3, yield: { wood: 2 }, chop: true },
  stone: { label: 'Boulder', hits: 3, yield: { stone: 2 }, chop: true },
  berry: { label: 'Berry Bush', hits: 1, yield: { berries: 3 }, chop: false },
  herb: { label: 'Herbs', hits: 1, yield: { herbs: 2 }, chop: false },
  flint: { label: 'Flint', hits: 2, yield: { flint: 1 }, chop: true },
  ember: { label: 'Ember Crystal', hits: 2, yield: { shards: 1 }, chop: true },
  fish: { label: 'Ice Hole', hits: 1, yield: { food: 1 }, chop: false, cooldown: 6 },
};

// Crafting recipes, hotkeys 1-7, in HUD order.
export const RECIPES = [
  { id: 'torch', key: '1', name: 'Torch', cost: { wood: 2, flint: 1 }, desc: 'Light in the dark. Wolves keep their distance.' },
  { id: 'axe', key: '2', name: 'Stone Axe', cost: { wood: 2, stone: 2 }, desc: 'Chop pines and boulders twice as fast.' },
  { id: 'spear', key: '3', name: 'Spear', cost: { wood: 2, stone: 1, flint: 1 }, desc: 'Click a wolf or deer to strike it.' },
  { id: 'snare', key: '4', name: 'Snare', cost: { wood: 2, herb: 1 }, desc: 'Set by the treeline. May catch a rabbit overnight.' },
  { id: 'bandage', key: '5', name: 'Bandage', cost: { herbs: 2 }, desc: 'Click in inventory to heal +30 health.' },
  { id: 'meal', key: '6', name: 'Cooked Meal', cost: { food: 1 }, desc: 'Needs a campfire nearby. +45 hunger, +10 health.' },
  { id: 'firekit', key: '7', name: 'Campfire Kit', cost: { wood: 3, stone: 2 }, desc: 'Press F to set it down. Burns wood to hold the night.' },
];

// Maren's trades, one click each, only while she is at the shrine.
export const TRADES = [
  { id: 't_herb', give: { wood: 3 }, get: { herbs: 1 }, label: '3 wood → 1 herb' },
  { id: 't_flint', give: { stone: 3 }, get: { flint: 1 }, label: '3 stone → 1 flint' },
  { id: 't_shard', give: { wood: 2 }, get: { shards: 1 }, label: '2 wood → 1 ember shard', daily: 3 },
];

export const BEACON_SHARDS = 3;
export const FIRE_FUEL_PER_WOOD = 25;
export const FIRE_BURN_NIGHT = 25; // seconds of burn per 1 wood at night
export const FIRE_BURN_DAY = 40;

export const MAREN_LINES = [
  'Maren: The alpha hunts tonight, Wren.',
  'Maren: Wood for herbs, stone for flint. Fair is fair.',
  'Maren: The Beacon remembers every warden who lit it.',
  'Maren: Wolves fear fire more than they fear you.',
  'Maren: Eat before the cold eats you.',
];

export const WOLF_NAMES = ['Grey', 'Ash', 'Briar', 'Fen', 'the Alpha'];
