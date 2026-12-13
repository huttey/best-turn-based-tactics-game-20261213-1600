// render.js — all canvas drawing. The battle frame is the cover: grid with
// move/attack ranges, selected unit card, priced damage preview, action
// buttons, enemy intent, log, turn order, terrain legend and the counts
// strip, all readable in one 1280x800 frame. Also start / campaign / end.
import { TERRAIN, TERRAIN_BY_ID } from './terrain.js';
import { UNIT_TYPES, ENEMY_TYPES } from './units.js';
import { ABILITIES } from './abilities.js';
import { CHAPTERS, OBJECTIVES, SCORE_FORMULA } from './campaign.js';
import { MAPS, GRID_W, GRID_H } from './maps.js';
import { alive, byId, dist, hitPreview, moveRange, attackTiles, terrainAt, turnOrder, battleScore, unitAt } from './engine.js';
import { enemyIntents } from './ai.js';

export const W = 1280, H = 800;
export const BOARD = { x: 16, y: 104, tile: 62 };
export const PANEL_X = 772, PANEL_W = 492;
export const BUTTON_RECTS = [
  { id: 'ability0', x: PANEL_X, y: 398, w: 240, h: 40 },
  { id: 'ability1', x: PANEL_X + 252, y: 398, w: 240, h: 40 },
  { id: 'overwatch', x: PANEL_X, y: 444, w: 158, h: 40 },
  { id: 'wait', x: PANEL_X + 166, y: 444, w: 158, h: 40 },
  { id: 'endturn', x: PANEL_X + 332, y: 444, w: 160, h: 40 },
];
export const COUNTS = `${MAPS.length} MAPS · ${CHAPTERS.length} CHAPTERS · ${UNIT_TYPES.length} UNIT TYPES · ${ABILITIES.length} ABILITIES · ${ENEMY_TYPES.length} ENEMY TYPES · ${TERRAIN.length} TERRAIN · ${OBJECTIVES.length} OBJECTIVES`;

