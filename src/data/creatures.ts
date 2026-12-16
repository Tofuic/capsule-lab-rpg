import type { SkillId } from './skills';

export type Element = 'leaf' | 'ember' | 'tide';

/** Each element beats the one it maps to. */
export const BEATS: Record<Element, Element> = { leaf: 'tide', tide: 'ember', ember: 'leaf' };
export const ELEMENT_LABEL: Record<Element, string> = { leaf: 'Leaf', ember: 'Ember', tide: 'Tide' };

export interface Creature {
  name: string; element: Element; color: string;
  hp: number; mp: number; atk: number; def: number; skills: SkillId[]; blurb: string;
}

export const CREATURES = {
  mossling: { name: 'Mossling', element: 'leaf', color: '#5bbf6a', hp: 44, mp: 14, atk: 10, def: 12,
    skills: ['bump', 'vineSnap'], blurb: 'Calm and sturdy. Sprouts a new leaf when it is happy.' },
  emberpup: { name: 'Emberpup', element: 'ember', color: '#f08a3c', hp: 38, mp: 12, atk: 13, def: 9,
    skills: ['bump', 'cinderNip'], blurb: 'Hot-headed and quick. Its ears flicker like candles.' },
  driplet: { name: 'Driplet', element: 'tide', color: '#4aa3e8', hp: 41, mp: 16, atk: 11, def: 11,
    skills: ['bump', 'splashJab'], blurb: 'Bouncy and curious. Leaves little puddles everywhere.' },
} satisfies Record<string, Creature>;
export type CreatureId = keyof typeof CREATURES;
export const CREATURE_IDS = Object.keys(CREATURES) as CreatureId[];
