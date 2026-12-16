# Capsule Lab RPG

A tiny turn-based creature-collecting demo for phones (iPhone Safari first).
One lab room: pick a starter from 3 capsules on the table, then battle your rival Rook.

**Play:** https://tofuic.github.io/capsule-lab-rpg/
(On iPhone: Share → Add to Home Screen for fullscreen.)

## Flowcharts
Generated from `scripts/flowchart.mjs` (`npm run flowchart`). Update them whenever the workflow or game flow changes.

<p>
<img src="docs/flowchart-dev.svg" alt="How a change gets to your iPhone" width="380">
<img src="docs/flowchart-game.svg" alt="How the game plays" width="380">
</p>

## Controls
- Tap floor to walk, tap a capsule to inspect/choose, tap Rook to battle.
- Tap the text box to advance dialog.

## Creatures (original, placeholder shapes)
| Name | Element | Beats |
|---|---|---|
| Mossling | Leaf | Tide |
| Emberpup | Ember | Leaf |
| Driplet | Tide | Ember |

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
| `src/data/` | Creature, move and room tables |
| `src/logic/` | Pure, deterministic game + battle logic, versioned save |
| `src/ui/draw.ts` | Canvas 2D rendering |
| `src/main.ts` | Input, DOM panel, 60 Hz fixed-timestep loop |
| `tests/` | Vitest unit tests |
