import { CREATURES, type CreatureId } from '../data/creatures';
import type { Progress } from './game';

export const SAVE_KEY = 'capsule-lab-rpg';
export const SAVE_VERSION = 1;

interface SaveV1 extends Progress { v: 1 }

const isCreature = (x: unknown): x is CreatureId => typeof x === 'string' && x in CREATURES;

export function serialize(p: Progress): string {
  const data: SaveV1 = { v: SAVE_VERSION, ...p };
  return JSON.stringify(data);
}

/** Parses a save string; returns null for missing, corrupt or unknown-version data. */
export function parse(raw: string | null): Progress | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw);
    if (d?.v !== 1) return null;
    return {
      starter: isCreature(d.starter) ? d.starter : null,
      rivalStarter: isCreature(d.rivalStarter) ? d.rivalStarter : null,
      wins: Number.isFinite(d.wins) ? d.wins : 0,
      losses: Number.isFinite(d.losses) ? d.losses : 0,
    };
  } catch {
    return null;
  }
}

export function load(): Progress | null {
  try { return parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
export function store(p: Progress): void {
  try { localStorage.setItem(SAVE_KEY, serialize(p)); } catch { /* private mode */ }
}
