# Capsule Lab RPG — notes for Claude

- Andy reads diagrams, not text flowcharts. `docs/flowchart-dev.svg` (dev/deploy workflow) and `docs/flowchart-game.svg` (game flow) are generated from `FLOWS` in `scripts/flowchart.mjs`.
- Whenever a change alters the dev/deploy workflow or the player-facing game flow, update `FLOWS`, run `npm run flowchart`, commit the SVGs with the change, and show Andy the updated picture.
- Keep game logic pure in `src/logic/` with Vitest tests; data in `src/data/`; rendering in `src/ui/`.
- Push to `main` deploys to https://tofuic.github.io/capsule-lab-rpg/ via GitHub Actions.
