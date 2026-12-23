// Renders the app icons (the hero's head on a dusk background) from the 3D model. Run: npm run icons
import { writeFileSync } from 'node:fs';
import { encodePNG, render } from '../art/toon.mjs';
import { MODELS } from '../art/models.mjs';

const D = Math.PI / 180, TOP = [58, 52, 104], BOTTOM = [240, 150, 104];
for (const size of [192, 512]) {
  const fg = render(MODELS.heroBody(0.25, {}), { w: size, h: size, yaw: -22 * D, pitch: 14 * D, scale: size * 1.05, originX: size * 0.5, originY: size * 1.4 }, 2);
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, a = fg[i + 3] / 255, k = y / size;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(fg[i + c] * a + (TOP[c] + (BOTTOM[c] - TOP[c]) * k) * (1 - a));
    out[i + 3] = 255;
  }
  writeFileSync(`public/icon-${size}.png`, encodePNG(out, size, size));
}
console.log('icons written');
