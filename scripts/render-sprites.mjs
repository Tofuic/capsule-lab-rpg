// Renders the 2.5D character sprite sheets into public/sprites/ from art/models.mjs.
// Run after changing a model or src/data/sprites.ts: npm run sprites  (output is committed)
// Name sprites to render only those: npm run sprites -- heroBody malletArm
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { render, blit, encodePNG } from '../art/toon.mjs';
import { MODELS } from '../art/models.mjs';

// Read the sprite table straight from the TS data file (plain object literal) so there is one source of truth.
const src = readFileSync(new URL('../src/data/sprites.ts', import.meta.url), 'utf8');
const num = (name) => Number(src.match(new RegExp(`${name} = ([\\d.]+)`))[1]);
const CELL = num('SPRITE_CELL'), FRAMES = num('SPRITE_FRAMES'), ANCHOR = num('SPRITE_ANCHOR_Y'), PITCH = num('SPRITE_PITCH');
const table = src.slice(src.indexOf('export const SPRITES = ') + 23, src.indexOf('} satisfies')) + '}';
const SPRITES = Function(`return (${table});`)();

const D = Math.PI / 180, only = process.argv.slice(2);
mkdirSync(new URL('../public/sprites/', import.meta.url), { recursive: true });
for (const [id, sheet] of Object.entries(SPRITES)) {
  if (only.length && !only.includes(id)) continue;
  const base = sheet.over && MODELS[sheet.over], model = MODELS[id];
  if (!model || (sheet.over && !base)) throw new Error(`no model for sprite ${id}`);
  const W = CELL * FRAMES, H = CELL * sheet.rows.length, out = new Uint8Array(W * H * 4);
  sheet.rows.forEach(([pose, yaw, opts], r) => {
    const frames = pose === 'broken' ? 1 : FRAMES;
    for (let f = 0; f < frames; f++) {
      const under = base ? base(f / FRAMES, opts) : []; // layers are cut to fit over their base model
      const view = { w: CELL, h: CELL, yaw: yaw * D, pitch: PITCH * D, scale: sheet.scale, originX: CELL / 2, originY: CELL * ANCHOR };
      blit(out, W, render([...under, ...model(f / FRAMES, opts)], view, 3, under.length), CELL, CELL, f * CELL, r * CELL);
    }
  });
  writeFileSync(new URL(`../public/sprites/${sheet.file}`, import.meta.url), encodePNG(out, W, H));
  console.log(`sprites/${sheet.file}  ${sheet.rows.map((r) => r[0]).join(', ')}`);
}
