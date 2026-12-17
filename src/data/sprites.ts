/**
 * Pre-rendered 2.5D sprite sheets (made by `npm run sprites` from art/models.mjs).
 * Sheet layout: one row per pose, FRAMES columns, each cell CELL x CELL px.
 * The ground point under the character sits at (CELL/2, CELL*ANCHOR_Y) in every cell.
 */
export const SPRITE_CELL = 256;
export const SPRITE_FRAMES = 4;
export const SPRITE_ANCHOR_Y = 0.86;
/** Camera: fixed 3/4 orthographic view. yaw in degrees (0 = facing camera), pitch tilts the camera down. */
export const SPRITE_PITCH = 18;

export type Pose = 'front' | 'back' | 'asleep' | 'idle' | 'broken';
export interface SpriteSheet {
  file: string;
  /** Render scale, px per world unit inside a cell. */
  scale: number;
  /** Rows in sheet order; each row is [pose, yaw degrees, model options]. */
  rows: [Pose, number, Record<string, unknown>][];
}

export const SPRITES = {
  mossling: { file: 'mossling.png', scale: 180, rows: [['front', -25, {}], ['back', 215, {}], ['asleep', -25, { asleep: true }]] },
  emberpup: { file: 'emberpup.png', scale: 180, rows: [['front', -25, {}], ['back', 215, {}], ['asleep', -25, { asleep: true }]] },
  driplet: { file: 'driplet.png', scale: 180, rows: [['front', -25, {}], ['back', 215, {}], ['asleep', -25, { asleep: true }]] },
  dummy: { file: 'dummy.png', scale: 140, rows: [['idle', -30, {}], ['broken', -30, { broken: true }]] },
  bigDummy: { file: 'big-dummy.png', scale: 140, rows: [['idle', -30, { color: '#9c7a4b' }], ['broken', -30, { broken: true, color: '#9c7a4b' }]] },
} satisfies Record<string, SpriteSheet>;
export type SpriteId = keyof typeof SPRITES;
