// main.js — screen state machine (start / campaign map / battle / end),
// player actions, enemy phase stepping, screenshot staging (?shot=...),
// canvas scaling and the render loop. Rules live in engine.js / ai.js.
import { createBattle, alive, byId, unitAt, moveRange, hitPreview, performAttack, useAbility, tickStatuses, checkEnd, log, key } from './engine.js';
import { aiAct } from './ai.js';
import { ABILITIES } from './abilities.js';
import { drawBattle, drawStart, drawMap, drawEnd, previewTarget, W, H } from './render.js';
import { attachInput, mapNodeAt, inRect } from './input.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let screen = 'start';
let mapIndex = 0;
let state = createBattle(0, seed);
let enemyQueue = [];
let enemyTimer = 0;
let lastTime = performance.now();

function startBattle(index) {
  mapIndex = ((index % 24) + 24) % 24;
  state = createBattle(mapIndex, seed);
  state.mapIndex = mapIndex;
  for (const u of state.units) u.baseMove = u.move;
  screen = 'battle';
  enemyQueue = [];
  announce(`${state.map.name}. Your move.`);
}
function announce(text) { statusEl.textContent = text; }
function selected() { return byId(state, state.selectedId); }

function nextHero() {
  const heroes = alive(state, 'player').filter((u) => u.ap > 0);
  if (!heroes.length) return;
  const i = heroes.findIndex((u) => u.id === state.selectedId);
  const next = heroes[(i + 1) % heroes.length];
  state.selectedId = next.id;
  state.cursor = { x: next.x, y: next.y };
  sfx.select();
}

function afterAction() {
  checkEnd(state);
  if (state.over) { screen = 'end'; state.won ? sfx.win() : sfx.lose(); return; }
  const sel = selected();
  if (sel && sel.ap <= 0) {
    const ready = alive(state, 'player').find((u) => u.ap > 0);
    if (ready) { state.selectedId = ready.id; state.cursor = { x: ready.x, y: ready.y }; }
  }
}

function tileAction(tile) {
  if (screen !== 'battle' || state.phase !== 'player' || state.over) return;
  state.cursor = tile;
  const clicked = unitAt(state, tile.x, tile.y);
  const sel = selected();
  if (clicked && clicked.side === 'player') {
    state.selectedId = clicked.id; sfx.select(); return;
  }
  if (!sel || sel.ap < 1) return;
  if (clicked && clicked.side === 'enemy') {
    const p = hitPreview(state, sel, clicked);
    if (p.inRange && p.los) {
      sel.ap -= 1;
      const r = performAttack(state, sel, clicked);
      r.hit ? sfx.hit() : sfx.miss();
      if (clicked.dead) sfx.death();
      afterAction();
    } else {
      log(state, p.los ? `${clicked.name} is out of range (${Math.abs(sel.x - clicked.x) + Math.abs(sel.y - clicked.y)}/${sel.range}). Move closer.` : 'A wall blocks line of sight.');
      sfx.miss();
    }
    return;
  }
  if (moveRange(state, sel).has(key(tile.x, tile.y))) {
    sel.x = tile.x; sel.y = tile.y; sel.ap -= 1; sel.moved = true;
    sfx.move();
    log(state, `${sel.name} moves to ${state.terrain[tile.y][tile.x]}.`);
    for (const foe of alive(state, 'enemy')) {
      if (foe.status.overwatch && Math.abs(foe.x - sel.x) + Math.abs(foe.y - sel.y) <= foe.range) {
        foe.status.overwatch = false;
        performAttack(state, foe, sel, 0, 'overwatch-shoots');
        sfx.hit();
        if (sel.dead) break;
      }
    }
    afterAction();
  }
}

function buttonAction(id) {
  if (screen !== 'battle' || state.phase !== 'player' || state.over) return;
  const sel = selected();
  if (id === 'endturn') { endTurn(); return; }
  if (!sel) return;
  if (id === 'wait') { sel.ap = 0; log(state, `${sel.name} waits.`); afterAction(); return; }
  if (sel.ap < 1) return;
  if (id === 'overwatch') {
    sel.ap -= 1; sel.status.overwatch = true;
    log(state, `${sel.name} sets overwatch.`); sfx.select(); afterAction(); return;
  }
  const slot = id === 'ability0' ? 0 : 1;
  const abilityIndex = sel.abilities[slot];
  const ab = ABILITIES[abilityIndex];
  const target = ['heal', 'shield', 'buff'].includes(ab.kind)
    ? alive(state, 'player').sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0]
    : previewTarget(state, sel);
  if (useAbility(state, sel, abilityIndex, target)) {
    ab.kind === 'heal' ? sfx.heal() : sfx.hit();
    afterAction();
  } else {
    log(state, `${ab.name} is on cooldown (${sel.cooldowns[abilityIndex] || 0} turns).`);
  }
}

