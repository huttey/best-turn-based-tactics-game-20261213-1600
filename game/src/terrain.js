// terrain.js — the 12 terrain types. Every rule the combat maths uses lives here:
// movement cost, cover (hit penalty for attackers), height bonus, line-of-sight blocking,
// defence, and end-of-turn damage. The legend on the cover is drawn from this table.
export const TERRAIN = [
  { id: 'plain',  name: 'Plain',  glyph: '',  color: '#3d5a3a', dark: '#334e31', move: 1, cover: 0,  height: 0, def: 0, blocksLos: false, note: 'open ground' },
  { id: 'road',   name: 'Road',   glyph: '=', color: '#6b5b43', dark: '#5d4f3a', move: 1, cover: 0,  height: 0, def: 0, blocksLos: false, note: 'fast, exposed' },
  { id: 'forest', name: 'Forest', glyph: 'T', color: '#274d2c', dark: '#1f4024', move: 2, cover: 25, height: 0, def: 1, blocksLos: false, note: '+25% cover' },
  { id: 'hill',   name: 'Hill',   glyph: '^', color: '#7a6a4a', dark: '#685a3e', move: 2, cover: 10, height: 1, def: 1, blocksLos: false, note: 'high ground +10% hit' },
  { id: 'water',  name: 'River',  glyph: '~', color: '#24506e', dark: '#1d425c', move: 3, cover: 0,  height: 0, def: 0, blocksLos: false, note: 'slow wading' },
  { id: 'bridge', name: 'Bridge', glyph: 'H', color: '#8a6f4d', dark: '#755e40', move: 1, cover: 0,  height: 0, def: 0, blocksLos: false, note: 'choke point' },
  { id: 'wall',   name: 'Wall',   glyph: '#', color: '#5a5f6e', dark: '#484d5c', move: 99, cover: 0, height: 2, def: 0, blocksLos: true,  note: 'blocks sight + movement' },
  { id: 'ruins',  name: 'Ruins',  glyph: 'R', color: '#6e6257', dark: '#5c5248', move: 2, cover: 30, height: 0, def: 2, blocksLos: false, note: '+30% cover, +2 def' },
  { id: 'fort',   name: 'Fort',   glyph: 'F', color: '#7d7461', dark: '#6a6252', move: 1, cover: 35, height: 1, def: 3, blocksLos: false, note: '+35% cover, +3 def, heals' },
  { id: 'swamp',  name: 'Swamp',  glyph: 's', color: '#3f5540', dark: '#35493a', move: 3, cover: 10, height: 0, def: 0, blocksLos: false, note: 'bogged down' },
  { id: 'sand',   name: 'Dunes',  glyph: '.', color: '#a8895a', dark: '#93764e', move: 2, cover: 5,  height: 0, def: 0, blocksLos: false, note: 'shifting sand' },
  { id: 'lava',   name: 'Lava',   glyph: '*', color: '#8a3a1e', dark: '#732f18', move: 2, cover: 0,  height: 0, def: 0, blocksLos: false, note: 'burns 4 HP / turn', burn: 4 },
];
export const TERRAIN_BY_ID = Object.fromEntries(TERRAIN.map((t) => [t.id, t]));
export const WEATHERS = [
  { id: 'clear', name: 'Clear', rangedHit: 0, note: 'no modifier' },
  { id: 'rain', name: 'Rain', rangedHit: -10, note: 'ranged -10% hit' },
  { id: 'fog', name: 'Fog', rangedHit: -15, note: 'ranged -15% hit, sight 5' },
  { id: 'snow', name: 'Snowfall', rangedHit: -5, note: 'ranged -5% hit' },
  { id: 'ash', name: 'Ashfall', rangedHit: -10, note: 'ranged -10% hit' },
  { id: 'storm', name: 'Storm', rangedHit: -20, note: 'ranged -20% hit' },
];
