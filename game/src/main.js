// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints what is there. The game moves between five screens: title, play,
// paused, game over and victory.
//
// ?seed=N fixes the world. ?shot=cover|gather|night|dawn (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// ?test=1 runs the logic self-test and writes PASS/FAIL into the page instead of playing.
import { HUD_X, RECIPES, VIEW_H } from './config.js';
import { createRandom } from './random.js';
import { createGame } from './world.js';
import { ACTION_CONFIRM, ACTION_FIRE, ACTION_INTERACT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, hudHit } from './render.js';
import { stageShot } from './shots.js';
import { craft, placeCampfire, trade } from './craft.js';
import { eatItem, clickWorld, interact, updatePlayer } from './player.js';
import { tickSystems } from './systems.js';
import { createAudio } from './audio.js';
import { runSelfTest } from './test.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const BEST_KEY = 'embervale-best-score';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const testMode = params.get('test') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();
let state = createGame(seed);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** The same camera the renderer uses: Wren centred, leaning toward the mouse. */
function cameraFor(s, mouse) {
  const lookX = (mouse.x - HUD_X / 2) * 0.12;
  const lookY = (mouse.y - VIEW_H / 2) * 0.12;
  return {
    x: Math.max(0, Math.min(2400 - HUD_X, s.player.x - HUD_X / 2 + lookX)),
    y: Math.max(0, Math.min(1600 - VIEW_H, s.player.y - VIEW_H / 2 + lookY)),
  };
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, 0, { x: HUD_X / 2, y: VIEW_H / 2 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    state = createGame(Math.floor(Math.random() * 4294967296));
    state.phase = 'play';
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Day 1, the Meadow. Gather wood and stone before dark.');
  }

  function endGame() {
    if (state.won) {
      screen = SCREEN_WIN;
      announce(`Victory! The Beacon burns. Score ${state.score}.`);
    } else {
      screen = SCREEN_OVER;
      announce(`Game over. ${state.deathCause} Score ${state.score}.`);
    }
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
  }

  function handleHudClick(click) {
    const hit = hudHit(state, click.x, click.y);
    if (!hit) return false;
    if (hit.type === 'craft') craft(state, hit.id, audio);
    else if (hit.type === 'trade') trade(state, hit.id, audio);
    else if (hit.type === 'eat') eatItem(state, hit.kind, audio);
    return true;
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (click.x >= HUD_X) {
      handleHudClick(click);
      return;
    }
    const cam = cameraFor(state, { x: input.mouseX, y: input.mouseY });
    clickWorld(state, click.x + cam.x, click.y + cam.y, audio);
  }

  function handleKeys() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_INTERACT) interact(state, audio);
    if (actions & ACTION_FIRE) placeCampfire(state, audio);
    for (const recipe of RECIPES) {
      if (input.wasPressed(`Digit${recipe.key}`)) craft(state, recipe.id, audio);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      state.time += STEP; // the world sways behind the title
      return;
    }
    updatePlayer(state, input, STEP, audio);
    tickSystems(state, STEP, audio);
    if (state.phase === 'over' || state.phase === 'win') endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handleClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best, { x: input.mouseX, y: input.mouseY });
    input.endFrame();
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Embervale. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (testMode) {
  const results = runSelfTest();
  const box = document.getElementById('test-results');
  box.textContent = results.map((r) => `${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ` — ${r.detail}`}`).join('\n');
  box.style.display = 'block';
  document.title = results.every((r) => r.ok) ? 'TESTS PASS' : 'TESTS FAIL';
  window.__testDone = true;
  window.__testResults = results;
} else if (shot) {
  runShot(shot);
} else {
  runGame();
}
