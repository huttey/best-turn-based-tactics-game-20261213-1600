// engine.js — battle state, Dijkstra movement ranges, line of sight, the
// priced hit calculation (every modifier named), attacks, abilities, status
// effects, objectives and win/lose. Pure logic: rendering reads this state.
import { TERRAIN_BY_ID, WEATHERS } from './terrain.js';
import { UNIT_TYPES, ENEMY_TYPES, HERO_NAMES, ENEMY_NAMES } from './units.js';
import { ABILITIES } from './abilities.js';
import { OBJECTIVES, computeScore } from './campaign.js';
import { GRID_W, GRID_H, buildTerrain, mapByIndex } from './maps.js';

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const key = (x, y) => `${x},${y}`;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

let nextId = 1;
function makeUnit(side, type, name, x, y, commander = false) {
  return {
    id: nextId++, side, name, typeName: type.name, glyph: type.glyph,
    weapon: type.weapon || type.species, x, y,
    hp: type.hp, maxHp: type.hp, atk: type.atk, def: type.def,
    move: type.move, range: type.range, initiative: type.initiative,
    morale: type.morale, ap: 2, abilities: [...type.abilities], cooldowns: {},
    status: { poison: 0, burn: 0, shield: 0, stun: 0, blessed: 0, overwatch: false },
    commander, dead: false, moved: false, kills: 0,
  };
}

export function createBattle(mapIndex, seed = 7) {
  const map = mapByIndex(mapIndex);
  const terrain = buildTerrain(map.template, map.seed);
  const units = [];
  const heroSpots = [[1, 1], [1, 3], [0, 4], [1, 5], [1, 7], [0, 2]];
  map.roster.forEach((typeIndex, i) => {
    const [x, y] = heroSpots[i % heroSpots.length];
    units.push(makeUnit('player', UNIT_TYPES[typeIndex], HERO_NAMES[i], x, y));
  });
  const enemySpots = [[10, 1], [11, 3], [10, 4], [11, 5], [10, 7], [11, 2], [9, 6], [11, 7], [9, 2], [10, 5], [11, 4], [9, 4]];
  map.enemies.forEach((typeIndex, i) => {
    let [x, y] = enemySpots[i % enemySpots.length];
    if (x === map.seizeTile.x && y === map.seizeTile.y) x = 10;
    units.push(makeUnit('enemy', ENEMY_TYPES[typeIndex], ENEMY_NAMES[i % ENEMY_NAMES.length], x, y, i === map.enemies.length - 1));
  });
  return {
    map, terrain, units, seed, rng: mulberry(seed * 7919 + mapIndex),
    turn: 1, phase: 'player', selectedId: units[0].id, hover: null, cursor: { x: 1, y: 1 },
    log: [`${map.name}: ${OBJECTIVES[map.objective].title}.`, 'Select a hero, blue = move, red = attack range.'],
    floaters: [], kills: 0, heroesLost: 0, over: false, won: false, seizeTurns: 0,
    weather: WEATHERS.find((w) => w.id === map.weather) || WEATHERS[0],
    screen: 'battle',
  };
}

export const alive = (s, side) => s.units.filter((u) => !u.dead && (!side || u.side === side));
export const unitAt = (s, x, y) => s.units.find((u) => !u.dead && u.x === x && u.y === y);
export const byId = (s, id) => s.units.find((u) => u.id === id);
export const terrainAt = (s, x, y) => TERRAIN_BY_ID[s.terrain[y][x]];
export function turnOrder(s) {
  return alive(s).slice().sort((a, b) => b.initiative - a.initiative || a.id - b.id);
}

