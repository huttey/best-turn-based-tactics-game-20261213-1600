// campaign.js — 6 chapters and 40 objectives (8 kinds x 5 variants).
// Each map binds one objective; the engine checks its win/lose condition.
export const CHAPTERS = [
  { name: 'Chapter I — Ember Vale', theme: 'vale', color: '#7fae5a' },
  { name: 'Chapter II — Drowned Ford', theme: 'river', color: '#4d8fb5' },
  { name: 'Chapter III — Thornwood', theme: 'forest', color: '#3f7d4e' },
  { name: 'Chapter IV — Sunken Ruins', theme: 'ruins', color: '#a08b62' },
  { name: 'Chapter V — Ashen Wastes', theme: 'lava', color: '#c05a2e' },
  { name: 'Chapter VI — The Pale Throne', theme: 'snow', color: '#9db8cc' },
];
const OBJECTIVE_KINDS = [
  ['rout', 'Rout the enemy', 'Defeat every enemy unit'],
  ['seize', 'Seize the point', 'Move a unit onto the marked fort'],
  ['survive', 'Survive the assault', 'Hold out until the turn limit'],
  ['protect', 'Protect the banner', 'Keep every hero alive to the end'],
  ['assassinate', 'Slay the commander', 'Defeat the marked enemy leader'],
  ['escape', 'Break through', 'Move 3 heroes to the far edge'],
  ['hold', 'Hold the line', 'Keep the fort tile occupied'],
  ['cleanse', 'Cleanse the shrine', 'Stand on the shrine for 2 turns'],
];
const VARIANTS = ['at dawn', 'before nightfall', 'against the odds', 'with no losses', 'at any cost'];
export const OBJECTIVES = [];
OBJECTIVE_KINDS.forEach(([kind, title, text], k) => {
  VARIANTS.forEach((variant, v) => {
    OBJECTIVES.push({
      index: k * 5 + v, kind, variant,
      title: `${title} ${variant}`,
      text,
      bonus: 100 + v * 50 + k * 10,
    });
  });
});
export const SCORE_FORMULA = 'Score = kills x100 + objective bonus + HP kept x2 + morale x1 - turns x25 - heroes lost x300';
export function computeScore({ kills, objectiveBonus, hpKept, morale, turns, heroesLost }) {
  return Math.max(0, kills * 100 + objectiveBonus + hpKept * 2 + morale - turns * 25 - heroesLost * 300);
}
