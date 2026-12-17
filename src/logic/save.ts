import { CREATURES } from '../data/creatures';
import { ENEMIES, ENEMY_MOVES } from '../data/enemies';
import { ITEMS } from '../data/items';
import { SKILLS } from '../data/skills';
import { FLOORS } from '../data/tower';
import { PHASES, type RunState } from './run';

export const SAVE_KEY = 'capsule-lab-rpg';
/** v1 = single lab room (dropped). v2 = tower run, 1-HP dummies. v3 = real battles (intents, guard, buffs). */
export const SAVE_VERSION = 3;

export function serialize(s: RunState): string {
  return JSON.stringify({ v: SAVE_VERSION, run: s });
}

const isInt = (x: unknown): x is number => Number.isInteger(x);

/** Parses a save string; returns null for missing, corrupt, old-version or inconsistent data. */
export function parse(raw: string | null): RunState | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (d?.v !== SAVE_VERSION) return null;
    const r = d.run as RunState;
    if (!PHASES.includes(r.phase) || !isInt(r.floor) || r.floor < 0 || r.floor >= FLOORS.length) return null;
    if (!isInt(r.chips) || !isInt(r.rng) || !isInt(r.tick)) return null;
    if (r.partner) {
      const p = r.partner;
      if (!(p.id in CREATURES) || !p.skills.every((k) => k in SKILLS)) return null;
      if (![p.hp, p.maxHp, p.mp, p.maxMp, p.atk, p.def].every(isInt)) return null;
    } else if (r.phase !== 'pick') return null;
    if (!Object.keys(r.bag ?? {}).every((k) => k in ITEMS) || !(r.gear ?? []).every((k) => k in ITEMS)) return null;
    if (r.phase === 'battle') {
      const b = r.battle;
      if (!b || !(b.enemy in ENEMIES) || !(b.intent in ENEMY_MOVES) || !isInt(b.foeHp) || !isInt(b.aiStep)) return null;
      for (const bf of [b.foeBuffs, b.myBuffs]) if (!bf || ![bf.atk?.stage, bf.atk?.turns, bf.def?.stage, bf.def?.turns].every(isInt)) return null;
    }
    if (r.phase === 'reward' && !r.reward) return null;
    if (r.phase === 'shop' && !r.shop) return null;
    return r;
  } catch {
    return null;
  }
}

export function load(): RunState | null {
  try { return parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
export function store(s: RunState): void {
  try { localStorage.setItem(SAVE_KEY, serialize(s)); } catch { /* private mode */ }
}
