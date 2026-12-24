import type { EnemyId } from './enemies';
import type { ItemId } from './items';

/** Room kinds on the lab map. */
export type RoomKind = 'pick' | 'battle' | 'treasure' | 'shop' | 'rest' | 'boss';
/** Kinds the generator may place on branching floors. */
export type MapKind = 'battle' | 'treasure' | 'shop' | 'rest';

/**
 * The underground lab. The run starts on the deepest floor and climbs to the exit at ground level.
 * Floors are 0-based from the bottom here; players see basement numbers (see floorLabel).
 *
 *   G        boss        (fixed, 1 room; the exit)
 *   B1       rest, full  (fixed, 1 room; every route merges here)
 *   B9..B2   branching, LANES columns, generated from the run seed
 *   B10      battle      (fixed, 1 room)
 *   B11      pick        (fixed, 1 room; where you wake up)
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
  /** Every route from B10 to B1 must pass at least this many battles (B10 counts) and shops. */
  minBattlesPerRoute: 4,
  minShopsPerRoute: 1,
  /** Generator retries before falling back to a safe layout. */
  maxTries: 500,
};

/** What the player calls a floor: B11 at the bottom, counting down to B1, then G for ground level. */
export const floorLabel = (floor: number): string => (floor >= TOWER.floors - 1 ? 'G' : `B${TOWER.floors - 1 - floor}`);

export const ROOM_NAME: Record<RoomKind, string> = {
  pick: 'Assembly Lab', battle: 'Test Chamber', treasure: 'Storage', shop: 'Parts Shop', rest: 'Repair Bay', boss: 'Exit Gate',
};
export const ROOM_LABEL: Record<RoomKind, string> = {
  pick: 'Wake up', battle: 'Battle', treasure: 'Storage', shop: 'Parts shop', rest: 'Repair bay', boss: 'Exit gate',
};
export const ROOM_ICON: Record<RoomKind, string> = { pick: '◎', battle: '⚔', treasure: '▣', shop: '¤', rest: '✚', boss: '★' };

/** Foe pools by floor: the first tier whose upTo >= floor is used. */
export const ENEMY_TIERS: { upTo: number; enemies: EnemyId[] }[] = [
  { upTo: 5, enemies: ['rivetMite', 'sawDrone', 'rampRat'] },
  { upTo: 9, enemies: ['pistonOx', 'discHornet', 'loaderCrab'] },
];
export const BOSS: EnemyId[] = ['grandCompactor'];

/** After a normal battle: choose one of N parts or take skipScrap. */
export const BATTLE_REWARD = { partOffers: 2, skipScrap: 20 };

/** Repair bays: those on branching floors repair part of HP; the last one (B1) repairs fully. Both recharge the battery. */
export const REST = { map: { hpPct: 0.5, energyPct: 1 }, final: { hpPct: 1, energyPct: 1 } };

/** Storage room: pick one of a part, an upgrade, or scrap. */
export const TREASURE = { gear: ['torqueMotor', 'titaniumPlate'] as ItemId[], scrap: 40 };

/** Parts shop stock, rolled per shop. supplies = battle supplies. */
export const SHOP = {
  supplies: ['repairKit', 'batteryPack'] as ItemId[],
  gear: ['torqueMotor', 'titaniumPlate'] as ItemId[],
  partPrice: 35,
};

/** You gain this after every battle win (HP/battery gains also repair/recharge by the same amount). */
export const LEVEL_UP = { hp: 4, energy: 1, atk: 1, def: 1 };
