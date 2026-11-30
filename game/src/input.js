// Keyboard and mouse input, translated into canvas coordinates and one-shot actions.
// One job: listen to the page and hand the loop a clean input snapshot each frame.

import { VIEW_H, VIEW_W } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_FIRE = 8;
export const ACTION_INTERACT = 16;
export const ACTION_SPRINT = 32;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyF: ACTION_FIRE,
  KeyE: ACTION_INTERACT,
};

export function createInput(canvas) {
  const input = {
    down: new Set(),
    pressed: new Set(), // codes pressed since the last frame; cleared by endFrame()
    mouseX: VIEW_W / 2,
    mouseY: VIEW_H / 2,
    mouseDown: false,
    click: null, // {x, y} in canvas pixels, consumed by the loop
    actions: 0,
  };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.down.add(event.code);
    input.pressed.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) input.actions |= action;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    input.down.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.down.clear();
    input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.click = { x: p.x, y: p.y };
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // WASD or arrows, as a unit vector.
  input.moveVector = function moveVector() {
    let x = 0;
    let y = 0;
    if (input.down.has('KeyA') || input.down.has('ArrowLeft')) x -= 1;
    if (input.down.has('KeyD') || input.down.has('ArrowRight')) x += 1;
    if (input.down.has('KeyW') || input.down.has('ArrowUp')) y -= 1;
    if (input.down.has('KeyS') || input.down.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  };

  input.takeActions = function takeActions() {
    const taken = input.actions;
    input.actions = 0;
    return taken;
  };

  input.takeClick = function takeClick() {
    const c = input.click;
    input.click = null;
    return c;
  };

  input.wasPressed = function wasPressed(code) {
    return input.pressed.has(code);
  };

  input.endFrame = function endFrame() {
    input.pressed.clear();
  };

  return input;
}
