import type { WeaponClass } from './hero';
import type { BuffStat } from './parts';

export interface EnemyMove {
  name: string;
  /** attack: hits you. buff: raises own stat. wind: does nothing this turn (telegraphs the next). */
  kind: 'attack' | 'buff' | 'wind';
  power: number;
  weapon: WeaponClass | null;
  buff?: { stat: BuffStat; stages: number };
  /** Intent text shown before the player picks an action. */
  intent: string;
}

export const ENEMY_MOVES = {
  rivetShot: { name: 'Rivet Shot', kind: 'attack', power: 8, weapon: null, intent: 'Rivet Shot' },
  nailVolley: { name: 'Nail Volley', kind: 'attack', power: 12, weapon: 'hammer', intent: 'Nail Volley (big)' },
  rotorNick: { name: 'Rotor Nick', kind: 'attack', power: 7, weapon: null, intent: 'Rotor Nick' },
  deepCut: { name: 'Deep Cut', kind: 'attack', power: 13, weapon: 'spinner', intent: 'Deep Cut (big)' },
  shove: { name: 'Shove', kind: 'attack', power: 8, weapon: null, intent: 'Shove' },
  lowerSkirts: { name: 'Lower Skirts', kind: 'buff', power: 0, weapon: null, buff: { stat: 'def', stages: 1 }, intent: 'Lower Skirts (DEF up)' },
  stomp: { name: 'Stomp', kind: 'attack', power: 10, weapon: null, intent: 'Stomp' },
  chargeUp: { name: 'Charge Up', kind: 'wind', power: 0, weapon: null, intent: 'Charging hydraulics...' },
  fullCrush: { name: 'Full Crush', kind: 'attack', power: 22, weapon: null, intent: 'FULL CRUSH! Guard!' },
  // tier 2
  hornRam: { name: 'Horn Ram', kind: 'attack', power: 10, weapon: null, intent: 'Horn Ram' },
  plateUp: { name: 'Plate Up', kind: 'buff', power: 0, weapon: null, buff: { stat: 'def', stages: 1 }, intent: 'Plate Up (DEF up)' },
  pileDriver: { name: 'Pile Driver', kind: 'attack', power: 15, weapon: 'hammer', intent: 'Pile Driver (big)' },
  discNick: { name: 'Disc Nick', kind: 'attack', power: 8, weapon: null, intent: 'Disc Nick' },
  spinUp: { name: 'Spin Up', kind: 'wind', power: 0, weapon: null, intent: 'Spinning up...' },
  fullSpeedDisc: { name: 'Full-Speed Disc', kind: 'attack', power: 20, weapon: 'spinner', intent: 'FULL-SPEED DISC! Guard!' },
  nudge: { name: 'Nudge', kind: 'attack', power: 9, weapon: null, intent: 'Nudge' },
  pressurize: { name: 'Pressurize', kind: 'buff', power: 0, weapon: null, buff: { stat: 'atk', stages: 1 }, intent: 'Pressurize (ATK up)' },
  airToss: { name: 'Air Toss', kind: 'attack', power: 14, weapon: 'flipper', intent: 'Air Toss (big)' },
} satisfies Record<string, EnemyMove>;
export type EnemyMoveId = keyof typeof ENEMY_MOVES;

/** cycle: plays moves in order, looping. random: weighted pick each turn (seeded). */
export type EnemyAi =
  | { kind: 'cycle'; seq: EnemyMoveId[] }
  | { kind: 'random'; weights: [EnemyMoveId, number][] };

export interface Enemy {
  name: string;
  weapon: WeaponClass | null;
  hp: number; atk: number; def: number;
  ai: EnemyAi;
  /** Once HP falls below this fraction, gain a permanent buff (boss overdrive). */
  enrage?: { belowPct: number; stat: BuffStat; stages: number };
  /** Scrap salvaged when beaten. */
  scrap: number;
  color: string;
  /** Draw scale relative to a normal foe. */
  size: number;
}

export const ENEMIES = {
  rivetMite: { name: 'Rivet Mite', weapon: 'hammer', hp: 34, atk: 9, def: 8, scrap: 40, color: '#5aa35c', size: 0.9,
    ai: { kind: 'cycle', seq: ['rivetShot', 'rivetShot', 'nailVolley'] } },
  sawDrone: { name: 'Saw Drone', weapon: 'spinner', hp: 30, atk: 11, def: 7, scrap: 40, color: '#e0773a', size: 0.9,
    ai: { kind: 'random', weights: [['rotorNick', 60], ['deepCut', 40]] } },
  rampRat: { name: 'Ramp Rat', weapon: 'flipper', hp: 40, atk: 8, def: 10, scrap: 40, color: '#4f8fd0', size: 0.9,
    ai: { kind: 'cycle', seq: ['shove', 'shove', 'lowerSkirts'] } },
  pistonOx: { name: 'Piston Ox', weapon: 'hammer', hp: 48, atk: 11, def: 13, scrap: 50, color: '#3f7d4a', size: 0.95,
    ai: { kind: 'cycle', seq: ['hornRam', 'plateUp', 'hornRam', 'pileDriver'] } },
  discHornet: { name: 'Disc Hornet', weapon: 'spinner', hp: 38, atk: 12, def: 10, scrap: 50, color: '#efb02e', size: 0.9,
    ai: { kind: 'cycle', seq: ['discNick', 'discNick', 'spinUp', 'fullSpeedDisc'] } },
  loaderCrab: { name: 'Loader Crab', weapon: 'flipper', hp: 46, atk: 11, def: 12, scrap: 50, color: '#3a78b8', size: 0.95,
    ai: { kind: 'random', weights: [['nudge', 50], ['pressurize', 20], ['airToss', 30]] } },
  grandCompactor: { name: 'Grand Compactor', weapon: null, hp: 170, atk: 16, def: 13, scrap: 0, color: '#8a93a8', size: 1.1,
    ai: { kind: 'cycle', seq: ['stomp', 'stomp', 'chargeUp', 'fullCrush'] }, enrage: { belowPct: 0.5, stat: 'atk', stages: 1 } },
} satisfies Record<string, Enemy>;
export type EnemyId = keyof typeof ENEMIES;
