// Everything the eye sees: the world, its light, its weather, the HUD panel and the screens.
// One job: paint the state onto the canvas, in the same art throughout.

import { HUD_X, RECIPES, TRADES, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { clockText, dayName, daylightFactor, isNight } from './world.js';
import { nearTrader } from './entities.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const RIVER_X = 1780;
const RIVER_W = 90;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** HUD layout, computed once per frame and shared by drawing and click hits. */
export function hudLayout(state) {
  const near = nearTrader(state);
  const craftY = 312;
  const rowH = 22;
  const tradesY = craftY + 24 + RECIPES.length * rowH + 8;
  const objY = near ? tradesY + 20 + TRADES.length * 22 + 8 : craftY + 24 + RECIPES.length * rowH + 8;
  return {
    near,
    barsY: 66,
    invY: 178,
    craftY,
    rowH,
    tradesY,
    objY,
    logY: objY + 52,
    craftRows: RECIPES.map((r, i) => ({ id: r.id, x: HUD_X + 8, y: craftY + 24 + i * rowH, w: 304, h: rowH - 2 })),
    tradeRows: TRADES.map((t, i) => ({ id: t.id, x: HUD_X + 8, y: tradesY + 20 + i * 22, w: 304, h: 20 })),
    invCells: [
      { kind: 'wood', x: HUD_X + 8, y: 196 }, { kind: 'stone', x: HUD_X + 166, y: 196 },
      { kind: 'berries', x: HUD_X + 8, y: 218 }, { kind: 'herbs', x: HUD_X + 166, y: 218 },
      { kind: 'flint', x: HUD_X + 8, y: 240 }, { kind: 'food', x: HUD_X + 166, y: 240 },
      { kind: 'shards', x: HUD_X + 8, y: 262 }, { kind: 'bandage', x: HUD_X + 166, y: 262 },
      { kind: 'meal', x: HUD_X + 8, y: 284 }, { kind: 'firekit', x: HUD_X + 166, y: 284 },
    ].map((c) => ({ ...c, w: 146, h: 20 })),
  };
}

/** What a click inside the HUD panel means, if anything. */
export function hudHit(state, x, y) {
  const layout = hudLayout(state);
  for (const row of layout.craftRows) {
    if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) return { type: 'craft', id: row.id };
  }
  if (layout.near) {
    for (const row of layout.tradeRows) {
      if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) return { type: 'trade', id: row.id };
    }
  }
  for (const cell of layout.invCells) {
    if (x >= cell.x && x <= cell.x + cell.w && y >= cell.y && y <= cell.y + cell.h) {
      if (['berries', 'food', 'bandage', 'meal'].includes(cell.kind)) return { type: 'eat', kind: cell.kind };
    }
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = HUD_X;
  light.height = VIEW_H;
  const lctx = light.getContext('2d');

  // The static ground: grass, dirt, river, frozen lake, ruins floor, peak rock.
  function buildGround(state) {
    const g = document.createElement('canvas');
    g.width = WORLD_W;
    g.height = WORLD_H;
    const c = g.getContext('2d');
    const rng = createRandom(state.seed + 7);
    c.fillStyle = '#5d7a44';
    c.fillRect(0, 0, WORLD_W, WORLD_H);
    // Meadow grass patches.
    for (let i = 0; i < 900; i += 1) {
      c.fillStyle = rng.pick(['#54703e', '#67864d', '#4d6a3a', '#6f9155']);
      c.beginPath();
      c.ellipse(rng.range(0, WORLD_W), rng.range(0, WORLD_H), rng.range(14, 60), rng.range(10, 34), rng.range(0, 3), 0, Math.PI * 2);
      c.fill();
    }
    // Pinewood floor: darker, needle-brown.
    c.fillStyle = '#42582f';
    c.fillRect(40, 360, 800, 900);
    for (let i = 0; i < 260; i += 1) {
      c.fillStyle = rng.pick(['#3a4c28', '#4c6236', '#54452c']);
      c.beginPath();
      c.ellipse(rng.range(40, 840), rng.range(360, 1260), rng.range(16, 55), rng.range(12, 30), 0, 0, Math.PI * 2);
      c.fill();
    }
    // Dirt path from spawn to shrine to peak.
    c.strokeStyle = '#8a6f4d';
    c.lineWidth = 34;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(1200, 1350);
    c.quadraticCurveTo(950, 1050, 700, 620);
    c.quadraticCurveTo(850, 380, 1200, 220);
    c.stroke();
    c.strokeStyle = '#7a5f42';
    c.lineWidth = 22;
    c.beginPath();
    c.moveTo(1200, 1350);
    c.quadraticCurveTo(950, 1050, 700, 620);
    c.quadraticCurveTo(850, 380, 1200, 220);
    c.stroke();
    // River, running north to south.
    c.fillStyle = '#3f6f8e';
    c.fillRect(RIVER_X, 0, RIVER_W, WORLD_H);
    c.fillStyle = '#4d80a3';
    c.fillRect(RIVER_X + 18, 0, RIVER_W - 36, WORLD_H);
    for (let i = 0; i < 60; i += 1) {
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(RIVER_X + rng.range(8, RIVER_W - 20), rng.range(0, WORLD_H), rng.range(10, 40), 3);
    }
    // Frozen Lake, north-east.
    c.fillStyle = '#b8d4e2';
    c.beginPath();
    c.ellipse(2070, 250, 330, 210, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#cfe4ef';
    c.beginPath();
    c.ellipse(2070, 250, 280, 165, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 14; i += 1) {
      c.strokeStyle = 'rgba(120,160,190,0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(2070 + rng.range(-240, 240), 250 + rng.range(-140, 140));
      c.lineTo(2070 + rng.range(-240, 240), 250 + rng.range(-140, 140));
      c.stroke();
    }
    // Ashen Ruins floor: pale ash and broken slabs.
    c.fillStyle = '#8d8578';
    c.beginPath();
    c.ellipse(600, 300, 330, 190, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 22; i += 1) {
      c.fillStyle = rng.pick(['#7d7568', '#9a9284', '#6f685c']);
      c.fillRect(600 + rng.range(-300, 260), 300 + rng.range(-160, 140), rng.range(30, 80), rng.range(18, 40));
    }
    // Ember Peak: dark rock rising north.
    c.fillStyle = '#5a5148';
    c.beginPath();
    c.moveTo(1000, 420);
    c.lineTo(1200, 60);
    c.lineTo(1400, 420);
    c.closePath();
    c.fill();
    c.fillStyle = '#6d6357';
    c.beginPath();
    c.moveTo(1080, 420);
    c.lineTo(1200, 160);
    c.lineTo(1320, 420);
    c.closePath();
    c.fill();
    c.fillStyle = '#e8e4da';
    c.beginPath();
    c.moveTo(1150, 160);
    c.lineTo(1200, 90);
    c.lineTo(1250, 160);
    c.lineTo(1220, 175);
    c.lineTo(1200, 150);
    c.lineTo(1180, 175);
    c.closePath();
    c.fill();
    // The ruined shrine's flagstones.
    c.fillStyle = '#8d8578';
    c.beginPath();
    c.ellipse(700, 620, 90, 60, 0, 0, Math.PI * 2);
    c.fill();
    return g;
  }

  function drawNode(c, node, t) {
    const sway = Math.sin(t * 1.4 + node.wobble) * 2;
    if (node.type === 'pine') {
      c.fillStyle = '#4a3220';
      c.fillRect(node.x - 4, node.y - 6, 8, 26);
      c.fillStyle = node.hitsLeft > 0 ? '#2f5d33' : '#3a4a2e';
      for (let i = 0; i < 3; i += 1) {
        const w = 46 - i * 12;
        c.beginPath();
        c.moveTo(node.x - w / 2, node.y - 8 - i * 20);
        c.lineTo(node.x + sway, node.y - 34 - i * 20);
        c.lineTo(node.x + w / 2, node.y - 8 - i * 20);
        c.closePath();
        c.fill();
      }
      if (node.hitsLeft > 0) {
        c.fillStyle = '#ffd166';
        c.font = 'bold 11px sans-serif';
        c.textAlign = 'center';
        c.fillText(`${node.hitsLeft}×`, node.x, node.y - 78);
      }
    } else if (node.type === 'stone') {
      c.fillStyle = '#8b8d90';
      c.beginPath();
      c.ellipse(node.x, node.y - 8, 26, 18, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#a9abae';
      c.beginPath();
      c.ellipse(node.x - 6, node.y - 14, 14, 9, -0.4, 0, Math.PI * 2);
      c.fill();
    } else if (node.type === 'berry') {
      c.fillStyle = '#3d6b2f';
      c.beginPath();
      c.arc(node.x, node.y - 12, 20, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c94f6d';
      for (let i = 0; i < 5; i += 1) {
        c.beginPath();
        c.arc(node.x + Math.cos(i * 1.26) * 11, node.y - 12 + Math.sin(i * 1.26) * 9, 4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (node.type === 'herb') {
      c.strokeStyle = '#7fae5a';
      c.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        c.beginPath();
        c.moveTo(node.x + i * 7, node.y);
        c.quadraticCurveTo(node.x + i * 7 + sway, node.y - 16, node.x + i * 7 + sway * 1.5, node.y - 24);
        c.stroke();
      }
      c.fillStyle = '#e8e4a8';
      c.beginPath();
      c.arc(node.x, node.y - 26, 3.5, 0, Math.PI * 2);
      c.fill();
    } else if (node.type === 'flint') {
      c.fillStyle = '#3c3f45';
      c.beginPath();
      c.moveTo(node.x - 14, node.y);
      c.lineTo(node.x - 4, node.y - 16);
      c.lineTo(node.x + 12, node.y - 8);
      c.lineTo(node.x + 8, node.y);
      c.closePath();
      c.fill();
      c.fillStyle = '#565b63';
      c.beginPath();
      c.moveTo(node.x - 4, node.y - 16);
      c.lineTo(node.x + 4, node.y - 10);
      c.lineTo(node.x - 2, node.y - 4);
      c.closePath();
      c.fill();
    } else if (node.type === 'ember') {
      const glow = 0.6 + 0.4 * Math.sin(t * 3 + node.wobble);
      c.fillStyle = `rgba(255,120,40,${0.25 * glow})`;
      c.beginPath();
      c.arc(node.x, node.y - 14, 30, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff7a2e';
      c.beginPath();
      c.moveTo(node.x, node.y - 34);
      c.lineTo(node.x + 10, node.y - 8);
      c.lineTo(node.x - 10, node.y - 8);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffc46b';
      c.beginPath();
      c.moveTo(node.x, node.y - 30);
      c.lineTo(node.x + 5, node.y - 12);
      c.lineTo(node.x - 5, node.y - 12);
      c.closePath();
      c.fill();
    } else if (node.type === 'fish') {
      c.fillStyle = '#2e4a5e';
      c.beginPath();
      c.ellipse(node.x, node.y, 26, 16, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1d3242';
      c.beginPath();
      c.ellipse(node.x, node.y, 18, 10, 0, 0, Math.PI * 2);
      c.fill();
      if (node.cooldown <= 0) {
        c.fillStyle = '#7fb3d5';
        c.beginPath();
        c.ellipse(node.x + Math.sin(t * 2 + node.wobble) * 6, node.y, 6, 3, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  function drawFire(c, f, t) {
    const fl = 1 + 0.18 * Math.sin(t * 9 + f.x);
    c.fillStyle = '#4a3220';
    c.beginPath();
    c.ellipse(f.x, f.y + 6, 26, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,140,40,0.35)';
    c.beginPath();
    c.arc(f.x, f.y - 12, 34 * fl, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff8c28';
    c.beginPath();
    c.moveTo(f.x - 13, f.y + 2);
    c.quadraticCurveTo(f.x - 10, f.y - 26 * fl, f.x, f.y - 38 * fl);
    c.quadraticCurveTo(f.x + 10, f.y - 26 * fl, f.x + 13, f.y + 2);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd166';
    c.beginPath();
    c.moveTo(f.x - 7, f.y + 2);
    c.quadraticCurveTo(f.x - 4, f.y - 16 * fl, f.x, f.y - 24 * fl);
    c.quadraticCurveTo(f.x + 4, f.y - 16 * fl, f.x + 7, f.y + 2);
    c.closePath();
    c.fill();
    // Fuel bar.
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(f.x - 20, f.y + 14, 40, 5);
    c.fillStyle = f.fuel > 25 ? '#ffb347' : '#ff5e3a';
    c.fillRect(f.x - 20, f.y + 14, 40 * (f.fuel / 100), 5);
  }

  function drawBeacon(c, state, t) {
    const b = state.beacon;
    c.fillStyle = '#6f6a60';
    c.fillRect(b.x - 16, b.y - 6, 32, 40);
    c.fillStyle = '#4a453d';
    c.fillRect(b.x - 22, b.y + 30, 44, 10);
    c.fillStyle = '#2e2a24';
    c.beginPath();
    c.ellipse(b.x, b.y - 6, 20, 8, 0, 0, Math.PI * 2);
    c.fill();
    if (state.beaconLit) {
      const fl = 1 + 0.2 * Math.sin(t * 8);
      c.fillStyle = 'rgba(255,140,40,0.4)';
      c.beginPath();
      c.arc(b.x, b.y - 22, 46 * fl, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff8c28';
      c.beginPath();
      c.moveTo(b.x - 14, b.y - 6);
      c.quadraticCurveTo(b.x - 8, b.y - 44 * fl, b.x, b.y - 58 * fl);
      c.quadraticCurveTo(b.x + 8, b.y - 44 * fl, b.x + 14, b.y - 6);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffe9a8';
      c.beginPath();
      c.moveTo(b.x - 6, b.y - 6);
      c.quadraticCurveTo(b.x, b.y - 30 * fl, b.x + 6, b.y - 6);
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = '#e8e4da';
      c.font = 'bold 12px sans-serif';
      c.textAlign = 'center';
      c.fillText('BEACON', b.x, b.y - 18);
    }
  }

  function drawShrine(c, state, t) {
    const s = state.trader;
    c.fillStyle = '#7d7568';
    c.fillRect(s.x - 30, s.y - 44, 10, 44);
    c.fillRect(s.x + 20, s.y - 44, 10, 44);
    c.fillStyle = '#9a9284';
    c.fillRect(s.x - 38, s.y - 52, 76, 12);
    c.fillStyle = '#5d564a';
    c.beginPath();
    c.ellipse(s.x, s.y + 4, 34, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8e4da';
    c.font = 'bold 11px sans-serif';
    c.textAlign = 'center';
    c.fillText('SHRINE', s.x, s.y + 58);
  }

  function drawTrader(c, state, t) {
    const tr = state.trader;
    if (!tr.present) return;
    const bob = Math.sin(t * 2) * 2;
    c.fillStyle = '#5b3a75';
    c.beginPath();
    c.moveTo(tr.x - 16, tr.y + 6);
    c.lineTo(tr.x - 10, tr.y - 30 + bob);
    c.lineTo(tr.x + 10, tr.y - 30 + bob);
    c.lineTo(tr.x + 16, tr.y + 6);
    c.closePath();
    c.fill();
    c.fillStyle = '#e8c39a';
    c.beginPath();
    c.arc(tr.x, tr.y - 36 + bob, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d8b4fe';
    c.beginPath();
    c.arc(tr.x, tr.y - 42 + bob, 10, Math.PI, 0);
    c.fill();
    c.fillStyle = '#ffd166';
    c.font = 'bold 11px sans-serif';
    c.textAlign = 'center';
    c.fillText('MAREN', tr.x, tr.y - 52 + bob);
  }

  function drawDeer(c, d, t) {
    const bob = Math.sin(t * 6) * 1.5;
    c.fillStyle = '#8a6a45';
    c.beginPath();
    c.ellipse(d.x, d.y - 14, 20, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#a07d52';
    c.beginPath();
    c.arc(d.x + d.dir * 18, d.y - 24 + bob, 8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6b4e2e';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(d.x + d.dir * 18, d.y - 30 + bob);
    c.lineTo(d.x + d.dir * 24, d.y - 40 + bob);
    c.moveTo(d.x + d.dir * 18, d.y - 30 + bob);
    c.lineTo(d.x + d.dir * 14, d.y - 40 + bob);
    c.stroke();
    c.strokeStyle = '#8a6a45';
    c.lineWidth = 3;
    for (const lx of [-12, 10]) {
      c.beginPath();
      c.moveTo(d.x + lx, d.y - 6);
      c.lineTo(d.x + lx, d.y + 6);
      c.stroke();
    }
  }

  function drawWolf(c, w, t) {
    const run = w.mode === 'chase' ? Math.sin(w.anim * 2.4) * 3 : Math.sin(w.anim) * 1.2;
    const s = w.alpha ? 1.35 : 1;
    c.fillStyle = w.alpha ? '#3a3f4a' : '#6b6f78';
    c.beginPath();
    c.ellipse(w.x, w.y - 12 * s, 22 * s, 10 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(w.x + w.dir * 20 * s, w.y - 20 * s, 9 * s, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = w.alpha ? '#3a3f4a' : '#6b6f78';
    c.beginPath();
    c.moveTo(w.x + w.dir * 14 * s, w.y - 26 * s);
    c.lineTo(w.x + w.dir * 18 * s, w.y - 36 * s);
    c.lineTo(w.x + w.dir * 22 * s, w.y - 26 * s);
    c.closePath();
    c.fill();
    c.strokeStyle = w.alpha ? '#3a3f4a' : '#6b6f78';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(w.x - 20 * s, w.y - 12 * s);
    c.quadraticCurveTo(w.x - 34 * s, w.y - 20 * s - run, w.x - 30 * s, w.y - 30 * s - run);
    c.stroke();
    // Eyes: red when chasing, amber when stalking.
    c.fillStyle = w.mode === 'chase' ? '#ff4b3e' : '#ffb347';
    c.beginPath();
    c.arc(w.x + w.dir * 23 * s, w.y - 22 * s, 2.2, 0, Math.PI * 2);
    c.fill();
    // Health pips when hurt.
    if (w.hp < w.maxHp) {
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(w.x - 18, w.y - 44 * s, 36, 4);
      c.fillStyle = '#ff5e3a';
      c.fillRect(w.x - 18, w.y - 44 * s, 36 * (w.hp / w.maxHp), 4);
    }
    if (w.alpha) {
      c.fillStyle = '#ffd166';
      c.font = 'bold 10px sans-serif';
      c.textAlign = 'center';
      c.fillText('ALPHA', w.x, w.y - 50);
    }
  }

  function drawPlayer(c, state, t) {
    const p = state.player;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 1;
    const flash = p.hurtFlash > 0 ? Math.floor(p.hurtFlash * 12) % 2 === 0 : false;
    c.save();
    if (flash) c.globalAlpha = 0.55;
    // Cloak.
    c.fillStyle = '#2e5d3a';
    c.beginPath();
    c.moveTo(p.x - 14, p.y + 8);
    c.quadraticCurveTo(p.x - 16, p.y - 18 + bob, p.x, p.y - 26 + bob);
    c.quadraticCurveTo(p.x + 16, p.y - 18 + bob, p.x + 14, p.y + 8);
    c.closePath();
    c.fill();
    // Hood and face.
    c.fillStyle = '#24492e';
    c.beginPath();
    c.arc(p.x, p.y - 26 + bob, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8c39a';
    c.beginPath();
    c.arc(p.x + p.dir * 3, p.y - 25 + bob, 6, 0, Math.PI * 2);
    c.fill();
    // Spear in hand, torch in the other.
    if (p.spear) {
      const ang = p.swing > 0 && p.swingKind === 'spear' ? -0.9 : 0.5;
      c.save();
      c.translate(p.x + p.dir * 12, p.y - 12);
      c.rotate(ang * p.dir);
      c.strokeStyle = '#8a6f4d';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 14);
      c.lineTo(0, -26);
      c.stroke();
      c.fillStyle = '#c8ccd2';
      c.beginPath();
      c.moveTo(0, -34);
      c.lineTo(-4, -24);
      c.lineTo(4, -24);
      c.closePath();
      c.fill();
      c.restore();
    }
    if (p.torch) {
      const fl = 1 + 0.25 * Math.sin(t * 11);
      c.fillStyle = 'rgba(255,140,40,0.4)';
      c.beginPath();
      c.arc(p.x - p.dir * 16, p.y - 20 + bob, 12 * fl, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff8c28';
      c.beginPath();
      c.arc(p.x - p.dir * 16, p.y - 20 + bob, 6 * fl, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#6b4e2e';
      c.fillRect(p.x - p.dir * 18, p.y - 16 + bob, 4, 12);
    }
    // Axe swing arc.
    if (p.swing > 0 && (p.swingKind === 'chop' || p.swingKind === 'pick')) {
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(p.x, p.y - 14, 30, -0.4 - p.swing * 6, 0.9 - p.swing * 6);
      c.stroke();
    }
    c.restore();
    // Name tag.
    c.fillStyle = '#ffe9a8';
    c.font = 'bold 11px sans-serif';
    c.textAlign = 'center';
    c.fillText('WREN', p.x, p.y - 44 + bob);
  }

  function drawBar(c, x, y, w, label, value, color) {
    c.fillStyle = '#1a1f2b';
    roundRect(c, x, y, w, 16, 4);
    c.fill();
    c.fillStyle = color;
    roundRect(c, x + 1, y + 1, Math.max(0, (w - 2) * (value / 100)), 14, 3);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 11px sans-serif';
    c.textAlign = 'left';
    c.fillText(label, x + 5, y + 12);
    c.textAlign = 'right';
    c.fillText(String(Math.round(value)), x + w - 5, y + 12);
    c.textAlign = 'left';
  }

  function drawHud(c, state) {
    const p = state.player;
    const layout = hudLayout(state);
    c.fillStyle = '#141a26';
    c.fillRect(HUD_X, 0, VIEW_W - HUD_X, VIEW_H);
    c.fillStyle = '#232c3f';
    c.fillRect(HUD_X, 0, 3, VIEW_H);
    c.fillStyle = '#e8c46a';
    c.font = 'bold 17px Georgia, serif';
    c.textAlign = 'left';
    c.fillText('EMBERVALE', HUD_X + 12, 24);
    c.fillStyle = '#9fb3d1';
    c.font = '11px sans-serif';
    c.textAlign = 'right';
    c.fillText(`SCORE ${state.score}`, VIEW_W - 12, 24);
    c.textAlign = 'left';

    // Day, clock and the sun/moon dial.
    c.fillStyle = '#ffffff';
    c.font = 'bold 15px sans-serif';
    c.fillText(dayName(state), HUD_X + 12, 48);
    c.fillStyle = '#ffd166';
    c.font = 'bold 15px monospace';
    c.fillText(clockText(state), HUD_X + 12, 66);
    const dialX = VIEW_W - 34;
    const dialY = 52;
    c.strokeStyle = '#5a6a85';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(dialX, dialY, 13, 0, Math.PI * 2);
    c.stroke();
    const ang = ((state.clockMin - 360) / 1440) * Math.PI * 2 - Math.PI / 2;
    const sx = dialX + Math.cos(ang) * 13;
    const sy = dialY + Math.sin(ang) * 13;
    c.fillStyle = isNight(state) ? '#cdd7ff' : '#ffd166';
    c.beginPath();
    c.arc(sx, sy, 5, 0, Math.PI * 2);
    c.fill();

    // Needs bars.
    drawBar(c, HUD_X + 10, layout.barsY, 300, 'HEALTH', p.hp, '#e05252');
    drawBar(c, HUD_X + 10, layout.barsY + 20, 300, 'HUNGER', p.hunger, '#e8a34c');
    drawBar(c, HUD_X + 10, layout.barsY + 40, 300, 'WARMTH', p.warmth, '#4ca3e8');
    drawBar(c, HUD_X + 10, layout.barsY + 60, 300, 'STAMINA', p.stamina, '#7fce62');

    // Inventory grid. Click berries / food / bandage / meal to use it.
    c.fillStyle = '#e8c46a';
    c.font = 'bold 12px sans-serif';
    c.fillText('INVENTORY — click food to eat', HUD_X + 12, layout.invY + 12);
    const inv = p.inv;
    const cells = [
      ['Wood', inv.wood, 'wood', '#a07d52'], ['Stone', inv.stone, 'stone', '#8b8d90'],
      ['Berries', inv.berries, 'berries', '#c94f6d'], ['Herbs', inv.herbs, 'herbs', '#7fae5a'],
      ['Flint', inv.flint, 'flint', '#565b63'], ['Raw Food', inv.food, 'food', '#d88a5a'],
      ['Ember Shards', inv.shards, 'shards', '#ff7a2e'], ['Bandage', p.bandages, 'bandage', '#e8e4da'],
      ['Cooked Meal', p.meals, 'meal', '#ffb347'], ['Fire Kit', p.firekits, 'firekit', '#ff8c28'],
    ];
    layout.invCells.forEach((cell, i) => {
      const [label, count, , color] = cells[i];
      const usable = ['berries', 'food', 'bandage', 'meal'].includes(cell.kind) && count > 0;
      c.fillStyle = usable ? '#2a3648' : '#1e2635';
      roundRect(c, cell.x, cell.y, cell.w, cell.h, 4);
      c.fill();
      c.fillStyle = color;
      c.fillRect(cell.x + 5, cell.y + 5, 10, 10);
      c.fillStyle = '#ffffff';
      c.font = '12px sans-serif';
      c.fillText(label, cell.x + 20, cell.y + 14);
      c.textAlign = 'right';
      c.font = 'bold 13px sans-serif';
      c.fillText(String(count), cell.x + cell.w - 6, cell.y + 14);
      c.textAlign = 'left';
    });

    // Crafting list.
    c.fillStyle = '#e8c46a';
    c.font = 'bold 12px sans-serif';
    c.fillText('CRAFT — keys 1–7 or click', HUD_X + 12, layout.craftY + 12);
    layout.craftRows.forEach((row, i) => {
      const r = RECIPES[i];
      const afford = Object.entries(r.cost).every(([k, v]) => (inv[k] || 0) >= v);
      const owned = (r.id === 'torch' && p.torch) || (r.id === 'axe' && p.axe) || (r.id === 'spear' && p.spear);
      c.fillStyle = owned ? '#1f3a26' : afford ? '#2a3648' : '#1a2230';
      roundRect(c, row.x, row.y, row.w, row.h, 4);
      c.fill();
      c.fillStyle = '#e8c46a';
      c.font = 'bold 12px sans-serif';
      c.fillText(r.key, row.x + 6, row.y + 15);
      c.fillStyle = owned ? '#7fce62' : '#ffffff';
      c.font = (owned ? 'bold ' : '') + '12px sans-serif';
      c.fillText(owned ? `${r.name} ✓` : r.name, row.x + 22, row.y + 15);
      c.fillStyle = '#9fb3d1';
      c.font = '11px sans-serif';
      c.textAlign = 'right';
      c.fillText(Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + '), row.x + row.w - 6, row.y + 15);
      c.textAlign = 'left';
    });

    // Maren's trades, only while she is at the shrine.
    if (layout.near) {
      c.fillStyle = '#d8b4fe';
      c.font = 'bold 12px sans-serif';
      c.fillText('MAREN TRADES — click to trade', HUD_X + 12, layout.tradesY + 12);
      layout.tradeRows.forEach((row, i) => {
        const t = TRADES[i];
        const afford = Object.entries(t.give).every(([k, v]) => (inv[k] || 0) >= v);
        const out = t.daily && state.trader.shardStock <= 0;
        c.fillStyle = out ? '#1a2230' : afford ? '#33264a' : '#1a2230';
        roundRect(c, row.x, row.y, row.w, row.h, 4);
        c.fill();
        c.fillStyle = out ? '#5a6a85' : '#ffffff';
        c.font = '12px sans-serif';
        c.fillText(out ? `${t.label} (sold out)` : t.label, row.x + 6, row.y + 14);
      });
    }

    // Objective.
    c.fillStyle = '#2a3648';
    roundRect(c, HUD_X + 10, layout.objY, 300, 48, 6);
    c.fill();
    c.fillStyle = '#e8c46a';
    c.font = 'bold 11px sans-serif';
    c.fillText('OBJECTIVE', HUD_X + 18, layout.objY + 15);
    c.fillStyle = '#ffffff';
    c.font = '12px sans-serif';
    wrapText(c, state.objective, HUD_X + 18, layout.objY + 31, 284, 14);

    // Event log: one clipped line per entry, so lines never collide.
    c.fillStyle = '#e8c46a';
    c.font = 'bold 11px sans-serif';
    c.fillText('LOG', HUD_X + 12, layout.logY + 12);
    c.font = '11px sans-serif';
    const logLines = state.log.slice(layout.near ? -3 : -5);
    logLines.forEach((line, i) => {
      c.fillStyle = i === logLines.length - 1 ? '#ffffff' : '#9fb3d1';
      let text = line;
      while (text.length > 1 && c.measureText(text).width > 296) text = text.slice(0, -2);
      if (text !== line) text = `${text.slice(0, -1)}…`;
      c.fillText(text, HUD_X + 12, layout.logY + 28 + i * 13);
    });

    // Controls, one line at the bottom.
    c.fillStyle = '#5a6a85';
    c.font = '9px sans-serif';
    c.fillText('WASD move · Click act · E use · F fire · P pause · M mute', HUD_X + 12, VIEW_H - 8);
  }

  function wrapText(c, text, x, y, maxW, lineH) {
    const words = String(text).split(' ');
    let line = '';
    let yy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (c.measureText(test).width > maxW && line) {
        c.fillText(line, x, yy);
        line = word;
        yy += lineH;
      } else {
        line = test;
      }
    }
    c.fillText(line, x, yy);
  }

  function drawWorld(c, state, mouse, t) {
    const p = state.player;
    // Camera follows Wren, leaning toward the mouse so danger shows before it arrives.
    const lookX = (mouse.x - HUD_X / 2) * 0.12;
    const lookY = (mouse.y - VIEW_H / 2) * 0.12;
    const camX = Math.max(0, Math.min(WORLD_W - HUD_X, p.x - HUD_X / 2 + lookX));
    const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2 + lookY));
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    if (!state.groundCache) state.groundCache = buildGround(state);
    c.save();
    c.beginPath();
    c.rect(0, 0, HUD_X, VIEW_H);
    c.clip();
    c.translate(-camX + shakeX, -camY + shakeY);
    c.drawImage(state.groundCache, 0, 0);
    // Decorative pines (too far to chop).
    for (const d of state.decor) {
      c.fillStyle = '#2f5d33';
      c.beginPath();
      c.moveTo(d.x - 22 * d.s, d.y);
      c.lineTo(d.x, d.y - 44 * d.s);
      c.lineTo(d.x + 22 * d.s, d.y);
      c.closePath();
      c.fill();
    }
    // Nodes, sorted so nearer things draw over farther ones.
    const drawables = [];
    for (const n of state.nodes) if (n.hitsLeft > 0 || n.type === 'fish') drawables.push({ y: n.y, draw: () => drawNode(c, n, t) });
    for (const s of state.snares) drawables.push({ y: s.y, draw: () => {
      c.strokeStyle = '#c9a86a';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(s.x, s.y, 12, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(s.x - 12, s.y);
      c.lineTo(s.x + 12, s.y);
      c.stroke();
      if (s.caught) {
        c.fillStyle = '#e8e4da';
        c.font = 'bold 11px sans-serif';
        c.textAlign = 'center';
        c.fillText('CAUGHT!', s.x, s.y - 16);
      }
    } });
    drawables.push({ y: state.beacon.y + 30, draw: () => drawBeacon(c, state, t) });
    drawables.push({ y: state.trader.y, draw: () => drawShrine(c, state, t) });
    for (const f of state.fires) drawables.push({ y: f.y, draw: () => drawFire(c, f, t) });
    for (const d of state.deer) drawables.push({ y: d.y, draw: () => drawDeer(c, d, t) });
    drawables.push({ y: state.trader.y, draw: () => drawTrader(c, state, t) });
    for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(c, w, t) });
    drawables.push({ y: p.y, draw: () => drawPlayer(c, state, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Floating +1 texts and particles.
    for (const fl of state.floats) {
      c.globalAlpha = 1 - fl.t / 1.1;
      c.fillStyle = fl.color;
      c.font = 'bold 14px sans-serif';
      c.textAlign = 'center';
      c.fillText(fl.text, fl.x, fl.y);
      c.globalAlpha = 1;
    }
    for (const pt of state.particles) {
      c.globalAlpha = 1 - pt.t / pt.life;
      c.fillStyle = pt.color;
      c.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      c.globalAlpha = 1;
    }

    // Click target marker.
    if (p.moveTarget) {
      c.strokeStyle = 'rgba(255,233,168,0.8)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(p.moveTarget.x, p.moveTarget.y, 8 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();

    // Day-night lighting: darkness with holes cut for fire, torch and the Beacon.
    const daylight = daylightFactor(state);
    const dark = (1 - daylight) * 0.55;
    if (dark > 0.02) {
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, HUD_X, VIEW_H);
      lctx.fillStyle = `rgba(5,9,28,${dark})`;
      lctx.fillRect(0, 0, HUD_X, VIEW_H);
      lctx.globalCompositeOperation = 'destination-out';
      function hole(x, y, r) {
        const g = lctx.createRadialGradient(x - camX, y - camY, 10, x - camX, y - camY, r);
        g.addColorStop(0, 'rgba(0,0,0,0.95)');
        g.addColorStop(0.6, 'rgba(0,0,0,0.6)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.arc(x - camX, y - camY, r, 0, Math.PI * 2);
        lctx.fill();
      }
      for (const f of state.fires) hole(f.x, f.y - 10, 250);
      if (p.torch) hole(p.x, p.y - 14, 170);
      if (state.beaconLit) hole(state.beacon.x, state.beacon.y - 20, 240);
      hole(p.x, p.y - 14, 90);
      // Wolf eyes glow through the dark, so the threat reads before it arrives.
      for (const w of state.wolves) {
        const ex = w.x + w.dir * 23 * (w.alpha ? 1.35 : 1) - camX;
        const ey = w.y - 22 * (w.alpha ? 1.35 : 1) - camY;
        const eg = lctx.createRadialGradient(ex, ey, 1, ex, ey, 14);
        eg.addColorStop(0, 'rgba(255,60,40,0.9)');
        eg.addColorStop(1, 'rgba(255,60,40,0)');
        lctx.fillStyle = eg;
        lctx.beginPath();
        lctx.arc(ex, ey, 14, 0, Math.PI * 2);
        lctx.fill();
      }
      c.drawImage(light, 0, 0);
    }

    // Rain and dawn fog.
    if (state.rain) {
      c.strokeStyle = 'rgba(180,200,230,0.45)';
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < 90; i += 1) {
        const rx = ((i * 137.5 + t * 520) % (HUD_X + 40)) - 20;
        const ry = ((i * 89.3 + t * 900) % (VIEW_H + 40)) - 20;
        c.moveTo(rx, ry);
        c.lineTo(rx - 4, ry + 14);
      }
      c.stroke();
    }
    if (state.fog > 0) {
      c.fillStyle = `rgba(210,220,235,${0.14 * state.fog})`;
      c.fillRect(0, 0, HUD_X, VIEW_H);
    }

    // Danger: a red pulse at the screen edge while a wolf closes in.
    if (state.danger > 0.25) {
      const pulse = 0.10 + 0.12 * state.danger * (0.6 + 0.4 * Math.sin(t * 6));
      c.strokeStyle = `rgba(255,60,40,${pulse})`;
      c.lineWidth = 10;
      c.strokeRect(5, 5, HUD_X - 10, VIEW_H - 10);
    }

    // Vignette.
    const vg = c.createRadialGradient(HUD_X / 2, VIEW_H / 2, VIEW_H * 0.45, HUD_X / 2, VIEW_H / 2, VIEW_H * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    c.fillStyle = vg;
    c.fillRect(0, 0, HUD_X, VIEW_H);
  }

  function drawBanner(c, state) {
    if (state.bannerT <= 0 || !state.banner) return;
    c.save();
    c.globalAlpha = Math.min(1, state.bannerT);
    c.fillStyle = 'rgba(10,14,24,0.72)';
    c.fillRect(230, 84, 500, 56);
    c.strokeStyle = '#e8c46a';
    c.lineWidth = 2;
    c.strokeRect(230, 84, 500, 56);
    c.fillStyle = '#ffe9a8';
    c.font = 'bold 28px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(state.banner, 480, 121);
    c.restore();
    c.textAlign = 'left';
  }

  function panel(c, title, lines, accent) {
    c.fillStyle = 'rgba(8,12,22,0.82)';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    c.fillStyle = '#141a26';
    roundRect(c, 330, 130, 620, 460, 10);
    c.fill();
    c.strokeStyle = accent || '#e8c46a';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = accent || '#e8c46a';
    c.font = 'bold 40px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(title, 640, 200);
    c.fillStyle = '#ffffff';
    c.font = '16px sans-serif';
    let y = 250;
    for (const line of lines) {
      c.fillText(line, 640, y);
      y += 28;
    }
    c.textAlign = 'left';
  }

  function draw(state, screen, best, mouse) {
    const t = state.time;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawWorld(ctx, state, mouse, t);
    drawHud(ctx, state);
    drawBanner(ctx, state);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8,12,22,0.78)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#e8c46a';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('EMBERVALE', 640, 190);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'italic 24px Georgia, serif';
      ctx.fillText('Survive the Long Night', 640, 232);
      ctx.fillStyle = '#ffffff';
      ctx.font = '17px sans-serif';
      ctx.fillText('Wren, warden of Embervale, has five days to light the Beacon at Ember Peak.', 640, 300);
      ctx.fillText('Gather by daylight. Craft by the fire. The wolves own the dark.', 640, 328);
      ctx.fillStyle = '#9fb3d1';
      ctx.font = '15px sans-serif';
      ctx.fillText('Day 1 Meadow  ·  Day 2 Pinewood  ·  Day 3 Ashen Ruins  ·  Day 4 Frozen Lake  ·  Day 5 Ember Peak', 640, 380);
      ctx.fillStyle = '#e8c46a';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('WASD move · Click to gather, chop and fight · E interact · F campfire · 1–7 craft', 640, 440);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Click or press Space to begin', 640, 500);
      if (best > 0) {
        ctx.fillStyle = '#9fb3d1';
        ctx.font = '15px sans-serif';
        ctx.fillText(`Best score: ${best}`, 640, 536);
      }
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_PAUSED) {
      panel(ctx, 'PAUSED', ['The night waits for no warden.', 'Press P or click to keep going.'], '#9fb3d1');
    } else if (screen === SCREEN_OVER) {
      panel(ctx, 'THE LONG NIGHT WINS', [
        state.deathCause || 'Wren did not survive.',
        `Survived ${state.stats.daysSurvived} day${state.stats.daysSurvived === 1 ? '' : 's'} · Drove off ${state.stats.wolvesDriven} wolves`,
        `Score: ${state.score}   ·   Best: ${best}`,
        'Click or press Space to try again.',
      ], '#e05252');
    } else if (screen === SCREEN_WIN) {
      panel(ctx, 'THE LONG NIGHT ENDS', [
        'Dawn breaks over Ember Peak. The Beacon burns.',
        'Wren survived all five nights — and Embervale remembers.',
        `Score: ${state.score}   ·   Wolves driven off: ${state.stats.wolvesDriven}`,
        'Click or press Space to play again.',
      ], '#ffd166');
    }
  }

  return { draw, hudLayout, hudHit };
}
