import type { EnemyId } from './enemies';
import type { ItemId } from './items';

/** Room kinds on the tower map. */
export type RoomKind = 'pick' | 'battle' | 'treasure' | 'shop' | 'rest' | 'boss';
/** Kinds the generator may place on branching floors. */
export type MapKind = 'battle' | 'treasure' | 'shop' | 'rest';

/**
 * Tower layout. Floors are 0-based here (floor 0 is shown as F1).
 *
 *   F12  boss        (fixed, 1 room)
 *   F11  rest, full  (fixed, 1 room; every route merges here)
 *   F3..F10          branching, LANES columns, generated from the run seed
 *   F2   battle      (fixed, 1 room)
 *   F1   pick        (fixed, 1 room)
 */
export const TOWER = {
  floors: 12,
  lanes: 3,
  /** Fixed single-room floors (centre lane). */
  fixed: { 0: 'pick', 1: 'battle', 10: 'rest', 11: 'boss' } as Record<number, RoomKind>,
  /** First and last branching floor (inclusive). */
  branchFrom: 2,
  branchTo: 9,
  /** Random walkers that carve routes; union of their steps = rooms + links. */
  walkers: 4,
  /** Every branching floor must offer at least this many rooms. */
  minRoomsPerFloor: 2,
  /** Weighted odds for branching rooms. */
  weights: { battle: 50, treasure: 20, shop: 15, rest: 15 } as Record<MapKind, number>,
  /** Kinds that may not appear on a given floor. */
  bans: { 2: ['shop', 'rest'], 9: ['rest'] } as Record<number, MapKind[]>,
  /** Every route from F2 to F11 must pass at least this many battles (F2 counts) and shops. */
  minBattlesPerRoute: 4,
  minShopsPerRoute: 1,
  /** Generator retries before falling back to a safe layout. */
  maxTries: 500,
};

export const ROOM_NAME: Record<RoomKind, string> = {
  pick: 'Capsule Lab', battle: 'Training Hall', treasure: 'Supply Closet', shop: 'Vending Nook', rest: 'Sleep Nook', boss: 'Rooftop',
};
export const ROOM_LABEL: Record<RoomKind, string> = {
  pick: 'Pick partner', battle: 'Battle', treasure: 'Treasure', shop: 'Vending machine', rest: 'Rest pod', boss: 'Final battle',
};
export const ROOM_ICON: Record<RoomKind, string> = { pick: '◎', battle: '⚔', treasure: '▣', shop: '¤', rest: '♥', boss: '★' };

/** Foe pools by floor: the first tier whose upTo >= floor is used. */
export const ENEMY_TIERS: { upTo: number; enemies: EnemyId[] }[] = [
  { upTo: 5, enemies: ['thistleMite', 'cinderMoth', 'puddleSlug'] },
  { upTo: 9, enemies: ['brambleBeetle', 'kilnWasp', 'reefCrab'] },
];
export const BOSS: EnemyId[] = ['capsuleGolem'];

/** After a normal battle: choose one of N skill discs or take skipChips. */
export const BATTLE_REWARD = { skillOffers: 2, skipChips: 20 };

/** Rest pods: branching-floor pods heal part of HP; the summit pod (F11) heals fully. */
export const REST = { map: { hpPct: 0.5, mpPct: 1 }, summit: { hpPct: 1, mpPct: 1 } };

/** Treasure crate: pick one of a skill disc, a gear piece, or chips. */
export const TREASURE = { gear: ['powerBand', 'shellPin'] as ItemId[], chips: 40 };

/** Vending machine stock, rolled per shop. */
export const SHOP = {
  drinks: ['berryTonic', 'fizzDrop'] as ItemId[],
  gear: ['powerBand', 'shellPin'] as ItemId[],
  skillPrice: 35,
};

/** Partner gains this after every battle win (HP/MP gains also heal by the same amount). */
export const LEVEL_UP = { hp: 4, mp: 1, atk: 1, def: 1 };
