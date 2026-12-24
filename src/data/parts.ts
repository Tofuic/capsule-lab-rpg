import type { Slot, WeaponClass } from './hero';

export type BuffStat = 'atk' | 'def';

/** A part for the hero's body. Fitted parts are the actions you can take in battle, and they show on the body. */
export interface Part {
  name: string;
  /** Where it bolts on. null = built into the body, always there. */
  slot: Slot | null;
  /** attack: deals damage (may also buff/drain). heal: repairs HP. buff: raises a stat only. */
  kind: 'attack' | 'heal' | 'buff';
  /** Attack power, or HP repaired for heal parts. 0 for pure buffs. */
  power: number;
  /** Battery charge used each time. */
  energy: number;
  weapon: WeaponClass | null;
  /** Self buff applied after the action (stages, see BUFF_STEP). */
  buff?: { stat: BuffStat; stages: number };
  /** Repair this fraction of the damage dealt. */
  drain?: number;
  desc: string;
}

export const PARTS = {
  tinFist: { name: 'Tin Fist', slot: null, kind: 'attack', power: 8, energy: 0, weapon: null, desc: 'The hand you woke up with. Needs no battery.' },
  malletArm: { name: 'Mallet Arm', slot: 'right', kind: 'attack', power: 12, energy: 3, weapon: 'hammer', desc: 'A quick overhead bonk.' },
  nibblerDisc: { name: 'Nibbler Disc', slot: 'right', kind: 'attack', power: 12, energy: 3, weapon: 'spinner', desc: 'A small toothed disc that chews edges.' },
  flipPaddle: { name: 'Flip Paddle', slot: 'right', kind: 'attack', power: 12, energy: 3, weapon: 'flipper', desc: 'Pops the foe up off its wheels.' },
  // Found or bought during a run
  spikeRam: { name: 'Spike Ram', slot: 'left', kind: 'attack', power: 14, energy: 4, weapon: null, desc: 'A hardened spike for a straight charge.' },
  sledgeArm: { name: 'Sledge Arm', slot: 'left', kind: 'attack', power: 20, energy: 7, weapon: 'hammer', desc: 'A heavy hammer that dents anything under it.' },
  drumSpinner: { name: 'Drum Spinner', slot: 'left', kind: 'attack', power: 20, energy: 7, weapon: 'spinner', desc: 'A fat spinning drum that throws sparks.' },
  airLauncher: { name: 'Air Launcher', slot: 'left', kind: 'attack', power: 20, energy: 7, weapon: 'flipper', desc: 'A compressed-air ram that throws the foe.' },
  repairArm: { name: 'Repair Arm', slot: 'back', kind: 'heal', power: 16, energy: 5, weapon: null, desc: 'Welds you up mid-fight. Repairs 16 HP.' },
  overclockChip: { name: 'Overclock Chip', slot: 'back', kind: 'buff', power: 0, energy: 3, weapon: null, buff: { stat: 'atk', stages: 1 }, desc: 'ATK up one stage for 3 turns.' },
  armorSkirts: { name: 'Armor Skirts', slot: 'frame', kind: 'buff', power: 0, energy: 3, weapon: null, buff: { stat: 'def', stages: 1 }, desc: 'DEF up one stage for 3 turns.' },
  // Stronger light weapons and armor with a side effect
  scrapMagnet: { name: 'Scrap Magnet', slot: 'right', kind: 'attack', power: 10, energy: 4, weapon: 'hammer', drain: 0.5, desc: 'A magnetic hammer that rips metal off the foe. Repairs half the damage dealt.' },
  flywheel: { name: 'Flywheel', slot: 'right', kind: 'attack', power: 10, energy: 4, weapon: 'spinner', buff: { stat: 'atk', stages: 1 }, desc: 'A hit that keeps the disc spinning up. ATK up one stage.' },
  bulwarkWedge: { name: 'Bulwark Wedge', slot: 'frame', kind: 'buff', power: 0, energy: 4, weapon: null, buff: { stat: 'def', stages: 2 }, desc: 'Drops a thick front wedge. DEF up two stages.' },
} satisfies Record<string, Part>;
export type PartId = keyof typeof PARTS;

/** The three light weapons on the workbench you wake up on; you take one. */
export const STARTERS = ['malletArm', 'nibblerDisc', 'flipPaddle'] as const satisfies PartId[];
export type StarterId = (typeof STARTERS)[number];
/** Always available, whatever is fitted. */
export const BUILT_IN: PartId = 'tinFist';
/** Parts that can show up as battle rewards, in storage rooms or in the parts shop. */
export const PART_POOL: PartId[] = ['spikeRam', 'sledgeArm', 'drumSpinner', 'airLauncher', 'repairArm', 'overclockChip', 'armorSkirts', 'scrapMagnet', 'flywheel', 'bulwarkWedge'];
