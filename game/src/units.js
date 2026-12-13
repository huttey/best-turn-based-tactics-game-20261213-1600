// units.js — 48 player unit types (12 classes x 4 ranks) and 180 enemy types
// (30 species x 6 variants). Stats, weapons, initiative, morale and two
// abilities each; maps spawn enemies straight from ENEMY_TYPES by index.
const CLASSES = [
  // [class, glyph, hp, atk, def, move, range, initiative, morale, weapon, abilityA discipline, abilityB discipline]
  ['Knight', 'K', 30, 9, 5, 4, 1, 8, 80, 'longsword', 0, 6],
  ['Lancer', 'L', 26, 10, 3, 6, 2, 12, 75, 'cavalry lance', 8, 0],
  ['Archer', 'A', 20, 8, 1, 5, 5, 11, 65, 'longbow', 1, 16],
  ['Crossbow', 'X', 22, 11, 2, 4, 4, 7, 60, 'heavy crossbow', 1, 15],
  ['Mage', 'M', 18, 12, 0, 4, 4, 9, 70, 'ember staff', 2, 11],
  ['Cleric', 'C', 21, 6, 2, 4, 3, 8, 85, 'sun mace', 4, 14],
  ['Rogue', 'R', 21, 10, 1, 7, 1, 15, 70, 'twin daggers', 9, 10],
  ['Paladin', 'P', 32, 9, 6, 4, 1, 7, 95, 'oath blade', 5, 13],
  ['Ranger', 'N', 23, 9, 2, 6, 5, 13, 75, 'ash bow', 18, 15],
  ['Alchemist', 'Y', 20, 9, 1, 5, 3, 10, 60, 'acid flasks', 3, 10],
  ['Warden', 'W', 28, 8, 4, 4, 2, 8, 90, 'thorn spear', 7, 21],
  ['Bard', 'B', 20, 6, 1, 5, 3, 12, 100, 'war lute', 13, 20],
];
const RANKS = ['Recruit', 'Veteran', 'Elite', 'Legend'];
export const UNIT_TYPES = [];
CLASSES.forEach(([cls, glyph, hp, atk, def, move, range, init, morale, weapon, abA, abB], c) => {
  RANKS.forEach((rank, r) => {
    UNIT_TYPES.push({
      index: c * 4 + r,
      name: `${rank} ${cls}`,
      cls, rank, glyph, weapon,
      hp: hp + r * 5, atk: atk + r * 2, def: def + r,
      move: move + (r === 3 ? 1 : 0), range,
      initiative: init + r, morale: Math.min(100, morale + r * 5),
      abilities: [abA * 4 + r, abB * 4 + r],
      cost: 60 + c * 7 + r * 55,
    });
  });
});

const SPECIES = [
  // [species, glyph, hp, atk, def, move, range, initiative]
  ['Goblin', 'g', 14, 6, 0, 5, 1, 11], ['Orc', 'o', 24, 9, 2, 4, 1, 7],
  ['Skeleton', 's', 16, 7, 1, 4, 1, 6], ['Cultist', 'c', 17, 8, 0, 4, 3, 9],
  ['Wolf', 'w', 15, 8, 0, 7, 1, 14], ['Bandit', 'b', 19, 8, 1, 5, 2, 10],
  ['Dark Elf', 'e', 20, 10, 1, 6, 4, 13], ['Troll', 't', 38, 12, 3, 3, 1, 5],
  ['Wraith', 'h', 18, 11, 0, 6, 2, 12], ['Golem', 'G', 42, 11, 6, 3, 1, 4],
  ['Imp', 'i', 12, 7, 0, 6, 3, 13], ['Ogre', 'O', 36, 13, 2, 4, 1, 5],
  ['Spider', 'x', 16, 8, 1, 6, 1, 13], ['Harpy', 'y', 17, 9, 0, 7, 2, 14],
  ['Death Knight', 'D', 34, 13, 5, 4, 1, 8], ['Necromancer', 'N', 20, 12, 1, 4, 4, 9],
  ['Minotaur', 'M', 34, 13, 3, 5, 1, 7], ['Vampire', 'V', 26, 12, 2, 6, 2, 12],
  ['Slime', 'l', 22, 6, 2, 3, 1, 5], ['Cult Archer', 'a', 16, 9, 0, 5, 5, 10],
  ['Warlock', 'k', 19, 12, 0, 4, 4, 10], ['Brute', 'B', 30, 12, 2, 4, 1, 6],
  ['Stalker', 'S', 20, 11, 1, 7, 2, 15], ['Shaman', 'H', 18, 9, 1, 4, 3, 9],
  ['Wyvern', 'Y', 30, 12, 3, 7, 2, 11], ['Banshee', 'E', 19, 11, 0, 6, 3, 12],
  ['Knight Revenant', 'R', 32, 12, 5, 4, 1, 7], ['Fire Elemental', 'F', 24, 12, 1, 5, 3, 10],
  ['Frost Giant', 'J', 46, 14, 4, 4, 2, 5], ['Ash Dragon', 'Z', 52, 15, 5, 6, 3, 9],
];
const VARIANTS = [
  ['Feral', 0, 1, 0], ['Armored', 6, 0, 2], ['Swift', -2, 0, 0],
  ['Brutal', 2, 3, 0], ['Ancient', 10, 2, 2], ['Nightmare', 14, 4, 3],
];
export const ENEMY_TYPES = [];
SPECIES.forEach(([species, glyph, hp, atk, def, move, range, init], s) => {
  VARIANTS.forEach(([variant, dhp, datk, ddef], v) => {
    ENEMY_TYPES.push({
      index: s * 6 + v,
      name: `${variant} ${species}`,
      species, variant, glyph,
      hp: hp + dhp, atk: atk + datk, def: def + ddef,
      move: move + (variant === 'Swift' ? 2 : 0), range,
      initiative: init + (variant === 'Swift' ? 3 : variant === 'Nightmare' ? 2 : 0),
      morale: 50 + v * 8,
      abilities: [((s * 7 + v * 3) % 24) * 4 + Math.min(3, v >> 1)],
      xp: 20 + s * 2 + v * 15,
    });
  });
});

// Named heroes who lead the banner; the roster the player actually fields.
export const HERO_NAMES = ['Serra', 'Kael', 'Mira', 'Tomas', 'Ilsa', 'Rowan', 'Petra', 'Dain', 'Noor', 'Felix', 'Anya', 'Corin'];
export const ENEMY_NAMES = ['Varg', 'Morgath', 'Sylth', 'Karg', 'Nyx', 'Thokk', 'Vesper', 'Rurik', 'Malach', 'Zyra', 'Ghor', 'Ithil', 'Brakk', 'Sable', 'Orun', 'Hexa'];
