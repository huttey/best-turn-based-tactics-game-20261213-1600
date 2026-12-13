// ai.js — enemy intent + execution. The same planner that moves enemies
// also writes the "enemy intent" panel, so what the cover telegraphs is what
// the AI will actually do: advance on the weakest reachable hero, prefer
// cover and high ground, focus-fire wounded targets, heal/shield when hurt.
import { alive, dist, hitPreview, moveRange, performAttack, terrainAt, useAbility, log } from './engine.js';
import { ABILITIES } from './abilities.js';

function bestTarget(s, enemy) {
  const heroes = alive(s, 'player');
  if (!heroes.length) return null;
  return heroes.slice().sort((a, b) => {
    const score = (h) => (h.hp / h.maxHp) * 10 + dist(enemy, h) - (h.status.overwatch ? 2 : 0);
    return score(a) - score(b);
  })[0];
}

function bestTileToward(s, enemy, target) {
  const range = moveRange(s, enemy);
  let best = { x: enemy.x, y: enemy.y }; let bestScore = -1e9;
  const consider = (x, y) => {
    const t = terrainAt(s, x, y);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    let score = -d * 10 + t.cover * 0.6 + t.height * 8 + t.def * 4;
    if (d >= 1 && d <= enemy.range) score += 60; // can attack after moving
    if (t.burn) score -= 80;
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  };
  consider(enemy.x, enemy.y);
  for (const k of range.keys()) { const [x, y] = k.split(',').map(Number); consider(x, y); }
  return best;
}

export function planIntent(s, enemy) {
  const target = bestTarget(s, enemy);
  if (!target) return { enemy, text: 'no target', target: null };
  const d = dist(enemy, target);
  const tile = bestTileToward(s, enemy, target);
  const willAttack = Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y) <= enemy.range;
  const preview = hitPreview(s, { ...enemy, x: tile.x, y: tile.y }, target);
  const verb = enemy.hp < enemy.maxHp * 0.35 ? 'fall back + shield'
    : willAttack ? `attack ${target.name} (${preview.chance}% for ${preview.damage})`
    : `advance on ${target.name}`;
  return { enemy, target, tile, willAttack, preview, text: `${enemy.name} ${enemy.typeName}: ${verb}` };
}

export function enemyIntents(s, count = 5) {
  return alive(s, 'enemy')
    .slice().sort((a, b) => b.initiative - a.initiative)
    .slice(0, count).map((e) => planIntent(s, e));
}

// One enemy activation: maybe heal/shield, move, then attack or ability.
export function aiAct(s, enemy) {
  if (enemy.dead || s.over) return;
  if (enemy.status.stun > 0) {
    enemy.status.stun = 0;
    log(s, `${enemy.name} is stunned and loses the turn.`);
    return;
  }
  enemy.ap = 2;
  const hurt = enemy.hp < enemy.maxHp * 0.35;
  const ability = ABILITIES[enemy.abilities[0]];
  if (hurt && ability && (ability.kind === 'shield' || ability.kind === 'heal')) {
    useAbility(s, enemy, enemy.abilities[0], enemy);
  }
  const target = bestTarget(s, enemy);
  if (!target) return;
  const tile = bestTileToward(s, enemy, target);
  if (tile.x !== enemy.x || tile.y !== enemy.y) {
    enemy.x = tile.x; enemy.y = tile.y; enemy.ap -= 1;
    log(s, `${enemy.name} (${enemy.typeName}) moves to ${terrainAt(s, tile.x, tile.y).name}.`);
    // Player overwatch reaction fire.
    for (const hero of alive(s, 'player')) {
      if (hero.status.overwatch && dist(hero, enemy) <= hero.range) {
        hero.status.overwatch = false;
        performAttack(s, hero, enemy, 0, 'overwatch-shoots');
        if (enemy.dead) return;
      }
    }
  }
  const nowTarget = bestTarget(s, enemy);
  if (nowTarget && enemy.ap >= 1 && dist(enemy, nowTarget) <= enemy.range) {
    const useAb = ability && ['damage', 'aoe', 'poison', 'burn', 'stun'].includes(ability.kind)
      && (enemy.cooldowns[enemy.abilities[0]] || 0) === 0 && s.rng() < 0.45;
    if (useAb) useAbility(s, enemy, enemy.abilities[0], nowTarget);
    else performAttack(s, enemy, nowTarget);
  } else if (enemy.ap >= 1 && ability && ability.kind === 'overwatch') {
    useAbility(s, enemy, enemy.abilities[0], enemy);
  }
}
