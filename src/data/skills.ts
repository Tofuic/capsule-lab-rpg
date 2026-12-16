import type { Element } from './creatures';

export interface Skill {
  name: string;
  kind: 'attack' | 'heal';
  /** Attack power, or HP restored for heal skills. */
  power: number;
  mp: number;
  element: Element | null;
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
} satisfies Record<string, Skill>;
export type SkillId = keyof typeof SKILLS;

/** Skills that can show up as battle rewards or in the vending machine. */
export const SKILL_POOL: SkillId[] = ['focusJab', 'thornVolley', 'flareDash', 'riptide', 'patchUp'];
export const MAX_SKILLS = 4;
