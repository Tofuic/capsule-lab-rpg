import type { Element } from './creatures';

export type BuffStat = 'atk' | 'def';

export interface Skill {
  name: string;
  /** attack: deals damage (may also buff/drain). heal: restores HP. buff: raises a stat only. */
  kind: 'attack' | 'heal' | 'buff';
  /** Attack power, or HP restored for heal skills. 0 for pure buffs. */
  power: number;
  mp: number;
  element: Element | null;
  /** Self buff applied after the action (stages, see BUFF_STEP). */
  buff?: { stat: BuffStat; stages: number };
  /** Heal this fraction of the damage dealt. */
  drain?: number;
  /** Signature skill: only this partner can be offered/learn it. */
  only?: string; // a CreatureId (kept as string to avoid a circular type; checked in tests)
  desc: string;
}

export const SKILLS = {
  bump: { name: 'Bump', kind: 'attack', power: 8, mp: 0, element: null, desc: 'A plain body bump. Free.' },
  vineSnap: { name: 'Vine Snap', kind: 'attack', power: 12, mp: 3, element: 'leaf', desc: 'Lashes with a springy vine.' },
  cinderNip: { name: 'Cinder Nip', kind: 'attack', power: 12, mp: 3, element: 'ember', desc: 'A warm little bite.' },
  splashJab: { name: 'Splash Jab', kind: 'attack', power: 12, mp: 3, element: 'tide', desc: 'A quick jet of water.' },
  // Reward / shop pool
  focusJab: { name: 'Focus Jab', kind: 'attack', power: 14, mp: 4, element: null, desc: 'Steady aim, solid hit.' },
  thornVolley: { name: 'Thorn Volley', kind: 'attack', power: 20, mp: 7, element: 'leaf', desc: 'Sprays a fan of thorns.' },
  flareDash: { name: 'Flare Dash', kind: 'attack', power: 20, mp: 7, element: 'ember', desc: 'Charges in wrapped in sparks.' },
  riptide: { name: 'Riptide', kind: 'attack', power: 20, mp: 7, element: 'tide', desc: 'Pulls the foe under a wave.' },
  patchUp: { name: 'Patch Up', kind: 'heal', power: 16, mp: 5, element: null, desc: 'Restores 16 HP.' },
  revUp: { name: 'Rev Up', kind: 'buff', power: 0, mp: 3, element: null, buff: { stat: 'atk', stages: 1 }, desc: 'ATK up one stage for 3 turns.' },
  brace: { name: 'Brace', kind: 'buff', power: 0, mp: 3, element: null, buff: { stat: 'def', stages: 1 }, desc: 'DEF up one stage for 3 turns.' },
  // Partner signatures
  sapSip: { name: 'Sap Sip', kind: 'attack', power: 10, mp: 4, element: 'leaf', drain: 0.5, only: 'mossling', desc: 'Sips sap from the foe. Heals half the damage.' },
  kindle: { name: 'Kindle', kind: 'attack', power: 10, mp: 4, element: 'ember', buff: { stat: 'atk', stages: 1 }, only: 'emberpup', desc: 'A hot nip that stokes its fire. ATK up one stage.' },
  bubbleWall: { name: 'Bubble Wall', kind: 'buff', power: 0, mp: 4, element: null, buff: { stat: 'def', stages: 2 }, only: 'driplet', desc: 'Wraps up in bubbles. DEF up two stages.' },
} satisfies Record<string, Skill>;
export type SkillId = keyof typeof SKILLS;

/** Skills that can show up as battle rewards or in the vending machine (signatures filtered by partner). */
export const SKILL_POOL: SkillId[] = ['focusJab', 'thornVolley', 'flareDash', 'riptide', 'patchUp', 'revUp', 'brace', 'sapSip', 'kindle', 'bubbleWall'];
export const MAX_SKILLS = 4;
