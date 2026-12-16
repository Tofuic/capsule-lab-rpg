export interface Item {
  name: string;
  /** heal/mp: used from the bag in battle. gear: passive, applied as soon as you buy it. */
  kind: 'heal' | 'mp' | 'gear';
  amount: number;
  /** Which stat a gear item raises. */
  stat?: 'atk' | 'def';
  price: number;
  color: string;
  desc: string;
}

export const ITEMS = {
  berryTonic: { name: 'Berry Tonic', kind: 'heal', amount: 20, price: 15, color: '#e0566a', desc: 'Restores 20 HP in battle.' },
  fizzDrop: { name: 'Fizz Drop', kind: 'mp', amount: 8, price: 15, color: '#6a7cf0', desc: 'Restores 8 MP in battle.' },
  powerBand: { name: 'Power Band', kind: 'gear', stat: 'atk', amount: 3, price: 30, color: '#f0b43c', desc: '+3 ATK for the rest of the climb.' },
  shellPin: { name: 'Shell Pin', kind: 'gear', stat: 'def', amount: 3, price: 25, color: '#8fa3b8', desc: '+3 DEF for the rest of the climb.' },
} satisfies Record<string, Item>;
export type ItemId = keyof typeof ITEMS;
