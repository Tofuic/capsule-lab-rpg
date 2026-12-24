# Awakened Iron

A small roguelike for phones (iPhone Safari first). You used to be human. You wake up on the lowest floor of a deep underground laboratory, in a body made of tin, with a voice called Ohm in your head. Bolt on the parts you find, fight what the lab sends after you, and climb eleven floors to get out at ground level.

**Play:** https://tofuic.github.io/capsule-lab-rpg/
(On iPhone: Share → Add to Home Screen for fullscreen.)

## Flowcharts
Generated from `scripts/flowchart.mjs` (`npm run flowchart`). Update them whenever the workflow or game flow changes.

<p>
<img src="docs/flowchart-dev.svg" alt="How a change gets to your iPhone" width="380">
<img src="docs/flowchart-game.svg" alt="How a run plays" width="480">
<img src="docs/flowchart-battle.svg" alt="One battle turn" width="480">
</p>

## Controls
Everything you choose is on the game screen; nothing is repeated below it. Tap areas and tiles are in `src/logic/deck.ts`.

| Touch | Skill in battle | Shop shelf | Find (after a win, or in Storage) | Map room |
|---|---|---|---|---|
| Tap | Use it | Buy it | Take it | Go there |
| Hold 0.35 s | Show details | Show details | Show details | - |

Parts in shops and finds carry a tag with their body slot and what is in it. If the slot is full, tapping opens a card that compares the old and new part, with Swap or Keep; an empty slot is fitted at once.

Lifting after a hold, or sliding off, does nothing. There are no buttons below the game screen: Leave, Repair, Continue and so on are tiles at its bottom edge. A line at the top always shows HP, battery and scrap. Give up is in the menu, top right.

## You are the robot
```
            back  (support module)
              |
right arm -- tin body -- left arm
light weapon  |          heavy weapon
            frame (armor)
```
Each part fits one slot. Fitting a part into a full slot throws the old one out. Every fitted part is an action in battle and shows on the body. The right-arm weapon also sets your weapon class. The Tin Fist is built in and free.

| Slot | Part | Battery | Effect |
|---|---|---|---|
| built in | Tin Fist | 0 | Power 8 |
| Right arm | Mallet Arm / Nibbler Disc / Flip Paddle (pick one on B11) | 3 | Power 12, hammer / spinner / flipper |
| Right arm | Scrap Magnet | 4 | Hammer, power 10, repairs half the damage dealt |
| Right arm | Flywheel | 4 | Spinner, power 10, ATK +1 stage |
| Left arm | Sledge Arm / Drum Spinner / Air Launcher | 7 | Power 20, hammer / spinner / flipper |
| Left arm | Spike Ram | 4 | Power 14, no class |
| Back | Repair Arm | 5 | Repairs 16 HP |
| Back | Overclock Chip | 3 | ATK +1 stage |
| Frame | Armor Skirts | 3 | DEF +1 stage |
| Frame | Bulwark Wedge | 4 | DEF +2 stages |

Upgrades (Torque Motor +3 ATK, Titanium Plate +3 DEF) last the whole run, take no slot, and stack.

**Ohm** only narrates: story, hints and jokes. Lines are in `src/data/narrator.ts`; which line fits the moment is decided by a pure function in `src/logic/narrator.ts` that never touches the run's random stream.

## The lab (12 floors, branching, bottom to top)
```
G      ★ Exit gate at ground level (Grand Compactor)
B1     ✚ Last repair bay, full repair (all routes merge)
B9-B2  branching map: 3 columns, 2-3 rooms per floor, each links to 1-2 rooms on the floor above
B10    ⚔ Battle (Rivet Mite, Saw Drone or Ramp Rat)
B11    ◎ Wake up, take your first part
```
| Room | Odds | What happens |
|---|---|---|
| ⚔ Battle | 50 | Foe (B10-B6 tier 1, B5-B2 tier 2). Win scrap, level up, then a part or bonus scrap |
| ▣ Storage | 20 | Take one: a part, an upgrade, or 40 scrap |
| ¤ Parts shop | 15 | Repair Kit, Battery Pack, one upgrade, one part |
| ✚ Repair bay | 15 | +50% HP, full battery |

Map rules (enforced by the generator, tested over 1,000 seeds): no shop/repair bay on B9, no repair bay on B2, no storage/shop/repair bay twice in a row on a route, every floor has a battle, every route has at least 4 battles and 1 shop, links never cross. The map uses its own seeded RNG stream (`src/logic/map.ts`); all odds and rules are in `src/data/tower.ts`. Code counts floors 0-11 from the bottom; `floorLabel` turns them into B11 to G.