// Dijkstra over terrain move costs; occupied tiles block, allies can be passed.
export function moveRange(s, unit) {
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    queue.sort((a, b) => a[2] - b[2]);
    const [x, y, cost] = queue.shift();
    if (cost > best.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inGrid(nx, ny)) continue;
      const t = terrainAt(s, nx, ny);
      const occ = unitAt(s, nx, ny);
      if (t.move >= 99 || (occ && occ.side !== unit.side)) continue;
      const nc = cost + t.move;
      if (nc <= unit.move && nc < (best.get(key(nx, ny)) ?? 99)) {
        best.set(key(nx, ny), nc); queue.push([nx, ny, nc]);
      }
    }
  }
  best.delete(key(unit.x, unit.y));
  for (const u of alive(s)) if (u.id !== unit.id) best.delete(key(u.x, u.y));
  return best;
}

// Bresenham line; walls between the endpoints block the shot.
export function hasLos(s, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  while (!(x === b.x && y === b.y)) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (!(x === b.x && y === b.y) && terrainAt(s, x, y).blocksLos) return false;
  }
  return true;
}

export function attackTiles(s, unit) {
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= 1 && d <= unit.range && hasLos(s, unit, { x, y })) tiles.push({ x, y });
  }
  return tiles;
}

// The priced decision: base chance plus every named modifier, so the preview
// panel can show WHY it is 82% and not a mystery number.
export function hitPreview(s, attacker, defender, bonusPower = 0) {
  const parts = [['base', 75]];
  const d = dist(attacker, defender);
  const cover = terrainAt(s, defender.x, defender.y).cover;
  if (cover) parts.push([`${terrainAt(s, defender.x, defender.y).name} cover`, -cover]);
  const hDiff = terrainAt(s, attacker.x, attacker.y).height - terrainAt(s, defender.x, defender.y).height;
  if (hDiff > 0) parts.push(['high ground', 10]);
  if (hDiff < 0) parts.push(['shooting uphill', -10]);
  const flankers = alive(s, attacker.side).filter((u) => u.id !== attacker.id && dist(u, defender) === 1).length;
  if (flankers) parts.push([`flank x${flankers}`, 10 * Math.min(2, flankers)]);
  if (d > 1 && s.weather.rangedHit) parts.push([s.weather.name.toLowerCase(), s.weather.rangedHit]);
  if (attacker.morale >= 80) parts.push(['high morale', 5]);
  if (attacker.status.blessed) parts.push(['blessed', 10]);
  if (defender.hp <= defender.maxHp * 0.3) parts.push(['target wounded', 5]);
  const chance = Math.max(5, Math.min(98, parts.reduce((n, [, v]) => n + v, 0)));
  const raw = attacker.atk + bonusPower - defender.def - terrainAt(s, defender.x, defender.y).def;
  const damage = Math.max(1, raw);
  const critChance = Math.max(0, Math.min(40, Math.round((attacker.morale - 50) / 3) + (attacker.status.blessed ? 10 : 0)));
  return {
    chance, parts, damage, critChance,
    critDamage: Math.round(damage * 1.6),
    kills: damage >= defender.hp + defender.status.shield,
    expected: Math.round((chance / 100) * damage * 10) / 10,
    inRange: d >= 1 && d <= attacker.range, los: hasLos(s, attacker, defender),
  };
}

export function log(s, text) { s.log.unshift(text); s.log = s.log.slice(0, 9); }
export function floater(s, x, y, text, color) { s.floaters.push({ x, y, text, color, t: 0 }); }

export function dealDamage(s, target, amount, source) {
  let left = amount;
  if (target.status.shield > 0) {
    const absorbed = Math.min(target.status.shield, left);
    target.status.shield -= absorbed; left -= absorbed;
    if (absorbed) floater(s, target.x, target.y, `shield -${absorbed}`, '#7fd4ff');
  }
  target.hp -= left;
  floater(s, target.x, target.y, `-${amount}`, target.side === 'player' ? '#ff8a7a' : '#ffd76a');
  if (target.hp <= 0 && !target.dead) {
    target.dead = true; target.hp = 0;
    if (target.side === 'enemy') { s.kills++; if (source) source.kills++; }
    else s.heroesLost++;
    log(s, `${target.name} (${target.typeName}) has fallen. ${target.side === 'player' ? 'Permadeath: gone from the roster.' : ''}`);
    floater(s, target.x, target.y, 'FALLEN', '#ffffff');
  }
  return left;
}

