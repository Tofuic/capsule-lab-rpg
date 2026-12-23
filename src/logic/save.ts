import { SLOTS } from '../data/hero';
import { ENEMIES, ENEMY_MOVES } from '../data/enemies';
import { ITEMS } from '../data/items';
import { PARTS } from '../data/parts';
import { ROOM_ICON, TOWER } from '../data/tower';
import { PHASES, type RunState } from './run';

export const SAVE_KEY = 'capsule-lab-rpg';
/**
 * v1 = single lab room (dropped). v2 = tower run, 1-HP dummies. v3 = real battles (intents, guard, buffs).
 * v4 = generated branching map (map, room, level, loot, 'treasure' phase).
 * v5 = robot story: you are the robot. partner -> hero (parts sit in body slots), all part/foe/item ids renamed, chips -> scrap.
 */
export const SAVE_VERSION = 5;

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
    if (!PHASES.includes(r.phase) || !Array.isArray(r.map) || !isInt(r.room) || !isInt(r.level)) return null;
    if (!r.map.every((m, i) => m?.id === i && m.kind in ROOM_ICON && isInt(m.floor) && m.floor >= 0 && m.floor < TOWER.floors
      && Array.isArray(m.next) && m.next.every((n) => isInt(n) && r.map[n]?.floor === m.floor + 1))) return null;
    if (!r.map[r.room] || r.map[r.room].floor !== r.floor) return null;
    if (!isInt(r.scrap) || !isInt(r.rng) || !isInt(r.tick)) return null;
    const p = r.hero;
    if (![p.hp, p.maxHp, p.energy, p.maxEnergy, p.atk, p.def].every(isInt)) return null;
    // every slot holds nothing or a part made for that slot; only the wake-up scene may have an empty right arm
    if (!SLOTS.every((k) => p.slots[k] === null || (p.slots[k]! in PARTS && PARTS[p.slots[k]!].slot === k))) return null;
    if (!p.slots.right && r.phase !== 'pick') return null;
    if (!Object.keys(r.bag ?? {}).every((k) => k in ITEMS) || !(r.gear ?? []).every((k) => k in ITEMS)) return null;
    if (r.phase === 'battle') {
      const b = r.battle;
      if (!b || !(b.enemy in ENEMIES) || !(b.intent in ENEMY_MOVES) || !isInt(b.foeHp) || !isInt(b.aiStep)) return null;
      for (const bf of [b.foeBuffs, b.myBuffs]) if (!bf || ![bf.atk?.stage, bf.atk?.turns, bf.def?.stage, bf.def?.turns].every(isInt)) return null;
    }
    if (r.phase === 'reward' && !r.reward) return null;
    if (r.phase === 'shop' && !r.shop) return null;
    if (r.phase === 'treasure' && !(r.loot && r.loot.gear in ITEMS && (r.loot.part === null || r.loot.part in PARTS))) return null;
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
