import { BEATS, CREATURES, type CreatureId, type Element } from '../data/creatures';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { SKILLS, type SkillId } from '../data/skills';

export interface BattleState {
  enemy: EnemyId;
  foeHp: number;
  foeMaxHp: number;
  log: string[];
  over: 'win' | 'lose' | null;
  turn: number;
  /** Item menu open in the panel. UI-only, but harmless to save. */
  bagOpen: boolean;
}

export function startBattle(enemy: EnemyId): BattleState {
  const e = ENEMIES[enemy];
  return { enemy, foeHp: e.hp, foeMaxHp: e.hp, log: [], over: null, turn: 0, bagOpen: false };
}

/** Bonus for hitting a creature's weak element; enemies with no element take 1x. */
export function effectiveness(skillEl: Element | null, defender: CreatureId | null): number {
  if (!skillEl || !defender) return 1;
  const d = CREATURES[defender].element;
  if (BEATS[skillEl] === d) return 1.5;
  if (BEATS[d] === skillEl) return 0.67;
  return 1;
}

/** roll in [0,1) maps to an 85%..100% damage spread. Always at least 1. */
export function calcDamage(power: number, atk: number, def: number, roll: number, mult = 1): number {
  return Math.max(1, Math.floor(((power * atk) / Math.max(1, def)) * mult * (0.85 + roll * 0.15) / 1.2));
}

export const skillLabel = (id: SkillId) => {
  const s = SKILLS[id];
  return s.mp ? `${s.name} · ${s.mp} MP` : s.name;
};