export function performAttack(s, attacker, defender, bonusPower = 0, label = 'attacks') {
  const p = hitPreview(s, attacker, defender, bonusPower);
  const roll = Math.floor(s.rng() * 100) + 1;
  if (roll > p.chance) {
    log(s, `${attacker.name} ${label} ${defender.name}: MISS (rolled ${roll} vs ${p.chance}%).`);
    floater(s, defender.x, defender.y, 'MISS', '#c9d4e3');
    return { hit: false, roll, preview: p };
  }
  const crit = s.rng() * 100 < p.critChance;
  const dmg = crit ? p.critDamage : p.damage;
  dealDamage(s, defender, dmg, attacker);
  log(s, `${attacker.name} ${label} ${defender.name}: ${crit ? 'CRIT ' : ''}${dmg} dmg (${p.chance}% to hit).`);
  if (!defender.dead && defender.morale < 40) defender.morale = Math.max(0, defender.morale - 10);
  checkEnd(s);
  return { hit: true, crit, dmg, roll, preview: p };
}

// Generic ability resolution by kind — all 96 abilities route through here.
export function useAbility(s, unit, abilityIndex, target) {
  const ab = ABILITIES[abilityIndex];
  if (!ab || unit.ap < 1 || (unit.cooldowns[abilityIndex] || 0) > 0) return false;
  const foe = target && target.side !== unit.side ? target : alive(s, unit.side === 'player' ? 'enemy' : 'player')
    .sort((a, b) => dist(unit, a) - dist(unit, b))[0];
  const ally = target && target.side === unit.side ? target
    : alive(s, unit.side).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
  unit.ap -= 1; unit.cooldowns[abilityIndex] = ab.cooldown;
  if (ab.kind === 'damage' || ab.kind === 'drain') {
    if (!foe) return false;
    const r = performAttack(s, unit, foe, ab.power - 4, `uses ${ab.name} on`);
    if (ab.kind === 'drain' && r.hit) { unit.hp = Math.min(unit.maxHp, unit.hp + Math.ceil(r.dmg / 2)); floater(s, unit.x, unit.y, `+${Math.ceil(r.dmg / 2)}`, '#8aff9a'); }
  } else if (ab.kind === 'aoe') {
    const center = foe || unit;
    let hitCount = 0;
    for (const u of alive(s)) {
      if (Math.abs(u.x - center.x) <= 1 && Math.abs(u.y - center.y) <= 1 && u.side !== unit.side) {
        dealDamage(s, u, Math.max(1, ab.power + unit.atk - 8 - u.def), unit); hitCount++;
        if (ab.discipline === 'Frost Nova' && s.rng() < 0.4) u.status.stun = 1;
      }
    }
    log(s, `${unit.name} unleashes ${ab.name}: ${hitCount} enemies caught in the blast.`);
    floater(s, center.x, center.y, ab.name.toUpperCase(), '#ffb35c');
  } else if (ab.kind === 'heal') {
    if (ab.discipline === 'Rally') {
      for (const u of alive(s, unit.side)) if (dist(unit, u) <= 2) u.hp = Math.min(u.maxHp, u.hp + ab.power);
      log(s, `${unit.name} rallies the banner: nearby allies +${ab.power} HP.`);
    } else if (ally) {
      ally.hp = Math.min(ally.maxHp, ally.hp + ab.power);
      floater(s, ally.x, ally.y, `+${ab.power}`, '#8aff9a');
      log(s, `${unit.name} casts ${ab.name} on ${ally.name}: +${ab.power} HP.`);
    }
  } else if (ab.kind === 'shield') {
    const t = ab.range === 0 ? unit : (ally || unit);
    t.status.shield += ab.power;
    floater(s, t.x, t.y, `+${ab.power} shield`, '#7fd4ff');
    log(s, `${unit.name} grants ${t.name} a ${ab.power}-point shield (${ab.name}).`);
  } else if (ab.kind === 'dash') {
    unit.move += ab.power; unit.ap += 1;
    log(s, `${unit.name} uses ${ab.name}: +${ab.power} movement this turn.`);
  } else if (ab.kind === 'poison' || ab.kind === 'burn' || ab.kind === 'stun') {
    if (!foe) return false;
    foe.status[ab.kind] = ab.kind === 'stun' ? 1 : 3;
    dealDamage(s, foe, Math.max(1, ab.power - foe.def), unit);
    log(s, `${unit.name} applies ${ab.name} to ${foe.name}.`);
  } else if (ab.kind === 'buff') {
    const t = ab.range === 0 ? unit : (ally || unit);
    t.atk += 2; t.morale = Math.min(100, t.morale + 15); t.status.blessed = 2;
    log(s, `${unit.name} uses ${ab.name}: ${t.name} +2 attack, blessed, morale up.`);
  } else if (ab.kind === 'overwatch') {
    unit.status.overwatch = true;
    log(s, `${unit.name} sets overwatch: will shoot the first enemy that moves in range.`);
  }
  checkEnd(s);
  return true;
}

