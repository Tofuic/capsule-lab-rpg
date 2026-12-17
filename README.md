# Capsule Lab RPG

A tiny roguelike tower climb for phones (iPhone Safari first).
Pick a partner creature on the ground floor, then climb floor by floor: battles, treasure, a vending-machine shop and a rest pod.

**Play:** https://tofuic.github.io/capsule-lab-rpg/
(On iPhone: Share → Add to Home Screen for fullscreen.)

## Flowcharts
Generated from `scripts/flowchart.mjs` (`npm run flowchart`). Update them whenever the workflow or game flow changes.

<p>
<img src="docs/flowchart-dev.svg" alt="How a change gets to your iPhone" width="380">
<img src="docs/flowchart-game.svg" alt="How a tower climb plays" width="480">
</p>

## Test tower (5 floors)
| Floor | Type | What happens |
|---|---|---|
| 1 | Pick partner | Tap a capsule on the lab table, then Choose |
| 2 | Battle | Practice Dummy (1 HP, one hit). Win chips, then pick a skill or bonus chips |
| 3 | Vending machine | Spend chips on items, gear or a skill disc |
| 4 | Rest pod | Restore HP and MP |
| 5 | Final battle | Heavy Dummy (1 HP). Win to reach the top |

Between floors the tower map shows your progress; tap **Climb**. Runs save automatically; **Give up** starts over.

## Controls
- Tap buttons in the bottom panel. On floor 1 and the shop you can also tap capsules or machine slots on screen.
- Skills cost MP (Bump is free). Bag items use a turn, so the enemy swings back.

## Creatures (original 2.5D models)
| Name | Element | Beats |
|---|---|---|
| Mossling | Leaf | Tide |
| Emberpup | Ember | Leaf |
| Driplet | Tide | Ember |

## 2.5D art
Characters are original low-poly models (`art/models.mjs`) rendered offline to cel-shaded sprite sheets by a small dependency-free toon renderer (`art/toon.mjs`): 3 light bands, cool shadows, rim light, ink outlines, 3x supersampling, fixed 3/4 camera. Sheets live in `public/sprites/` (front, back and sleeping poses, 4 idle frames each); the game draws them with Canvas 2D. Layout and camera are in `src/data/sprites.ts`. After editing a model run `npm run sprites` and commit the PNGs. Asset sources and licenses: [CREDITS.md](CREDITS.md).

## Dev
```
npm install
npm run dev      # http://localhost:5173 (also on LAN via --host)
npm test         # Vitest, pure logic
npm run build
```
Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Layout
| Path | What |
|---|---|
| `src/data/` | Tables: creatures, skills, items, enemies, tower floors |
| `src/logic/` | Pure, deterministic run + battle logic, versioned save (v2) |
| `src/ui/draw.ts` | Canvas 2D rendering |
| `src/main.ts` | Input, DOM panel, 60 Hz fixed-timestep loop |
| `tests/` | Vitest unit tests |
