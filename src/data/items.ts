export interface Item {
  name: string;
  /** heal: repairs HP; energy: recharges the battery (both used from the toolbox in battle). gear: upgrade, passive, applied as soon as you buy it. */
  kind: 'heal' | 'energy' | 'gear';
  amount: number;
  /** Which stat a gear item raises. */
  stat?: 'atk' | 'def';
  price: number;
  color: string;
  desc: string;
}

export const ITEMS = {
  repairKit: { name: 'Repair Kit', kind: 'heal', amount: 20, price: 15, color: '#e0566a', desc: 'Repairs 20 HP in battle.' },
  batteryPack: { name: 'Battery Pack', kind: 'energy', amount: 8, price: 15, color: '#6a7cf0', desc: 'Recharges 8 battery in battle.' },
  torqueMotor: { name: 'Torque Motor', kind: 'gear', stat: 'atk', amount: 3, price: 30, color: '#f0b43c', desc: '+3 ATK for the rest of the run.' },
  titaniumPlate: { name: 'Titanium Plate', kind: 'gear', stat: 'def', amount: 3, price: 25, color: '#8fa3b8', desc: '+3 DEF for the rest of the run.' },
} satisfies Record<string, Item>;
export type ItemId = keyof typeof ITEMS;