export function tickStatuses(s, side) {
  for (const u of alive(s, side)) {
    if (u.status.poison > 0) { u.status.poison--; dealDamage(s, u, 3, null); log(s, `${u.name} suffers 3 poison damage.`); }
    if (u.status.burn > 0) { u.status.burn--; dealDamage(s, u, 4, null); log(s, `${u.name} burns for 4.`); }
    const t = terrainAt(s, u.x, u.y);
    if (t.burn) { dealDamage(s, u, t.burn, null); log(s, `${u.name} stands in lava: -${t.burn} HP.`); }
    if (t.id === 'fort' && !u.dead) u.hp = Math.min(u.maxHp, u.hp + 3);
    if (u.status.blessed > 0) u.status.blessed--;
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
  }
}

export function checkEnd(s) {
  if (s.over) return;
  const objective = OBJECTIVES[s.map.objective];
  const heroes = alive(s, 'player'); const foes = alive(s, 'enemy');
  const commander = s.units.find((u) => u.commander);
  let won = null;
  if (!heroes.length) won = false;
  else if (!foes.length) won = true;
  else if (objective.kind === 'assassinate' && commander && commander.dead) won = true;
  else if ((objective.kind === 'seize' || objective.kind === 'hold' || objective.kind === 'cleanse')
    && heroes.some((u) => u.x === s.map.seizeTile.x && u.y === s.map.seizeTile.y)) won = true;
  else if (objective.kind === 'escape' && heroes.filter((u) => u.x >= GRID_W - 2).length >= 3) won = true;
  else if (s.turn > s.map.turnLimit) won = objective.kind === 'survive' || objective.kind === 'protect';
  if (won !== null) {
    s.over = true; s.won = won; s.screen = 'end';
    log(s, won ? `Victory on ${s.map.name}.` : `Defeat on ${s.map.name}. The banner falls.`);
  }
}

export function battleScore(s) {
  const objective = OBJECTIVES[s.map.objective];
  const hpKept = alive(s, 'player').reduce((n, u) => n + u.hp, 0);
  const morale = alive(s, 'player').length
    ? Math.round(alive(s, 'player').reduce((n, u) => n + u.morale, 0) / alive(s, 'player').length) : 0;
  return {
    kills: s.kills, objectiveBonus: s.won ? objective.bonus : 0, hpKept, morale,
    turns: s.turn, heroesLost: s.heroesLost,
    total: computeScore({ kills: s.kills, objectiveBonus: s.won ? objective.bonus : 0, hpKept, morale, turns: s.turn, heroesLost: s.heroesLost }),
  };
}
export { OBJECTIVES, ABILITIES };