const INK = '#eef2f8', DIM = '#a9b6c8', GOLD = '#ffd76a', TEAL = '#2fd4c4', RED = '#ff6b5e', PANEL = '#161d2a', LINE = '#2c3a52';
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h, fill = PANEL) { rr(c, x, y, w, h, 8); c.fillStyle = fill; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1.5; c.stroke(); }
function text(c, str, x, y, size = 14, color = INK, bold = false, align = 'left') {
  c.font = `${bold ? '700 ' : ''}${size}px Arial, Helvetica, sans-serif`;
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(str, x, y);
}
function wrap(c, str, x, y, maxW, size, color, lh = size + 4) {
  c.font = `${size}px Arial, Helvetica, sans-serif`;
  const words = str.split(' '); let line = ''; let yy = y;
  for (const word of words) {
    if (c.measureText(`${line} ${word}`).width > maxW && line) { text(c, line, x, yy, size, color); yy += lh; line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) text(c, line, x, yy, size, color);
  return yy + lh;
}
export function tileCenter(x, y) { return { x: BOARD.x + x * BOARD.tile + BOARD.tile / 2, y: BOARD.y + y * BOARD.tile + BOARD.tile / 2 }; }

function drawTerrainTile(c, id, px, py, t, checker) {
  const terr = TERRAIN_BY_ID[id];
  c.fillStyle = checker ? terr.color : terr.dark; c.fillRect(px, py, t, t);
  c.save(); c.beginPath(); c.rect(px, py, t, t); c.clip();
  if (id === 'forest') {
    c.fillStyle = '#173d1e';
    for (const [ox, oy, s] of [[16, 34, 15], [34, 26, 19], [46, 40, 13]]) {
      c.beginPath(); c.moveTo(px + ox, py + oy - s); c.lineTo(px + ox - s * 0.6, py + oy); c.lineTo(px + ox + s * 0.6, py + oy); c.closePath(); c.fill();
    }
  } else if (id === 'hill') {
    c.strokeStyle = '#5d4f34'; c.lineWidth = 3;
    for (const oy of [24, 38]) { c.beginPath(); c.moveTo(px + 14, py + oy); c.lineTo(px + 31, py + oy - 12); c.lineTo(px + 48, py + oy); c.stroke(); }
  } else if (id === 'water') {
    c.strokeStyle = '#7fc4e8'; c.lineWidth = 2.5;
    for (const oy of [20, 34, 48]) { c.beginPath(); for (let i = 0; i <= 4; i++) c.lineTo(px + 8 + i * 12, py + oy + (i % 2 ? -4 : 4)); c.stroke(); }
  } else if (id === 'wall') {
    c.fillStyle = '#767d8f'; c.fillRect(px + 4, py + 10, t - 8, t - 16);
    c.strokeStyle = '#3d4252'; c.lineWidth = 2;
    for (const oy of [24, 38, 52]) { c.beginPath(); c.moveTo(px + 4, py + oy); c.lineTo(px + t - 4, py + oy); c.stroke(); }
    for (const ox of [20, 38]) { c.beginPath(); c.moveTo(px + ox, py + 10); c.lineTo(px + ox, py + t - 6); c.stroke(); }
  } else if (id === 'ruins') {
    c.fillStyle = '#9a8d7a';
    c.fillRect(px + 10, py + 18, 10, 34); c.fillRect(px + 26, py + 30, 10, 22); c.fillRect(px + 42, py + 14, 10, 38);
    c.fillStyle = '#7d7160'; c.fillRect(px + 6, py + 10, 50, 7);
  } else if (id === 'fort') {
    c.fillStyle = '#a3987d'; c.fillRect(px + 8, py + 16, t - 16, t - 22);
    c.fillStyle = '#8a7f66';
    for (let i = 0; i < 4; i++) c.fillRect(px + 8 + i * 13, py + 8, 8, 10);
    c.fillStyle = '#4a4234'; c.fillRect(px + 25, py + 34, 12, 20);
    text(c, 'FORT', px + t / 2, py + 30, 10, '#2e2a20', true, 'center');
  } else if (id === 'lava') {
    c.fillStyle = '#e86a2a';
    for (const [ox, oy, r] of [[18, 22, 9], [40, 38, 12], [24, 50, 7]]) { c.beginPath(); c.arc(px + ox, py + oy, r, 0, 7); c.fill(); }
    c.fillStyle = '#ffc46a';
    for (const [ox, oy, r] of [[18, 22, 4], [40, 38, 5]]) { c.beginPath(); c.arc(px + ox, py + oy, r, 0, 7); c.fill(); }
  } else if (id === 'road' || id === 'bridge') {
    c.strokeStyle = id === 'road' ? '#8a7554' : '#6e5638'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(px, py + t / 2); c.lineTo(px + t, py + t / 2); c.stroke();
    if (id === 'bridge') { c.lineWidth = 3; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(px + i * 13, py + 12); c.lineTo(px + i * 13, py + t - 12); c.stroke(); } }
  } else if (id === 'swamp') {
    c.fillStyle = '#2c4433';
    for (const [ox, oy] of [[16, 24], [40, 40], [26, 50]]) { c.beginPath(); c.ellipse(px + ox, py + oy, 11, 5, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#6f9a5f'; c.lineWidth = 2;
    for (const ox of [14, 30, 46]) { c.beginPath(); c.moveTo(px + ox, py + 52); c.lineTo(px + ox + 3, py + 34); c.stroke(); }
  } else if (id === 'sand') {
    c.strokeStyle = '#c4a26e'; c.lineWidth = 2.5;
    for (const oy of [24, 42]) { c.beginPath(); c.arc(px + 31, py + oy + 10, 20, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  } else {
    c.fillStyle = 'rgba(255,255,255,0.07)';
    for (const [ox, oy] of [[14, 18], [44, 30], [26, 48]]) c.fillRect(px + ox, py + oy, 5, 2);
  }
  c.restore();
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
}

function drawUnit(c, s, u) {
  const { x: cx, y: cy } = tileCenter(u.x, u.y);
  const t = BOARD.tile;
  const isPlayer = u.side === 'player';
  const selected = s.selectedId === u.id;
  // shadow + token
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(cx, cy + 16, 19, 7, 0, 0, 7); c.fill();
  const grad = c.createRadialGradient(cx - 6, cy - 10, 4, cx, cy - 2, 24);
  grad.addColorStop(0, isPlayer ? '#3fe0d0' : '#ff8a76');
  grad.addColorStop(1, isPlayer ? '#0f6e7d' : '#8c2318');
  c.fillStyle = grad; c.beginPath(); c.arc(cx, cy - 4, 20, 0, 7); c.fill();
  c.lineWidth = selected ? 4 : 2.5; c.strokeStyle = selected ? GOLD : (isPlayer ? '#b8fff6' : '#ffd0c8'); c.stroke();
  text(c, u.glyph, cx, cy + 4, 21, '#ffffff', true, 'center');
  if (u.commander) {
    c.fillStyle = GOLD; c.beginPath();
    c.moveTo(cx - 11, cy - 26); c.lineTo(cx - 6, cy - 35); c.lineTo(cx, cy - 27); c.lineTo(cx + 6, cy - 35); c.lineTo(cx + 11, cy - 26); c.closePath(); c.fill();
  }
  // AP pips
  if (isPlayer && s.phase === 'player') {
    for (let i = 0; i < 2; i++) {
      c.fillStyle = i < u.ap ? GOLD : 'rgba(255,255,255,0.25)';
      c.beginPath(); c.arc(cx - 16 + i * 9, cy - 20, 3.4, 0, 7); c.fill();
    }
  }
  // status badges
  const badges = [];
  if (u.status.shield) badges.push([`S${u.status.shield}`, '#1d5f86']);
  if (u.status.poison) badges.push(['PSN', '#3d7a24']);
  if (u.status.burn) badges.push(['BRN', '#a03d14']);
  if (u.status.stun) badges.push(['STN', '#6a4a9e']);
  if (u.status.overwatch) badges.push(['OW', '#8a6d1d']);
  if (u.status.blessed) badges.push(['BLS', '#7a6a1d']);
  badges.slice(0, 2).forEach(([label, color], i) => {
    rr(c, cx + 8, cy - 26 + i * 13, 30, 11, 3); c.fillStyle = color; c.fill();
    text(c, label, cx + 23, cy - 17 + i * 13, 8.5, '#fff', true, 'center');
  });
  // HP bar + numbers
  const bw = 46, bx = cx - bw / 2, by = cy + 18;
  c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(bx - 1, by - 1, bw + 2, 9);
  const frac = Math.max(0, u.hp / u.maxHp);
  c.fillStyle = frac > 0.5 ? '#5ee06e' : frac > 0.25 ? '#ffc94d' : '#ff5e4d';
  c.fillRect(bx, by, bw * frac, 7);
  text(c, `${u.hp}/${u.maxHp}`, cx, by + 7, 9, '#fff', true, 'center');
  // name plate
  c.fillStyle = 'rgba(5,8,14,0.72)'; c.fillRect(cx - t / 2 + 2, cy + t / 2 - 13, t - 4, 12);
  text(c, u.name, cx, cy + t / 2 - 3.5, 10, isPlayer ? '#c9fff8' : '#ffd9d2', true, 'center');
}

function brackets(c, x, y, t, color) {
  const px = BOARD.x + x * t, py = BOARD.y + y * t, L = 14;
  c.strokeStyle = color; c.lineWidth = 3.5;
  for (const [ox, oy, dx, dy] of [[2, 2, 1, 1], [t - 2, 2, -1, 1], [2, t - 2, 1, -1], [t - 2, t - 2, -1, -1]]) {
    c.beginPath(); c.moveTo(px + ox + dx * L, py + oy); c.lineTo(px + ox, py + oy); c.lineTo(px + ox, py + oy + dy * L); c.stroke();
  }
}

export function previewTarget(s, sel) {
  if (!sel) return null;
  const hovered = s.hover ? unitAt(s, s.hover.x, s.hover.y) : null;
  if (hovered && hovered.side !== sel.side) return hovered;
  const foes = alive(s, sel.side === 'player' ? 'enemy' : 'player');
  return foes.slice().sort((a, b) => dist(sel, a) - dist(sel, b))[0] || null;
}

function drawTopBar(c, s) {
  c.fillStyle = '#0b0e14'; c.fillRect(0, 0, W, H);
  text(c, 'ASHEN BANNER', 16, 32, 29, GOLD, true);
  text(c, 'turn-based tactics atlas', 18, 52, 13.5, DIM, true);
  const objective = OBJECTIVES[s.map.objective];
  text(c, `${s.map.chapterName.split('—')[0].trim()} · ${s.map.name}`, 470, 26, 15, INK, true);
  text(c, `Objective: ${objective.title} — ${objective.text}`, 470, 48, 13.5, TEAL);
  rr(c, 1052, 8, 212, 46, 8); c.fillStyle = s.phase === 'player' ? '#123c38' : '#4a1d16'; c.fill();
  c.strokeStyle = s.phase === 'player' ? TEAL : RED; c.lineWidth = 1.5; c.stroke();
  text(c, `TURN ${s.turn}/${s.map.turnLimit} · ${s.phase === 'player' ? 'YOUR MOVE' : 'ENEMY PHASE'}`, 1158, 28, 14.5, INK, true, 'center');
  text(c, `Weather: ${s.weather.name} (${s.weather.note})`, 1158, 47, 11.5, DIM, false, 'center');
  // counts strip
  rr(c, 16, 60, W - 32, 36, 8); c.fillStyle = '#1d2740'; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 1.5; c.stroke();
  text(c, COUNTS, W / 2, 84, 19, GOLD, true, 'center');
}

function drawBoard(c, s, sel, target) {
  const t = BOARD.tile;
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    drawTerrainTile(c, s.terrain[y][x], BOARD.x + x * t, BOARD.y + y * t, t, (x + y) % 2 === 0);
  }
  // seize marker
  const sz = tileCenter(s.map.seizeTile.x, s.map.seizeTile.y);
  c.strokeStyle = GOLD; c.lineWidth = 2.5; c.setLineDash([6, 4]);
  c.strokeRect(BOARD.x + s.map.seizeTile.x * t + 4, BOARD.y + s.map.seizeTile.y * t + 4, t - 8, t - 8);
  c.setLineDash([]);
  text(c, 'SEIZE', sz.x, BOARD.y + s.map.seizeTile.y * t + 13, 9.5, GOLD, true, 'center');
  if (sel && sel.side === 'player' && s.phase === 'player' && !s.over) {
    if (sel.ap >= 1) {
      for (const k of moveRange(s, sel).keys()) {
        const [x, y] = k.split(',').map(Number);
        c.fillStyle = 'rgba(64,150,255,0.30)'; c.fillRect(BOARD.x + x * t + 2, BOARD.y + y * t + 2, t - 4, t - 4);
        c.fillStyle = 'rgba(220,240,255,0.9)'; c.beginPath(); c.arc(BOARD.x + x * t + t / 2, BOARD.y + y * t + t / 2, 4, 0, 7); c.fill();
      }
    }
    for (const tile of attackTiles(s, sel)) {
      c.strokeStyle = 'rgba(255,80,64,0.95)'; c.lineWidth = 2.5;
      c.strokeRect(BOARD.x + tile.x * t + 5, BOARD.y + tile.y * t + 5, t - 10, t - 10);
    }
  }
  if (s.cursor) brackets(c, s.cursor.x, s.cursor.y, t, 'rgba(255,255,255,0.55)');
  for (const u of alive(s)) drawUnit(c, s, u);
  if (sel) brackets(c, sel.x, sel.y, t, GOLD);
  if (sel && target) {
    brackets(c, target.x, target.y, t, RED);
    const a = tileCenter(sel.x, sel.y), b = tileCenter(target.x, target.y);
    const p = hitPreview(s, sel, target);
    c.strokeStyle = p.inRange && p.los ? RED : 'rgba(255,255,255,0.4)';
    c.lineWidth = 2.5; c.setLineDash([7, 5]);
    c.beginPath(); c.moveTo(a.x, a.y - 6); c.lineTo(b.x, b.y - 6); c.stroke(); c.setLineDash([]);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 16;
    const label = p.inRange ? `${p.chance}% · ${p.damage} dmg${p.kills ? ' · KILL' : ''}` : `out of range (${dist(sel, target)}/${sel.range})`;
    c.font = '700 13px Arial'; const w = c.measureText(label).width + 16;
    rr(c, mx - w / 2, my - 15, w, 22, 6); c.fillStyle = 'rgba(20,8,6,0.88)'; c.fill();
    c.strokeStyle = RED; c.lineWidth = 1.5; c.stroke();
    text(c, label, mx, my, 13, '#ffe2dc', true, 'center');
  }
  // floaters
  for (const f of s.floaters) {
    const p = tileCenter(f.x, f.y);
    text(c, f.text, p.x, p.y - 34 - f.t * 22, 16, f.color, true, 'center');
  }
  // range legend on board corner
  rr(c, BOARD.x + 6, BOARD.y + GRID_H * t - 30, 330, 24, 6); c.fillStyle = 'rgba(5,8,14,0.78)'; c.fill();
  c.fillStyle = 'rgba(64,150,255,0.8)'; c.fillRect(BOARD.x + 14, BOARD.y + GRID_H * t - 23, 14, 10);
  text(c, 'move range', BOARD.x + 33, BOARD.y + GRID_H * t - 14, 12, INK);
  c.strokeStyle = RED; c.lineWidth = 2; c.strokeRect(BOARD.x + 118, BOARD.y + GRID_H * t - 24, 14, 12);
  text(c, 'attack range', BOARD.x + 137, BOARD.y + GRID_H * t - 14, 12, INK);
  text(c, `heroes ${alive(s, 'player').length} · foes ${alive(s, 'enemy').length}`, BOARD.x + 330, BOARD.y + GRID_H * t - 14, 12, GOLD, true, 'right');
}

function drawSelectedCard(c, s, sel) {
  panel(c, PANEL_X, 104, PANEL_W, 124);
  if (!sel) { text(c, 'Select a hero', PANEL_X + 14, 140, 18, INK, true); return; }
  const isPlayer = sel.side === 'player';
  c.fillStyle = isPlayer ? '#0f6e7d' : '#8c2318';
  c.beginPath(); c.arc(PANEL_X + 34, 140, 24, 0, 7); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2.5; c.stroke();
  text(c, sel.glyph, PANEL_X + 34, 148, 24, '#fff', true, 'center');
  text(c, `${sel.name} — ${sel.typeName}${sel.commander ? ' (COMMANDER)' : ''}`, PANEL_X + 68, 132, 19, INK, true);
  text(c, `${sel.weapon} · on ${terrainAt(s, sel.x, sel.y).name} (${terrainAt(s, sel.x, sel.y).note})`, PANEL_X + 68, 152, 13, DIM);
  // HP bar
  const bx = PANEL_X + 68, bw = PANEL_W - 84;
  c.fillStyle = '#0b0e14'; c.fillRect(bx, 160, bw, 14);
  c.fillStyle = sel.hp / sel.maxHp > 0.5 ? '#5ee06e' : sel.hp / sel.maxHp > 0.25 ? '#ffc94d' : '#ff5e4d';
  c.fillRect(bx, 160, bw * Math.max(0, sel.hp / sel.maxHp), 14);
  text(c, `HP ${sel.hp}/${sel.maxHp}${sel.status.shield ? ` +${sel.status.shield} shield` : ''}`, bx + bw / 2, 171.5, 11.5, '#fff', true, 'center');
  const stats = [['ATK', sel.atk], ['DEF', sel.def], ['MOV', sel.move], ['RNG', sel.range], ['INIT', sel.initiative], ['MORALE', sel.morale], ['AP', `${sel.ap}/2`], ['KILLS', sel.kills]];
  stats.forEach(([label, value], i) => {
    const x = PANEL_X + 14 + i * 60;
    text(c, label, x, 196, 10.5, DIM, true);
    text(c, String(value), x, 216, 18, i === 6 && sel.ap === 0 ? RED : INK, true);
  });
}

function drawPreview(c, s, sel, target) {
  panel(c, PANEL_X, 236, PANEL_W, 154, '#1a1626');
  if (!sel || !target) { text(c, 'No target in sight.', PANEL_X + 14, 286, 15, DIM); return; }
  const p = hitPreview(s, sel, target);
  text(c, 'PRICED DECISION', PANEL_X + 14, 258, 12, GOLD, true);
  text(c, `${sel.name} > ${target.name} · ${target.typeName} · HP ${target.hp}/${target.maxHp}`, PANEL_X + 150, 258, 13.5, INK, true);
  const big = p.inRange && p.los
    ? `ATTACK ${p.chance}% · ${p.damage} dmg · crit ${p.critChance}% for ${p.critDamage}${p.kills ? ' · KILLS' : ''}`
    : !p.los ? 'NO LINE OF SIGHT — wall blocks the shot'
    : `OUT OF RANGE — ${dist(sel, target)} tiles away, range ${sel.range}: move first`;
  text(c, big, PANEL_X + 14, 286, 17.5, p.kills && p.inRange ? '#8aff9a' : '#ffb35c', true);
  text(c, `expected value ${p.expected} dmg · defender DEF ${target.def} + terrain ${terrainAt(s, target.x, target.y).def} · morale ${target.morale}`, PANEL_X + 14, 306, 12.5, DIM);
  // modifier breakdown, two columns
  p.parts.slice(0, 8).forEach(([label, value], i) => {
    const x = PANEL_X + 14 + (i % 2) * 246, y = 328 + Math.floor(i / 2) * 17;
    text(c, label, x, y, 12.5, DIM);
    text(c, value >= 0 ? `+${value}` : String(value), x + 228, y, 12.5, value >= 0 ? '#8aff9a' : RED, true, 'right');
  });
  const ab = ABILITIES[sel.abilities[0]];
  text(c, `vs ${ab.name} (${ab.blurb}) · vs Overwatch (shoot first mover) · vs Wait`, PANEL_X + 14, 382, 12.5, TEAL);
}

function drawButtons(c, s, sel) {
  const labels = {};
  if (sel) {
    sel.abilities.forEach((idx, i) => {
      const ab = ABILITIES[idx]; const cd = sel.cooldowns[idx] || 0;
      labels[`ability${i}`] = `[${i + 1}] ${ab.name}${cd ? ` (cd ${cd})` : ''} — ${ab.blurb}`;
    });
  }
  labels.overwatch = '[O] Overwatch'; labels.wait = '[Space] Wait'; labels.endturn = 'END TURN [E]';
  for (const b of BUTTON_RECTS) {
    const isEnd = b.id === 'endturn';
    const disabled = s.phase !== 'player' || s.over || (sel && sel.ap < 1 && b.id !== 'endturn' && b.id !== 'wait');
    rr(c, b.x, b.y, b.w, b.h, 8);
    c.fillStyle = isEnd ? '#7a4a12' : '#1d2c44'; c.fill();
    c.strokeStyle = isEnd ? GOLD : TEAL; c.lineWidth = 1.5; c.stroke();
    text(c, labels[b.id] || b.id, b.x + b.w / 2, b.y + 25, b.w > 200 ? 13 : 14.5, disabled ? '#6b7a90' : INK, true, 'center');
  }
}

function drawIntentAndLog(c, s) {
  panel(c, PANEL_X, 492, PANEL_W, 92, '#221418');
  text(c, 'ENEMY INTENT — what the AI will do next', PANEL_X + 14, 514, 13, RED, true);
  enemyIntents(s, 4).forEach((intent, i) => {
    text(c, intent.text, PANEL_X + 14, 534 + i * 14.5, 12.5, '#f3d9d4');
  });
  panel(c, PANEL_X, 592, PANEL_W, 70);
  text(c, 'BATTLE LOG', PANEL_X + 14, 610, 11.5, GOLD, true);
  s.log.slice(0, 3).forEach((line, i) => {
    text(c, line.length > 74 ? `${line.slice(0, 73)}…` : line, PANEL_X + 14, 628 + i * 14, 11.5, DIM);
  });
}

function drawBottom(c, s, sel) {
  const y = 672, h = 116;
  panel(c, 16, y, 744, h);
  text(c, 'TURN ORDER — initiative, highest acts first', 30, y + 22, 13, GOLD, true);
  text(c, 'click hero · Tab next · arrows+Enter · 1/2 abilities · O overwatch · E end turn · M map', 746, y + 22, 11.5, DIM, false, 'right');
  turnOrder(s).slice(0, 16).forEach((u, i) => {
    const col = i % 8, row = Math.floor(i / 8);
    const x = 30 + col * 90, yy = y + 32 + row * 36;
    rr(c, x, yy, 84, 30, 6);
    c.fillStyle = u.side === 'player' ? '#123c38' : '#3d1a16'; c.fill();
    c.strokeStyle = sel && u.id === sel.id ? GOLD : (u.side === 'player' ? TEAL : RED);
    c.lineWidth = sel && u.id === sel.id ? 2.5 : 1.2; c.stroke();
    text(c, `${u.glyph} ${u.name}`, x + 6, yy + 14, 11, INK, true);
    text(c, `init ${u.initiative} · ${u.hp}hp`, x + 6, yy + 26, 9.5, DIM);
  });
  text(c, SCORE_FORMULA, 30, y + h - 8, 11, DIM);
  // terrain legend
  panel(c, PANEL_X, y, PANEL_W, h);
  text(c, 'TERRAIN — 12 types, all with real rules', PANEL_X + 14, y + 22, 13, GOLD, true);
  TERRAIN.forEach((terr, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = PANEL_X + 14 + col * 164, yy = y + 34 + row * 24;
    c.fillStyle = terr.color; c.fillRect(x, yy - 11, 16, 14);
    c.strokeStyle = LINE; c.strokeRect(x, yy - 11, 16, 14);
    text(c, `${terr.name}`, x + 21, yy, 11.5, INK, true);
    text(c, terr.note, x + 21, yy + 11, 9, DIM);
  });
}

export function drawBattle(c, s) {
  const sel = byId(s, s.selectedId) || alive(s, 'player')[0];
  const target = previewTarget(s, sel);
  drawTopBar(c, s);
  drawBoard(c, s, sel, target);
  drawSelectedCard(c, s, sel);
  drawPreview(c, s, sel, target);
  drawButtons(c, s, sel);
  drawIntentAndLog(c, s);
  drawBottom(c, s, sel);
}

export function drawStart(c, s) {
  c.fillStyle = '#0b0e14'; c.fillRect(0, 0, W, H);
  // backdrop: faint terrain strip
  TERRAIN.forEach((terr, i) => drawTerrainTile(c, terr.id, i * 108, 690, 108, i % 2 === 0));
  c.fillStyle = 'rgba(11,14,20,0.55)'; c.fillRect(0, 680, W, 120);
  text(c, 'ASHEN BANNER', W / 2, 92, 64, GOLD, true, 'center');
  text(c, 'TURN-BASED TACTICS ATLAS — every number on this screen is real game data', W / 2, 126, 18, TEAL, true, 'center');
  rr(c, 90, 142, W - 180, 40, 8); c.fillStyle = '#1d2740'; c.fill(); c.strokeStyle = GOLD; c.stroke();
  text(c, COUNTS, W / 2, 168, 19, GOLD, true, 'center');
  const boxes = [
    [`${MAPS.length} MAPS`, '6 chapters, river / forest /\nruins / lava / snow layouts'],
    [`${UNIT_TYPES.length} UNIT TYPES`, '12 classes x Recruit to Legend\nKnight, Mage, Rogue, Bard...'],
    [`${ABILITIES.length} ABILITIES`, 'fireball, mend, dash, stun,\npoison, overwatch, execution'],
    [`${ENEMY_TYPES.length} ENEMY TYPES`, '30 species x 6 variants\nFeral Goblin to Nightmare Dragon'],
    [`${OBJECTIVES.length} OBJECTIVES`, 'rout, seize, survive, protect,\nassassinate, escape, hold'],
  ];
  boxes.forEach(([title, body], i) => {
    const x = 40 + i * 244;
    panel(c, x, 198, 228, 96);
    text(c, title, x + 114, 230, 19, GOLD, true, 'center');
    body.split('\n').forEach((line, j) => text(c, line, x + 114, 254 + j * 18, 13, DIM, false, 'center'));
  });
  // chapters
  panel(c, 40, 310, 590, 210);
  text(c, 'THE CAMPAIGN', 60, 338, 16, GOLD, true);
  CHAPTERS.forEach((ch, i) => {
    const maps = MAPS.filter((m) => m.chapter === i).map((m) => m.name).join(' · ');
    c.fillStyle = ch.color; c.fillRect(60, 354 + i * 27 - 11, 14, 14);
    text(c, ch.name, 82, 354 + i * 27, 14.5, INK, true);
    text(c, maps, 82, 354 + i * 27 + 12, 10.5, DIM);
  });
  // how to play
  panel(c, 650, 310, 590, 210);
  text(c, 'HOW IT PLAYS', 670, 338, 16, GOLD, true);
  const lines = [
    'Click a hero: blue tiles = move range (terrain costs),',
    'red rings = attack range, walls block line of sight.',
    'Hover any enemy: the shot is priced — hit %, damage,',
    'crit, and every modifier (cover, height, flank, weather).',
    '2 action points per hero. Abilities, overwatch reaction',
    'fire, poison / burn / shield / stun / blessed statuses.',
    'Enemy AI telegraphs intent, focus-fires the wounded,',
    'takes cover. Heroes who fall are gone — permadeath.',
    'Keys: Tab next hero · 1/2 abilities · O overwatch · E end turn',
  ];
  lines.forEach((line, i) => text(c, line, 670, 362 + i * 17.5, 13.5, INK));
  // class roster glyphs
  panel(c, 40, 532, 1200, 92);
  text(c, '12 CLASSES x 4 RANKS = 48 UNIT TYPES', 60, 558, 14, GOLD, true);
  const classes = UNIT_TYPES.filter((u) => u.rank === 'Legend');
  classes.forEach((u, i) => {
    const x = 78 + i * 98, y = 592;
    c.fillStyle = '#0f6e7d'; c.beginPath(); c.arc(x, y - 6, 19, 0, 7); c.fill();
    c.strokeStyle = TEAL; c.lineWidth = 2; c.stroke();
    text(c, u.glyph, x, y + 1, 18, '#fff', true, 'center');
    text(c, u.cls, x, y + 26, 11.5, DIM, true, 'center');
  });
  rr(c, W / 2 - 260, 636, 520, 44, 10); c.fillStyle = '#7a4a12'; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, 'PRESS ENTER OR CLICK — TO BATTLE', W / 2, 665, 20, INK, true, 'center');
}

export function drawMap(c, s) {
  c.fillStyle = '#0b0e14'; c.fillRect(0, 0, W, H);
  text(c, 'CAMPAIGN MAP', 40, 52, 36, GOLD, true);
  text(c, `${MAPS.length} maps · ${CHAPTERS.length} chapters · pick a battlefield (click, or arrows + Enter)`, 360, 52, 16, DIM);
  rr(c, 40, 66, W - 80, 34, 8); c.fillStyle = '#1d2740'; c.fill(); c.strokeStyle = GOLD; c.stroke();
  text(c, COUNTS, W / 2, 89, 17, GOLD, true, 'center');
  const selected = s.mapIndex ?? s.map.index;
  CHAPTERS.forEach((ch, ci) => {
    const y = 118 + ci * 104;
    text(c, ch.name, 40, y + 18, 14, ch.color, true);
    MAPS.filter((m) => m.chapter === ci).forEach((m, slot) => {
      const x = 40 + slot * 238, w = 224, h = 80;
      if (slot < 3) { c.strokeStyle = LINE; c.lineWidth = 3; c.beginPath(); c.moveTo(x + w, y + 38); c.lineTo(x + w + 14, y + 38); c.stroke(); }
      panel(c, x, y + 24, w, h, m.index === selected ? '#24365c' : PANEL);
      if (m.index === selected) { rr(c, x, y + 24, w, h, 8); c.strokeStyle = GOLD; c.lineWidth = 3; c.stroke(); }
      text(c, `${m.index + 1}. ${m.name}`, x + 12, y + 48, 15, INK, true);
      const obj = OBJECTIVES[m.objective];
      text(c, obj.title, x + 12, y + 66, 11.5, TEAL);
      text(c, `${m.enemies.length} foes · ${m.weather} · ${m.turnLimit} turns · par ${m.par}`, x + 12, y + 84, 11.5, DIM);
    });
  });
  // selected detail on the right
  const m = MAPS[selected];
  panel(c, 1004, 118, 236, 624, '#1a1626');
  text(c, 'SELECTED', 1020, 150, 13, GOLD, true);
  wrap(c, m.name, 1020, 178, 205, 20, INK, 24);
  const obj = OBJECTIVES[m.objective];
  let yy = wrap(c, `${m.chapterName}. Objective: ${obj.title} — ${obj.text}. Bonus ${obj.bonus}.`, 1020, 232, 205, 13, DIM, 18);
  yy = wrap(c, `Weather ${m.weather}. Turn limit ${m.turnLimit}. Enemy force: ${m.enemies.map((i) => ENEMY_TYPES[i].name).join(', ')}.`, 1020, yy + 8, 205, 12.5, INK, 17);
  yy = wrap(c, `Your banner: ${m.roster.map((i) => UNIT_TYPES[i].name).join(', ')}.`, 1020, yy + 8, 205, 12.5, TEAL, 17);
  rr(c, 1020, 668, 204, 52, 10); c.fillStyle = '#7a4a12'; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, 'DEPLOY [Enter]', 1122, 701, 18, INK, true, 'center');
}

export function drawEnd(c, s) {
  c.fillStyle = '#0b0e14'; c.fillRect(0, 0, W, H);
  const score = battleScore(s);
  text(c, s.won ? 'VICTORY' : 'DEFEAT', W / 2, 96, 68, s.won ? GOLD : RED, true, 'center');
  text(c, `${s.map.name} — ${OBJECTIVES[s.map.objective].title} · ${s.won ? 'objective complete' : 'the banner falls, but the atlas remembers'}`, W / 2, 132, 17, DIM, false, 'center');
  rr(c, 190, 150, W - 380, 38, 8); c.fillStyle = '#1d2740'; c.fill(); c.strokeStyle = GOLD; c.stroke();
  text(c, COUNTS, W / 2, 175, 17, GOLD, true, 'center');
  panel(c, 90, 208, 520, 330);
  text(c, 'SCORE BREAKDOWN', 116, 242, 17, GOLD, true);
  const rows = [
    ['Enemies defeated', `${score.kills} x 100`, score.kills * 100],
    ['Objective bonus', s.won ? 'complete' : 'failed', score.objectiveBonus],
    ['Hero HP kept', `${score.hpKept} x 2`, score.hpKept * 2],
    ['Average morale', `${score.morale} x 1`, score.morale],
    ['Turns taken', `${score.turns} x -25`, -score.turns * 25],
    ['Heroes lost (permadeath)', `${score.heroesLost} x -300`, -score.heroesLost * 300],
  ];
  rows.forEach(([label, how, value], i) => {
    const y = 282 + i * 36;
    text(c, label, 116, y, 15.5, INK);
    text(c, how, 420, y, 13.5, DIM, false, 'right');
    text(c, value >= 0 ? `+${value}` : String(value), 584, y, 16, value >= 0 ? '#8aff9a' : RED, true, 'right');
  });
  c.strokeStyle = LINE; c.beginPath(); c.moveTo(116, 492); c.lineTo(584, 492); c.stroke();
  text(c, 'TOTAL SCORE', 116, 528, 20, GOLD, true);
  text(c, String(score.total), 584, 528, 30, GOLD, true, 'right');
  panel(c, 640, 208, 550, 330);
  text(c, 'THE BANNER AFTER BATTLE', 666, 242, 17, GOLD, true);
  s.units.filter((u) => u.side === 'player').forEach((u, i) => {
    const y = 280 + i * 40;
    c.fillStyle = u.dead ? '#3a3f4a' : '#0f6e7d'; c.beginPath(); c.arc(692, y - 6, 16, 0, 7); c.fill();
    text(c, u.glyph, 692, y, 15, '#fff', true, 'center');
    text(c, `${u.name} — ${u.typeName}`, 718, y, 15, u.dead ? DIM : INK, true);
    text(c, u.dead ? 'FALLEN — permadeath, struck from the roster' : `HP ${u.hp}/${u.maxHp} · ${u.kills} kills · morale ${u.morale}${u.hp < u.maxHp * 0.4 ? ' · wounded, rests next map' : ''}`, 718, y + 17, 12, u.dead ? RED : DIM);
  });
  text(c, `Enemy commander ${s.units.find((u) => u.commander)?.name || ''}: ${s.units.find((u) => u.commander)?.dead ? 'slain' : 'escaped'} · kills ${score.kills}/${s.map.enemies.length} · turns ${score.turns}/${s.map.turnLimit}`, 666, 528, 13, DIM);
  text(c, SCORE_FORMULA, W / 2, 576, 13.5, DIM, false, 'center');
  rr(c, W / 2 - 330, 600, 300, 52, 10); c.fillStyle = '#7a4a12'; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, s.map.index < MAPS.length - 1 ? 'NEXT MAP [Enter]' : 'CAMPAIGN COMPLETE', W / 2 - 180, 634, 18, INK, true, 'center');
  rr(c, W / 2 + 30, 600, 300, 52, 10); c.fillStyle = '#1d2c44'; c.fill(); c.strokeStyle = TEAL; c.lineWidth = 2; c.stroke();
  text(c, 'CAMPAIGN MAP [M]', W / 2 + 180, 634, 18, INK, true, 'center');
  text(c, 'Heroes who fell stay fallen. Wounded heroes rest. The next battlefield is already drawn.', W / 2, 692, 14, DIM, false, 'center');
}
