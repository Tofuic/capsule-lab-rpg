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
<img src="docs/flowchart-battle.svg" alt="One battle turn" width="480">
</p>

## Test tower (5 floors)
| Floor | Type | What happens |
|---|---|---|
| 1 | Pick partner | Tap a capsule on the lab table, then Choose |
| 2 | Battle | Thistle Mite, Cinder Moth or Puddle Slug (picked by the run seed). Win chips, then pick a skill or bonus chips |
| 3 | Vending machine | Spend chips on items, gear or a skill disc |
| 4 | Rest pod | Restore HP and MP |
| 5 | Final battle | Capsule Golem boss (90 HP, telegraphed Mega Slam, enrages below 50%). Win to reach the top |

Between floors the tower map shows your progress; tap **Climb**. Runs save automatically; **Give up** starts over.

## Controls
- Tap buttons in the bottom panel. On floor 1 and the shop you can also tap capsules or machine slots on screen.
- Skills cost MP (Bump is free). Bag items and Guard use your turn, so the enemy still acts.

## Battles
Turn-based, one action per turn. The foe's **next move is shown in advance** (speech bubble + panel), so you can plan.

| Rule | Value |
|---|---|
| Damage | `floor(power × ATK / DEF × elem × crit × guard × rand(0.85–1.00) / 1.2)`, min 1 |
| Elements | Leaf > Tide > Ember > Leaf: ×1.5 strong, ×0.67 weak |
| Crit | 1/16 chance, ×1.5 |
| Guard | Next hit ×0.5, +3 MP |
| MP regen | +1 MP every turn |
| Buffs | ±25% ATK/DEF per stage, max ±2, 3 turns |

| Foe | Elem | HP/ATK/DEF | Pattern |
|---|---|---|---|
| Thistle Mite | Leaf | 34/9/8 | Prick, Prick, Thorn Spray |
| Cinder Moth | Ember | 30/11/7 | Flutter 60% / Scorch 40% |
| Puddle Slug | Tide | 40/8/10 | Slap, Slap, Harden |
| Capsule Golem | none | 90/9/8 | Slam, Slam, Charge, Mega Slam; ATK +1 below 50% HP |

Signature skills (offered only to their partner): Sap Sip (Mossling, drains HP), Kindle (Emberpup, hit + ATK up), Bubble Wall (Driplet, DEF +2).
All numbers live in `src/data/` (skills, enemies) and `src/logic/battle.ts` (constants). `tests/sim.ts` is a scripted auto-player; the balance test checks that each partner usually beats the boss with the shop and rest pod and usually loses without them.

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
