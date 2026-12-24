# Awakened Iron (repo and URL stay capsule-lab-rpg) — notes for Claude

- Story: the player is reborn as a tin robot on the lowest floor (B11) of a deep underground laboratory, bolts on parts found during the run, and climbs to ground level (G) to escape. Ohm is a narrator only: no skills, levels or rule effects.
- Parts go in 4 body slots (`src/data/hero.ts`, `src/data/parts.ts`). A new part needs a slot, a model layer in `art/models.mjs` and a row in `src/data/sprites.ts`.
- The owner reads diagrams, not text flowcharts. `docs/flowchart-dev.svg` (dev/deploy workflow) and `docs/flowchart-game.svg` (game flow) are generated from `FLOWS` in `scripts/flowchart.mjs`.
- Whenever a change alters the dev/deploy workflow or the player-facing game flow, update `FLOWS`, run `npm run flowchart`, commit the SVGs with the change, and show the owner the updated picture.
- The game is a roguelike climb of 12 floors with a seeded branching map. Code counts floors 0-11 from the bottom; always show them with `floorLabel` (B11 up to G). Map shape, room odds, map rules, foe tiers and rewards are data in `src/data/tower.ts`; the generator is `src/logic/map.ts` (pure, tested over 1,000 seeds). Save schema is versioned in `src/logic/save.ts`; bump it when RunState changes shape.
- Keep game logic pure in `src/logic/` with Vitest tests; data in `src/data/`; rendering in `src/ui/`.
- Push to `main` deploys to https://tofuic.github.io/capsule-lab-rpg/ via GitHub Actions.
- This repo is PUBLIC. Never commit personal info (real name, email, local paths, machine names, tokens/.env, screenshots with personal data). Commits use the GitHub noreply email. `npm run check:public` runs as a pre-commit hook (`.githooks/`) and in CI; review the diff before every push.
- Battle numbers: data in `src/data/parts.ts` / `src/data/enemies.ts`, constants in `src/logic/battle.ts`. After retuning, run the balance test (`tests/game.test.ts` > boss > balance, uses the auto-player in `tests/sim.ts`).
