// abilities.js — 96 abilities: 24 disciplines x 4 ranks (I, II, III, IV).
// Every unit type and many enemy types draw two of these by index; the engine
// resolves them generically by `kind`, so all 96 are usable in play.
const DISCIPLINES = [
  // [name, kind, basePower, range, cooldown, blurb]
  ['Power Strike', 'damage', 6, 1, 2, 'heavy single blow'],
  ['Aimed Shot', 'damage', 5, 5, 2, 'precise long shot'],
  ['Fireball', 'aoe', 5, 4, 3, 'blast 3x3 area'],
  ['Frost Nova', 'aoe', 3, 2, 3, 'chill blast, may stun'],
  ['Mend', 'heal', 9, 3, 2, 'restore an ally'],
  ['Greater Heal', 'heal', 14, 2, 3, 'big single heal'],
  ['Aegis', 'shield', 8, 3, 3, 'grant a shield'],
  ['Bulwark', 'shield', 12, 0, 3, 'shield yourself'],
  ['Dash', 'dash', 3, 0, 2, 'gain +3 movement'],
  ['Shadowstep', 'dash', 4, 0, 3, 'slip behind lines'],
  ['Venom', 'poison', 3, 3, 2, 'poison 3 turns'],
  ['Ignite', 'burn', 3, 4, 2, 'burn 3 turns'],
  ['Stun Blow', 'stun', 2, 1, 3, 'target loses a turn'],
  ['War Cry', 'buff', 3, 0, 3, '+attack and morale'],
  ['Blessing', 'buff', 2, 3, 3, 'bless an ally'],
  ['Overwatch', 'overwatch', 0, 0, 1, 'shoot first mover'],
  ['Volley', 'aoe', 4, 5, 3, 'arrow rain 3x3'],
  ['Cleave', 'aoe', 5, 1, 2, 'hit all adjacent'],
  ['Snipe', 'damage', 9, 6, 3, 'devastating far shot'],
  ['Drain Life', 'drain', 5, 3, 3, 'steal health'],
  ['Rally', 'heal', 5, 0, 3, 'heal nearby allies'],
  ['Taunt', 'buff', 2, 0, 2, 'draw enemy fire'],
  ['Smoke Veil', 'shield', 6, 0, 2, 'hard to hit'],
  ['Execution', 'damage', 8, 1, 3, 'bonus vs wounded'],
];
const RANKS = ['I', 'II', 'III', 'IV'];
export const ABILITIES = [];
DISCIPLINES.forEach(([name, kind, power, range, cooldown, blurb], d) => {
  RANKS.forEach((rank, r) => {
    ABILITIES.push({
      index: d * 4 + r,
      name: `${name} ${rank}`,
      discipline: name,
      kind,
      power: power + r * 2,
      range: range + (r === 3 && range > 1 ? 1 : 0),
      cooldown: Math.max(1, cooldown - (r === 3 ? 1 : 0)),
      ap: 1,
      blurb,
    });
  });
});
export const abilityByIndex = (i) => ABILITIES[((i % ABILITIES.length) + ABILITIES.length) % ABILITIES.length];