Level up after every battle win: +4 max HP, +1 max battery, +1 ATK, +1 DEF. Start: 41 HP, 14 battery, 11 ATK, 11 DEF. Runs save automatically; **Give up** starts over.

## Battles
Turn-based, one action per turn. The foe's **next move is shown in advance** (bubble + panel). Toolbox items and Guard use your turn.

| Rule | Value |
|---|---|
| Damage | `floor(power × ATK / DEF × class × crit × guard × rand(0.85-1.00) / 1.2)`, min 1 |
| Weapon classes | Hammer > Flipper > Spinner > Hammer: ×1.5 strong, ×0.67 weak |
| Crit | 1/16 chance, ×1.5 |
| Guard | Next hit ×0.5, +3 battery |
| Recharge | +1 battery every turn |
| Buffs | ±25% ATK/DEF per stage, max ±2, 3 turns |

| Foe | Class | HP/ATK/DEF | Pattern |
|---|---|---|---|
| Rivet Mite | Hammer | 34/9/8 | Rivet Shot, Rivet Shot, Nail Volley |
| Saw Drone | Spinner | 30/11/7 | Rotor Nick 60% / Deep Cut 40% |
| Ramp Rat | Flipper | 40/8/10 | Shove, Shove, Lower Skirts |
| Piston Ox | Hammer | 48/11/13 | Horn Ram, Plate Up, Horn Ram, Pile Driver |
| Disc Hornet | Spinner | 38/12/10 | Disc Nick, Disc Nick, Spin Up, Full-Speed Disc |
| Loader Crab | Flipper | 46/11/12 | Nudge 50% / Pressurize 20% / Air Toss 30% |
| Grand Compactor | none | 170/16/13 | Stomp, Stomp, Charge Up, Full Crush; ATK +1 below 50% HP |

All numbers live in `src/data/` and `src/logic/battle.ts` (constants). `tests/sim.ts` is a scripted auto-player; the balance test plays 200 seeded runs per starting weapon and checks that a sensible route wins at least half the time (currently 68-71% over 400 seeds) and a fight-only route that skips shops and repair bays rarely does.

## 2.5D art
All robots are original low-poly models (`art/models.mjs`) rendered offline to cel-shaded sprite sheets by a small dependency-free toon renderer (`art/toon.mjs`): 3 light bands, cool shadows, rim light, ink outlines, 3x supersampling, fixed 3/4 camera. The hero is one body sheet plus one layer sheet per part; layers are rendered with the body as a cut-out mask, so the game just stacks them. Layout and camera are in `src/data/sprites.ts`. After editing a model run `npm run sprites` (or `npm run sprites -- heroBody malletArm` for some of them) and commit the PNGs. A change to the hero's body means re-rendering its layers too. Asset sources and licenses: [CREDITS.md](CREDITS.md).

## Sound and music
Everything is synthesized in the browser with Web Audio from the tables in `src/data/audio.ts`. There are no audio files, so nothing to download or license, and it works offline.

| Screen | Track |
|---|---|
| Wake up | `wake`, 84 bpm, music box |
| Map, storage, reward | `road`, 116 bpm |
| Battle | `battle`, 150 bpm, metal clanks in the beat |
| Exit gate | `boss`, 156 bpm, 12% faster in overdrive |
| Parts shop / repair bay | `shop`, 108 bpm swing / `rest`, 80 bpm waltz |
| Victory / shutdown | `victory` / `defeat`, play once |

Hammers clang, spinners grind, flippers hiss and thud; heavy moves (power 14+) add a boom. The foe's reply sounds 0.45 s after your action. `takeTurn` returns a list of turn events, and `src/logic/audio.ts` (pure, tested) turns events and state changes into sounds. `src/ui/audio.ts` plays them.

The menu button (top right) sets music and sounds separately (Off / Low / Mid / High), saved under its own versioned localStorage key. Audio starts on the first tap, as iOS requires. Where Safari supports `navigator.audioSession`, the game asks for the `ambient` type, which is meant to respect the silent switch and mix with your own music.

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
| `src/data/` | Tables: hero and slots, parts, items, enemies, narrator lines, lab floors, music and sounds |
| `src/logic/` | Pure, deterministic run, battle, map, narrator and sound-cue logic, versioned save (v5) |
| `src/ui/draw.ts` | Canvas 2D rendering |
| `src/ui/audio.ts` | Web Audio synth and note scheduler |
| `src/main.ts` | Input, DOM panel, 60 Hz fixed-timestep loop |
| `tests/` | Vitest unit tests |
