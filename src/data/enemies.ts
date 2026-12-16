export interface Enemy {
  name: string;
  hp: number; atk: number; def: number;
  /** Damage it deals the moment the fight starts (it springs at you). */
  opener: number;
  /** Chips dropped when beaten. */
  chips: number;
  color: string;
  size: number;
}

export const ENEMIES = {
  dummy: { name: 'Practice Dummy', hp: 1, atk: 6, def: 5, opener: 6, chips: 40, color: '#c9a36b', size: 1 },
  bigDummy: { name: 'Heavy Dummy', hp: 1, atk: 9, def: 8, opener: 10, chips: 0, color: '#9c7a4b', size: 1.25 },
} satisfies Record<string, Enemy>;
export type EnemyId = keyof typeof ENEMIES;