function endTurn() {
  if (state.phase !== 'player' || state.over) return;
  state.phase = 'enemy';
  sfx.turn();
  tickStatuses(state, 'enemy');
  checkEnd(state);
  if (state.over) { screen = 'end'; return; }
  enemyQueue = alive(state, 'enemy').slice().sort((a, b) => b.initiative - a.initiative);
  enemyTimer = 0;
  announce('Enemy phase.');
}

function stepEnemyPhase(dt) {
  if (state.phase !== 'enemy') return;
  enemyTimer -= dt;
  if (enemyTimer > 0) return;
  enemyTimer = 0.45;
  const enemy = enemyQueue.shift();
  if (enemy) {
    aiAct(state, enemy);
    checkEnd(state);
    if (state.over) { screen = 'end'; state.won ? sfx.win() : sfx.lose(); }
    return;
  }
  // New player turn.
  state.turn += 1;
  state.phase = 'player';
  tickStatuses(state, 'player');
  for (const u of alive(state)) { u.ap = 2; u.move = u.baseMove ?? u.move; u.moved = false; }
  checkEnd(state);
  if (state.over) { screen = 'end'; state.won ? sfx.win() : sfx.lose(); return; }
  const ready = alive(state, 'player')[0];
  if (ready) { state.selectedId = ready.id; state.cursor = { x: ready.x, y: ready.y }; }
  log(state, `Turn ${state.turn}: your move.`);
  sfx.turn();
  announce(`Turn ${state.turn}. Your move.`);
}

function clickAction(p) {
  if (screen === 'start') { startBattle(mapIndex); return; }
  if (screen === 'map') {
    const node = mapNodeAt(p);
    if (node !== null) { mapIndex = node; state.mapIndex = node; sfx.select(); return; }
    if (inRect(p, 1020, 668, 204, 52)) startBattle(mapIndex);
    return;
  }
  if (screen === 'end') {
    if (inRect(p, W / 2 - 330, 600, 300, 52)) startBattle(mapIndex + 1);
    else if (inRect(p, W / 2 + 30, 600, 300, 52)) { screen = 'map'; state.mapIndex = mapIndex; }
  }
}

function keyAction(k) {
  if (screen === 'start') {
    if (k === 'Enter' || k === ' ') startBattle(mapIndex);
    if (k === 'm' || k === 'M') { screen = 'map'; state.mapIndex = mapIndex; }
    return;
  }
  if (screen === 'map') {
    if (k === 'ArrowRight') mapIndex = Math.min(23, mapIndex + 1);
    if (k === 'ArrowLeft') mapIndex = Math.max(0, mapIndex - 1);
    if (k === 'ArrowDown') mapIndex = Math.min(23, mapIndex + 4);
    if (k === 'ArrowUp') mapIndex = Math.max(0, mapIndex - 4);
    state.mapIndex = mapIndex;
    if (k === 'Enter') startBattle(mapIndex);
    if (k === 'Escape') screen = 'start';
    return;
  }
  if (screen === 'end') {
    if (k === 'Enter') startBattle(mapIndex + 1);
    if (k === 'm' || k === 'M') { screen = 'map'; state.mapIndex = mapIndex; }
    return;
  }
  // battle
  const cursor = state.cursor || { x: 0, y: 0 };
  if (k === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'ArrowRight') cursor.x = Math.min(11, cursor.x + 1);
  else if (k === 'ArrowUp') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'ArrowDown') cursor.y = Math.min(8, cursor.y + 1);
  else if (k === 'Enter') tileAction({ ...cursor });
  else if (k === 'Tab') nextHero();
  else if (k === '1') buttonAction('ability0');
  else if (k === '2') buttonAction('ability1');
  else if (k === 'o' || k === 'O') buttonAction('overwatch');
  else if (k === ' ') buttonAction('wait');
  else if (k === 'e' || k === 'E') endTurn();
  else if (k === 'm' || k === 'M') { screen = 'map'; state.mapIndex = mapIndex; }
  state.cursor = cursor;
  state.hover = { ...cursor };
}

