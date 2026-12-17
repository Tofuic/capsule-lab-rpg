import type { Element } from './creatures';
import type { BuffStat } from './skills';

export interface EnemyMove {
  name: string;
  /** attack: hits the partner. buff: raises own stat. wind: does nothing this turn (telegraphs the next). */
  kind: 'attack' | 'buff' | 'wind';
  power: number;
  element: Element | null;
  buff?: { stat: BuffStat; stages: number };
  /** Intent text shown before the player picks an action. */
  intent: string;
}

export const ENEMY_MOVES = {
  prick: { name: 'Prick', kind: 'attack', power: 8, element: null, intent: 'Prick' },
  thornSpray: { name: 'Thorn Spray', kind: 'attack', power: 12, element: 'leaf', intent: 'Thorn Spray (big)' },
  flutter: { name: 'Flutter', kind: 'attack', power: 7, element: null, intent: 'Flutter' },
  scorch: { name: 'Scorch', kind: 'attack', power: 13, element: 'ember', intent: 'Scorch (big)' },
  slap: { name: 'Slap', kind: 'attack', power: 8, element: null, intent: 'Slap' },
  harden: { name: 'Harden', kind: 'buff', power: 0, element: null, buff: { stat: 'def', stages: 1 }, intent: 'Harden (DEF up)' },
  slam: { name: 'Slam', kind: 'attack', power: 10, element: null, intent: 'Slam' },
  charge: { name: 'Charge', kind: 'wind', power: 0, element: null, intent: 'Charging up...' },
  megaSlam: { name: 'Mega Slam', kind: 'attack', power: 22, element: null, intent: 'MEGA SLAM! Guard!' },
  // tier 2
  hornRam: { name: 'Horn Ram', kind: 'attack', power: 10, element: null, intent: 'Horn Ram' },
  shellUp: { name: 'Shell Up', kind: 'buff', power: 0, element: null, buff: { stat: 'def', stages: 1 }, intent: 'Shell Up (DEF up)' },
  briarCrush: { name: 'Briar Crush', kind: 'attack', power: 15, element: 'leaf', intent: 'Briar Crush (big)' },
  sting: { name: 'Sting', kind: 'attack', power: 8, element: null, intent: 'Sting' },
  hover: { name: 'Hover', kind: 'wind', power: 0, element: null, intent: 'Hovering high...' },
  blazeDive: { name: 'Blaze Dive', kind: 'attack', power: 20, element: 'ember', intent: 'BLAZE DIVE! Guard!' },
  pinch: { name: 'Pinch', kind: 'attack', power: 9, element: null, intent: 'Pinch' },
  clamp: { name: 'Clamp', kind: 'buff', power: 0, element: null, buff: { stat: 'atk', stages: 1 }, intent: 'Clamp (ATK up)' },
  surfSmash: { name: 'Surf Smash', kind: 'attack', power: 14, element: 'tide', intent: 'Surf Smash (big)' },
} satisfies Record<string, EnemyMove>;
export type EnemyMoveId = keyof typeof ENEMY_MOVES;

/** cycle: plays moves in order, looping. random: weighted pick each turn (seeded). */
export type EnemyAi =
  | { kind: 'cycle'; seq: EnemyMoveId[] }
  | { kind: 'random'; weights: [EnemyMoveId, number][] };

export interface Enemy {
  name: string;
  element: Element | null;
  hp: number; atk: number; def: number;
  ai: EnemyAi;
  /** Once HP falls below this fraction, gain a permanent buff (boss rage). */
  enrage?: { belowPct: number; stat: BuffStat; stages: number };
  /** Chips dropped when beaten. */
  chips: number;
  color: string;
  /** Draw scale relative to a normal foe. */
  size: number;
}

export const ENEMIES = {
  thistleMite: { name: 'Thistle Mite', element: 'leaf', hp: 34, atk: 9, def: 8, chips: 40, color: '#6fae4f', size: 0.9,
    ai: { kind: 'cycle', seq: ['prick', 'prick', 'thornSpray'] } },
  cinderMoth: { name: 'Cinder Moth', element: 'ember', hp: 30, atk: 11, def: 7, chips: 40, color: '#e0773a', size: 0.9,
    ai: { kind: 'random', weights: [['flutter', 60], ['scorch', 40]] } },
  puddleSlug: { name: 'Puddle Slug', element: 'tide', hp: 40, atk: 8, def: 10, chips: 40, color: '#4f9fd8', size: 0.9,
    ai: { kind: 'cycle', seq: ['slap', 'slap', 'harden'] } },
  brambleBeetle: { name: 'Bramble Beetle', element: 'leaf', hp: 48, atk: 11, def: 13, chips: 50, color: '#4f8a3c', size: 0.95,
    ai: { kind: 'cycle', seq: ['hornRam', 'shellUp', 'hornRam', 'briarCrush'] } },
  kilnWasp: { name: 'Kiln Wasp', element: 'ember', hp: 38, atk: 12, def: 10, chips: 50, color: '#e8a23a', size: 0.9,
    ai: { kind: 'cycle', seq: ['sting', 'sting', 'hover', 'blazeDive'] } },
  reefCrab: { name: 'Reef Crab', element: 'tide', hp: 46, atk: 11, def: 12, chips: 50, color: '#d8604f', size: 0.95,
    ai: { kind: 'random', weights: [['pinch', 50], ['clamp', 20], ['surfSmash', 30]] } },
  capsuleGolem: { name: 'Capsule Golem', element: null, hp: 150, atk: 16, def: 13, chips: 0, color: '#8a93a8', size: 1.1,
    ai: { kind: 'cycle', seq: ['slam', 'slam', 'charge', 'megaSlam'] }, enrage: { belowPct: 0.5, stat: 'atk', stages: 1 } },
} satisfies Record<string, Enemy>;
export type EnemyId = keyof typeof ENEMIES;
