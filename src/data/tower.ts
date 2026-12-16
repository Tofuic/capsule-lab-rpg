import type { EnemyId } from './enemies';
import type { ItemId } from './items';
import type { SkillId } from './skills';

export type ShopSlotDef = { kind: 'item'; id: ItemId } | { kind: 'skill'; id: SkillId; price: number };

export type Floor =
  | { kind: 'pick'; name: string }
  | { kind: 'battle'; name: string; enemy: EnemyId; skillOffers: number; skipChips: number }
  | { kind: 'shop'; name: string; slots: ShopSlotDef[] }
  | { kind: 'rest'; name: string; hpPct: number; mpPct: number }
  | { kind: 'boss'; name: string; enemy: EnemyId };

export type FloorKind = Floor['kind'];

/** Test tower: 5 floors, climbed bottom to top. */
export const FLOORS: Floor[] = [
  { kind: 'pick', name: 'Capsule Lab' },
  { kind: 'battle', name: 'Training Hall', enemy: 'dummy', skillOffers: 2, skipChips: 20 },
  { kind: 'shop', name: 'Vending Nook', slots: [
    { kind: 'item', id: 'berryTonic' },
    { kind: 'item', id: 'fizzDrop' },
    { kind: 'item', id: 'powerBand' },
    { kind: 'skill', id: 'focusJab', price: 35 },
  ] },
  { kind: 'rest', name: 'Sleep Nook', hpPct: 1, mpPct: 1 },
  { kind: 'boss', name: 'Rooftop', enemy: 'bigDummy' },
];

export const FLOOR_LABEL: Record<FloorKind, string> = {
  pick: 'Pick partner', battle: 'Battle', shop: 'Vending machine', rest: 'Rest pod', boss: 'Final battle',
};
export const FLOOR_ICON: Record<FloorKind, string> = { pick: '◎', battle: '⚔', shop: '¤', rest: '♥', boss: '★' };
