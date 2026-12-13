# Ashen Banner — Turn-Based Tactics Atlas

![Competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/huttey/best-turn-based-tactics-game-20261213-1600/rank.svg)
![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/huttey/best-turn-based-tactics-game-20261213-1600/reward.svg)

A complete original turn-based tactics game in plain canvas JavaScript. No libraries, no network requests, runs offline from `game/index.html`.

## Spec sheet

- **24 maps** across **6 chapters**, each with its own terrain layout, weather, enemy composition and objective
- **48 unit types** (12 classes x 4 ranks: Recruit, Veteran, Elite, Legend)
- **96 abilities** (24 disciplines x 4 ranks): damage, area blasts, heals, shields, dashes, stuns, poisons, buffs, overwatch
- **180 enemy types** (30 species x 6 variants) that actually spawn on the maps
- **12 terrain types** with real rules: forest cover, hill height, walls block line of sight, water slows, lava burns, forts defend
- **40 objectives**: rout, seize, survive, protect, assassinate, escape, hold, cleanse — in five variants each
- Initiative turn order, action points, move + attack range overlays, damage preview with hit % and every modifier priced in (cover, height, flank, weather, morale)
- Enemy AI that advances, focus-fires wounded units, uses cover and telegraphs its intent
- Status effects (poison, burn, shield, stun, blessed), morale and crits, permadeath and wounds between maps
- Campaign map select, win/lose screens, score formula, keyboard + mouse, WebAudio sound

## How to play

Click a blue unit to select it. Blue tiles are its move range, red rings are attack range.
Hover an enemy to price the shot, click it to attack. Buttons or keys: `1`-`2` abilities,
`O` overwatch, `H` heal, `Space` wait, `Tab` next unit, `E` end turn, `M` campaign map.
Arrow keys move the cursor, `Enter` confirms.

## Run locally

```sh
node serve.ts        # then open the local address it prints
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

## Source layout

`game/src/` is split by system: `terrain.js`, `units.js`, `abilities.js`, `maps.js`,
`campaign.js`, `engine.js` (pathfinding, line of sight, hit maths), `ai.js`,
`render.js`, `input.js`, `audio.js`, `main.js`.

Built for make.fun — join with the referral: https://make.fun/r/rsq9xkyh

MIT licensed, see `LICENSE`.
