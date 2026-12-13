// maps.js — 24 maps: 6 chapters x 4 battlefields. Terrain is generated from
// six layout templates (river crossing, forest ambush, fortress, ruins, lava
// field, snow pass) with a per-map seed, so every map is a real distinct grid
// the engine pathfinds over. Enemy forces reference ENEMY_TYPES by index.
import { CHAPTERS } from './campaign.js';

export const GRID_W = 12;
export const GRID_H = 9;

const MAP_NAMES = [
  ['First Embers', 'Millbrook Ford', 'The Old Road', 'Banner Hill'],
  ['Drowned Ford', 'Bridge of Spears', 'Reed Marsh', 'The Sunken Causeway'],
  ['Thornwood Edge', 'Wolf Hollow', 'The Green Ambush', 'Heart of Thorns'],
  ['Sunken Gate', 'Hall of Statues', 'The Broken Court', 'Vault of Kings'],
  ['Ashen Flats', 'Lava Channels', 'The Cinder Fort', 'Ember Maw'],
  ['Pale Pass', 'Frozen Lake', 'Throne Approach', 'The Pale Throne'],
];
const TEMPLATES = ['vale', 'river', 'forest', 'ruins', 'lava', 'snow'];
const WEATHER_BY_CHAPTER = ['clear', 'rain', 'fog', 'clear', 'ash', 'snow'];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Build one 12x9 terrain grid (array of terrain ids) from a template + seed.
export function buildTerrain(template, seed) {
  const rnd = mulberry(seed * 2654435761);
  const g = [];
  for (let y = 0; y < GRID_H; y++) {
    const row = [];
    for (let x = 0; x < GRID_W; x++) {
      let t = 'plain';
      const r = rnd();
      if (template === 'river') {
        if (x === 5 || x === 6) t = y === 4 ? 'bridge' : 'water';
        else if (r < 0.14) t = 'forest'; else if (r < 0.2) t = 'hill'; else if (r < 0.26) t = 'swamp';
      } else if (template === 'forest') {
        if (r < 0.34) t = 'forest'; else if (r < 0.4) t = 'hill'; else if (r < 0.45) t = 'swamp';
        if (y === 4) t = r < 0.3 ? 'road' : t;
      } else if (template === 'ruins') {
        if (r < 0.18) t = 'ruins'; else if (r < 0.26) t = 'wall'; else if (r < 0.32) t = 'road';
      } else if (template === 'lava') {
        if ((x + y) % 5 === 0 && r < 0.8) t = 'lava'; else if (r < 0.16) t = 'sand'; else if (r < 0.24) t = 'hill';
      } else if (template === 'snow') {
        if (r < 0.16) t = 'forest'; else if (r < 0.28) t = 'hill'; else if (r < 0.34) t = 'water';
      } else { // vale
        if (r < 0.13) t = 'forest'; else if (r < 0.2) t = 'hill'; else if (r < 0.24) t = 'sand';
        if (y === 4) t = 'road';
      }
      row.push(t);
    }
    g.push(row);
  }
  // Fixed tactical features every map shares: a fort to seize/hold, ruins for
  // cover near the middle, clear deployment zones on both edges.
  g[4][9] = 'fort'; g[2][6] = 'ruins'; g[6][5] = 'ruins'; g[1][8] = 'hill'; g[7][3] = 'forest';
  for (let y = 0; y < GRID_H; y++) {
    if (g[y][0] === 'wall' || g[y][0] === 'water' || g[y][0] === 'lava') g[y][0] = 'plain';
    if (g[y][1] === 'wall' || g[y][1] === 'lava') g[y][1] = 'plain';
    if (g[y][GRID_W - 1] === 'wall' || g[y][GRID_W - 1] === 'lava') g[y][GRID_W - 1] = 'plain';
    if (g[y][GRID_W - 2] === 'wall') g[y][GRID_W - 2] = 'plain';
  }
  return g;
}

export const MAPS = [];
for (let chapter = 0; chapter < 6; chapter++) {
  for (let slot = 0; slot < 4; slot++) {
    const i = chapter * 4 + slot;
    const enemyCount = 6 + Math.min(4, chapter) + (slot === 3 ? 2 : 0);
    const enemies = [];
    for (let e = 0; e < enemyCount; e++) {
      // Later chapters field later species and harder variants; the last
      // enemy is the commander (hardest variant of the chapter's species).
      const species = Math.min(29, chapter * 4 + ((e * 3 + slot * 2) % 9));
      const variant = e === enemyCount - 1 ? Math.min(5, 2 + chapter) : Math.min(5, (e + slot) % (2 + chapter));
      enemies.push(species * 6 + variant);
    }
    MAPS.push({
      index: i,
      name: MAP_NAMES[chapter][slot],
      chapter,
      chapterName: CHAPTERS[chapter].name,
      template: TEMPLATES[chapter],
      seed: 1000 + i * 37,
      weather: WEATHER_BY_CHAPTER[chapter],
      objective: (i * 7) % 40,
      turnLimit: 10 + chapter + slot,
      enemies,
      // Player roster: six heroes, ranks rise with the chapter.
      roster: [0, 1, 2, 3, 4, 5].map((h) => ((h * 2) % 12) * 4 + Math.min(3, chapter >> 1)),
      seizeTile: { x: 9, y: 4 },
      par: 6 + chapter,
    });
  }
}
export const mapByIndex = (i) => MAPS[((i % MAPS.length) + MAPS.length) % MAPS.length];
