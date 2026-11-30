[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/akhmadfitriyanramadhan23-wq/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/akhmadfitriyanramadhan23-wq/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Embervale — Survive the Long Night

**Wren, warden of Embervale, has five days to light the Beacon at Ember Peak — or the Long Night keeps her.**

A complete, original top-down 2D survival game in vanilla JavaScript and canvas. No libraries, no network, no build step: open `game/index.html` from any static server and play. All art is drawn in code; all sound is synthesized with WebAudio.

## What to play

Five days, five named places, one valley:

| Day | Place | The work |
|-----|-------|----------|
| 1 | Meadow | Gather wood and stone. Build a campfire before dark. |
| 2 | Pinewood | Craft a Torch and a Stone Axe. Flint hides among the pines. |
| 3 | Ashen Ruins | Search the ruins for Ember Shards (3 needed for the Beacon). |
| 4 | Frozen Lake | Fish the ice holes. Stock food for the last night. |
| 5 | Ember Peak | Reach the Beacon. Light it with a Torch + 3 Ember Shards. |
| 6 | Dawn | If the Beacon burns at dawn, the Long Night ends — you win. |

Lose when health hits zero: starved, frozen, or taken by wolves.

## Systems (all of them talk to each other)

- **Gathering** — chop pines (2 wood a swing, 3 swings a tree), mine boulders, pick berries and herbs, chip flint, fish ice holes, crack Ember Crystals. Berries, herbs and fish regrow each dawn.
- **Crafting (keys 1–7)** — Torch (2 wood + 1 flint), Stone Axe (2 wood + 2 stone, chops twice as fast), Spear (2 wood + 1 stone + 1 flint), Snare (2 wood + 1 herb, may catch a rabbit overnight), Bandage (2 herbs, +30 health), Cooked Meal (1 raw food, needs a campfire nearby, +45 hunger), Campfire Kit (3 wood + 2 stone, set down with F). A campfire burns 1 wood per ~25 s at night — feed it with E or it dies.
- **Needs** — health, hunger (berries +12, raw food +15, cooked meal +45), warmth (drains at night and faster in rain; campfires and torches restore it), stamina (sprint, chop and spear-thrusts spend it).
- **Day, night and weather** — a full cycle is 120 s; dawn 06:00, dusk 20:00. Rain makes fires burn 1.5× faster and warmth drain faster; fog hangs over the dawn.
- **Threats** — wolves pad in at dusk: Night 1 brings 1 wolf, Night 5 brings the Alpha + 4. They chase in the dark, circle firelight, and flee a spear. A deer grazes the meadow (spear it for +3 raw food). Old Maren the trader appears at the ruined shrine every dawn: 3 wood → 1 herb, 3 stone → 1 flint, 2 wood → 1 ember shard (3 a day).
- **Score** — 100 per day survived + banked resources + 25 per wolf driven off + 10 per item crafted.

## Controls

- **WASD / arrows** — move · **Shift or Space** — sprint · **Mouse click** — walk there, or gather / attack what you click · **E** — interact (Beacon, Maren, feed the fire) · **F** — set down a campfire kit · **1–7** — craft · **Click the HUD** — craft, trade, or eat berries / food / bandages / meals · **P** — pause · **M** — mute.

## Feel

Hits and pickups read instantly (flash, particles, floating `+2 wood`), the camera leans toward the mouse so danger shows before it arrives, wolf howls and a red edge-pulse warn of the pack, and day-night lighting cuts firelight holes out of the dark. Footsteps, chops, growls, fire crackle, dawn chimes and a quiet ambient pad are all synthesized live.

## Screenshots

- `1-cover.jpg` — Day 3 dusk: campfire burning, Wren with spear and torch, three wolves circling the firelight, rain starting.
- `2-gather.jpg` — Day 2 noon: chopping a pine by the river, a deer nearby, berries in hand.
- `3-night.jpg` — Night 4: the pack attacks in torchlight, a snare holding a rabbit, health at 62%.
- `4-dawn.jpg` — Day 6 dawn: the Beacon lit at Ember Peak, Maren nearby, the Long Night ends.

Each is staged deterministically from the game's own code (`?shot=cover|gather|night|dawn&seed=1`).

## How to run

```
node serve.ts            # serves game/ on http://localhost:8080
```

Play in desktop Chrome. A logic self-test runs at `?test=1` (gather, craft, trade, wolf spawns, day advance, fire burn, win and loss paths — 15 checks, all must pass). No network requests, no cookies, no service worker.

## Source layout

| File | Job |
|------|-----|
| `game/src/config.js` | every number and name the modules agree on |
| `game/src/random.js` | seeded RNG, so a seed rebuilds the same valley |
| `game/src/input.js` | keyboard and mouse, translated to canvas coordinates |
| `game/src/world.js` | terrain generation and the fresh game state |
| `game/src/entities.js` | wolves, deer and the trader Maren |
| `game/src/player.js` | Wren: movement, gathering, fighting, interacting |
| `game/src/craft.js` | crafting recipes and Maren's trades |
| `game/src/systems.js` | clock, weather, needs, fire, day changes, win/loss |
| `game/src/render.js` | world, light, weather, HUD panel and screens |
| `game/src/audio.js` | WebAudio synth cues and the ambient pad |
| `game/src/shots.js` | the four deterministic screenshot stagings |
| `game/src/test.js` | headless logic self-test (`?test=1`) |
| `game/src/main.js` | boot, the fixed-step loop, screens |

---

<sub>Entered on [make.fun](https://make.fun/?ref=yd8r37m9&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
