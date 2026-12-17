# Capsule Lab RPG

A tiny roguelike tower climb for phones (iPhone Safari first).
Pick a partner creature on the ground floor, then climb a 12-floor tower that is generated fresh from each run's seed, choosing your route through battles, treasure, vending machines and rest pods.

**Play:** https://tofuic.github.io/capsule-lab-rpg/
(On iPhone: Share → Add to Home Screen for fullscreen.)

## Flowcharts
Generated from `scripts/flowchart.mjs` (`npm run flowchart`). Update them whenever the workflow or game flow changes.

<p>
<img src="docs/flowchart-dev.svg" alt="How a change gets to your iPhone" width="380">
<img src="docs/flowchart-game.svg" alt="How a tower climb plays" width="480">
<img src="docs/flowchart-battle.svg" alt="One battle turn" width="480">
</p>

## The tower (12 floors, branching)
```
F12  ★ Final battle (Capsule Golem)
F11  ♥ Summit rest pod, full heal (all routes merge)
F3-F10  branching map: 3 columns, 2-3 rooms per floor, each links to 1-2 rooms above
F2   ⚔ Battle (Mite, Moth or Slug)
F1   ◎ Pick partner
```
| Room | Odds | What happens |
|---|---|---|
| ⚔ Battle | 50 | Foe (F2-F6: Mite/Moth/Slug, F7-F10: Beetle/Wasp/Crab). Win chips, level up, then a skill disc or bonus chips |
| ▣ Treasure | 20 | Take one: a skill disc, a gear piece, or 40 chips |
| ¤ Vending machine | 15 | Both drinks, one gear piece, one skill disc |
| ♥ Rest pod | 15 | +50% HP, full MP |

Map rules (enforced by the generator, tested over 1,000 seeds): no shop/rest on F3, no rest on F10, no treasure/shop/rest twice in a row on a route, every floor has a battle, every route has at least 4 battles and 1 shop, links never cross. The map uses its own seeded RNG stream (`src/logic/map.ts`); all odds and rules are in `src/data/tower.ts`.

Level up after every battle win: +4 max HP, +1 max MP, +1 ATK, +1 DEF. On the map, tap a glowing room or its button. Runs save automatically; **Give up** starts over.

## Controls
- Tap buttons in the bottom panel. On floor 1, the tower map and the shop you can also tap capsules, rooms or machine slots on screen.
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
| Bramble Beetle | Leaf | 48/11/13 | Horn Ram, Shell Up, Horn Ram, Briar Crush |
| Kiln Wasp | Ember | 38/12/10 | Sting, Sting, Hover, Blaze Dive |
| Reef Crab | Tide | 46/11/12 | Pinch 50% / Clamp 20% / Surf Smash 30% |
| Capsule Golem | none | 150/16/13 | Slam, Slam, Charge, Mega Slam; ATK +1 below 50% HP |

Signature skills (offered only to their partner): Sap Sip (Mossling, drains HP), Kindle (Emberpup, hit + ATK up), Bubble Wall (Driplet, DEF +2).
All numbers live in `src/data/` (skills, enemies) and `src/logic/battle.ts` (constants). `tests/sim.ts` is a scripted auto-player; the balance test plays 200 seeded climbs per partner and checks that a sensible route wins at least half the time (currently 67-78%) and a fight-only route that skips shops and pods rarely does.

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
| `src/logic/` | Pure, deterministic run + battle logic, versioned save (v4) |
| `src/ui/draw.ts` | Canvas 2D rendering |
| `src/main.ts` | Input, DOM panel, 60 Hz fixed-timestep loop |
| `tests/` | Vitest unit tests |
