/**
 * Pre-rendered 2.5D sprite sheets (made by `npm run sprites` from art/models.mjs).
 * Sheet layout: one row per pose, FRAMES columns, each cell CELL x CELL px.
 * The ground point under the bot sits at (CELL/2, CELL*ANCHOR_Y) in every cell.
 */
export const SPRITE_CELL = 256;
export const SPRITE_FRAMES = 4;
export const SPRITE_ANCHOR_Y = 0.86;
/** Camera: fixed 3/4 orthographic view. yaw in degrees (0 = facing camera), pitch tilts the camera down. */
export const SPRITE_PITCH = 18;

export type Pose = 'front' | 'back' | 'off' | 'idle' | 'broken';
export interface SpriteSheet {
  file: string;
  /** Render scale, px per world unit inside a cell. */
  scale: number;
  /** Rows in sheet order; each row is [pose, yaw degrees, model options]. */
  rows: [Pose, number, Record<string, unknown>][];
  /** Layer sheets: the model this one is drawn on top of. Hidden parts are already cut away, so layers just stack. */
  over?: string;
}

// This table is also read by scripts/render-sprites.mjs, so keep it a plain object literal.
export const SPRITES = {
  heroBody: { file: 'hero-body.png', scale: 165, rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  malletArm: { file: 'hero-mallet-arm.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  nibblerDisc: { file: 'hero-nibbler-disc.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  flipPaddle: { file: 'hero-flip-paddle.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  scrapMagnet: { file: 'hero-scrap-magnet.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  flywheel: { file: 'hero-flywheel.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  sledgeArm: { file: 'hero-sledge-arm.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  drumSpinner: { file: 'hero-drum-spinner.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  airLauncher: { file: 'hero-air-launcher.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  spikeRam: { file: 'hero-spike-ram.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  repairArm: { file: 'hero-repair-arm.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  overclockChip: { file: 'hero-overclock-chip.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  armorSkirts: { file: 'hero-armor-skirts.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  bulwarkWedge: { file: 'hero-bulwark-wedge.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  torqueMotor: { file: 'hero-torque-motor.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  titaniumPlate: { file: 'hero-titanium-plate.png', scale: 165, over: 'heroBody', rows: [['front', -25, {}], ['back', 145, {}], ['off', -25, { off: true }]] },
  // helpers met along the way
  bonkbox: { file: 'bonkbox.png', scale: 150, rows: [['front', -25, {}]] },
  whizzle: { file: 'whizzle.png', scale: 170, rows: [['front', -25, {}]] },
  scooplet: { file: 'scooplet.png', scale: 170, rows: [['front', -25, {}]] },
  // foes
  rivetMite: { file: 'rivet-mite.png', scale: 170, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
  sawDrone: { file: 'saw-drone.png', scale: 170, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
  rampRat: { file: 'ramp-rat.png', scale: 170, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
  pistonOx: { file: 'piston-ox.png', scale: 160, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
  discHornet: { file: 'disc-hornet.png', scale: 160, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
  loaderCrab: { file: 'loader-crab.png', scale: 160, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
  grandCompactor: { file: 'grand-compactor.png', scale: 135, rows: [['idle', -30, {}], ['broken', -30, { down: true }]] },
} satisfies Record<string, SpriteSheet>;
export type SpriteId = keyof typeof SPRITES;