// ---- deterministic screenshot staging -------------------------------------
function stageCover() {
  startBattle(12); // Sunken Gate, ruins, clear weather, rout objective
  const s = state;
  s.turn = 4; s.kills = 2;
  // Guarantee the tactical story: archer on a hill, commander in forest cover,
  // rogue flanking, fort to seize, river of ruins between the lines.
  s.terrain[3][4] = 'hill'; s.terrain[3][7] = 'forest'; s.terrain[4][6] = 'ruins'; s.terrain[3][6] = 'ruins';
  s.terrain[1][9] = 'forest'; s.terrain[5][9] = 'hill'; s.terrain[0][10] = 'ruins'; s.terrain[7][9] = 'forest'; s.terrain[2][10] = 'sand';
  s.terrain[2][6] = 'wall'; s.terrain[6][7] = 'water'; s.terrain[6][8] = 'bridge';
  s.terrain[1][5] = 'forest'; s.terrain[7][6] = 'swamp'; s.terrain[0][8] = 'sand';
  const heroes = alive(s, 'player');
  const heroSpots = [[5, 4], [4, 3], [3, 5], [7, 4], [4, 6], [2, 2]];
  heroes.forEach((u, i) => { u.x = heroSpots[i][0]; u.y = heroSpots[i][1]; u.ap = i === 2 ? 1 : 2; });
  heroes[0].hp = 24; heroes[0].status.shield = 8;
  heroes[1].status.blessed = 2; heroes[1].hp = 19;
  heroes[3].hp = 15;
  const foes = alive(s, 'enemy');
  const foeSpots = [[8, 2], [9, 3], [8, 5], [10, 6], [9, 7], [10, 1], [8, 7], [11, 4], [7, 3]];
  foes.forEach((u, i) => { const [x, y] = foeSpots[i % foeSpots.length]; u.x = x; u.y = y; });
  const commander = foes.find((u) => u.commander);
  commander.hp = 4; commander.status.poison = 2;
  foes[0].hp = Math.ceil(foes[0].maxHp * 0.6); foes[2].status.burn = 2;
  foes[4].status.overwatch = true;
  s.selectedId = heroes[1].id; // Kael the archer, shot priced on the commander
  s.hover = { x: commander.x, y: commander.y };
  s.cursor = { x: commander.x, y: commander.y };
  s.log = [
    'Mira unleashes Fireball II: 3 enemies caught in the blast.',
    'Serra holds the ruins: +30% cover, shield 8.',
    `Tomas flanks ${commander.name}: +10% to hit for Kael.`,
    'Turn 4: rout the enemy — commander exposed in the forest.',
  ];
  s.floaters = [
    { x: 8, y: 5, text: '-9', color: '#ffd76a', t: 0.25 },
  ];
}
function stageEnd() {
  stageCover();
  const s = state;
  s.won = true; s.over = true; s.turn = 7; s.kills = 9; s.heroesLost = 1;
  for (const u of alive(s, 'enemy')) { u.dead = true; u.hp = 0; }
  const heroes = alive(s, 'player');
  heroes[4].dead = true; heroes[4].hp = 0;
  heroes[0].hp = 18; heroes[0].kills = 3; heroes[1].kills = 4; heroes[2].hp = 9; heroes[2].kills = 2;
  screen = 'end';
}
if (shot === 'play') stageCover();
else if (shot === 'end') stageEnd();
else if (shot === 'map') { mapIndex = 12; state.mapIndex = 12; screen = 'map'; }
else if (shot === 'start') screen = 'start';

// ---- canvas scaling + loop -------------------------------------------------
let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  view = { scale, ox: (canvas.width - W * scale) / 2, oy: (canvas.height - H * scale) / 2 };
}
window.addEventListener('resize', resize);
resize();

attachInput(canvas, () => {
  const rect = canvas.getBoundingClientRect();
  const ratio = canvas.width / rect.width;
  return { scale: view.scale / ratio, ox: view.ox / ratio, oy: view.oy / ratio };
}, {
  screen: () => screen,
  hover: (tile) => { if (screen === 'battle' && tile) { state.hover = tile; state.cursor = tile; } },
  tile: tileAction,
  button: buttonAction,
  click: clickAction,
  key: keyAction,
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shot) {
    stepEnemyPhase(dt);
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < 1.3);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (screen === 'start') drawStart(ctx, state);
  else if (screen === 'map') drawMap(ctx, state);
  else if (screen === 'end') drawEnd(ctx, state);
  else drawBattle(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
