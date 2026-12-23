export type WeaponClass = 'hammer' | 'spinner' | 'flipper';

/**
 * Weapon class triangle; each class beats the one it maps to.
 * Hammers land on a flipper's thin top armor, flippers slide under spinners, spinners out-reach and shred hammer arms.
 */
export const BEATS: Record<WeaponClass, WeaponClass> = { hammer: 'flipper', flipper: 'spinner', spinner: 'hammer' };
export const WEAPON_LABEL: Record<WeaponClass, string> = { hammer: 'Hammer', spinner: 'Spinner', flipper: 'Flipper' };

/**
 * Body slots. Each holds one part, and every part fits exactly one slot (see parts.ts).
 *
 *        back (support module)
 *   right arm ── [ tin body ] ── left arm
 *   light weapon     │           heavy weapon
 *                  frame (armor)
 *
 * The right-arm weapon also sets the hero's weapon class, used when a foe hits.
 */
export const SLOTS = ['right', 'left', 'back', 'frame'] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_LABEL: Record<Slot, string> = { right: 'Right arm', left: 'Left arm', back: 'Back', frame: 'Frame' };

/** The plain tin body the player wakes up in, before any part is fitted. */
export const HERO_BASE = { hp: 41, energy: 14, atk: 11, def: 11 };
