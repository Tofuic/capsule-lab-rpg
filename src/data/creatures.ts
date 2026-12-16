export type Element = 'leaf' | 'ember' | 'tide';

/** Each element beats the one it maps to. */
export const BEATS: Record<Element, Element> = { leaf: 'tide', tide: 'ember', ember: 'leaf' };

export interface Move { name: string; power: number; element: Element | null }

export const MOVES = {
  bump: { name: 'Bump', power: 8, element: null },
  vineSnap: { name: 'Vine Snap', power: 11, element: 'leaf' },
  cinderNip: { name: 'Cinder Nip', power: 11, element: 'ember' },
  splashJab: { name: 'Splash Jab', power: 11, element: 'tide' },
} satisfies Record<string, Move>;
export type MoveId = keyof typeof MOVES;

export interface Creature {
  name: string; element: Element; color: string;
  hp: number; atk: number; def: number; moves: MoveId[]; blurb: string;
}

export const CREATURES = {
  mossling: { name: 'Mossling', element: 'leaf', color: '#5bbf6a', hp: 44, atk: 10, def: 12,
    moves: ['bump', 'vineSnap'], blurb: 'Calm and sturdy. Sprouts a new leaf when it is happy.' },
  emberpup: { name: 'Emberpup', element: 'ember', color: '#f08a3c', hp: 38, atk: 13, def: 9,
    moves: ['bump', 'cinderNip'], blurb: 'Hot-headed and quick. Its ears flicker like candles.' },
  driplet: { name: 'Driplet', element: 'tide', color: '#4aa3e8', hp: 41, atk: 11, def: 11,
    moves: ['bump', 'splashJab'], blurb: 'Bouncy and curious. Leaves little puddles everywhere.' },
} satisfies Record<string, Creature>;
export type CreatureId = keyof typeof CREATURES;

export const ELEMENT_LABEL: Record<Element, string> = { leaf: 'Leaf', ember: 'Ember', tide: 'Tide' };

/** The creature whose element beats the given creature's element. */
export function counterOf(id: CreatureId): CreatureId {
  const target = CREATURES[id].element;
  return (Object.keys(CREATURES) as CreatureId[]).find((k) => BEATS[CREATURES[k].element] === target)!;
}
