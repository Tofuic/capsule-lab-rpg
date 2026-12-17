import { SPRITES, SPRITE_ANCHOR_Y, SPRITE_CELL, SPRITE_FRAMES, type Pose, type SpriteId } from '../data/sprites';

type Ctx = CanvasRenderingContext2D;

/** Loaded sheets; a sheet is missing until its image finishes loading (callers then fall back to vector art). */
const sheets = new Map<SpriteId, HTMLImageElement>();

export function loadSprites(): void {
  for (const id of Object.keys(SPRITES) as SpriteId[]) {
    const img = new Image();
    img.onload = () => sheets.set(id, img);
    img.src = `${import.meta.env.BASE_URL}sprites/${SPRITES[id].file}`;
  }
}

/**
 * Draw one frame of a sprite so that its ground point lands on (x, groundY).
 * unitPx: on-screen size of one model world unit. Returns false if the sheet is not ready.
 */
export function drawSprite(c: Ctx, id: SpriteId, pose: Pose, frame: number, x: number, groundY: number, unitPx: number): boolean {
  const img = sheets.get(id);
  const sheet = SPRITES[id];
  const row = sheet.rows.findIndex((r) => r[0] === pose);
  if (!img || row < 0) return false;
  const k = unitPx / sheet.scale, d = SPRITE_CELL * k;
  const f = ((Math.floor(frame) % SPRITE_FRAMES) + SPRITE_FRAMES) % SPRITE_FRAMES;
  c.drawImage(img, f * SPRITE_CELL, row * SPRITE_CELL, SPRITE_CELL, SPRITE_CELL, x - d / 2, groundY - d * SPRITE_ANCHOR_Y, d, d);
  return true;
}
