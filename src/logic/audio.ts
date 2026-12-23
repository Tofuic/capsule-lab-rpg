import { SLOTS, type WeaponClass } from '../data/hero';
import { ENRAGE_RATE, type InstrumentId, type SfxId, type Track, type TrackId } from '../data/audio';
import type { TurnEvent } from './battle';
import { currentRoom, type RunState } from './run';

// Pure audio logic: note parsing, track compilation, and which sound belongs to which game event.
// No Web Audio here; playback is in src/ui/audio.ts.

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" -> 69, "C#4" -> 61, "Bb2" -> 46. Throws on bad input so a typo in the data fails the tests. */
export function midi(note: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(note);
  if (!m) throw new Error(`bad note "${note}"`);
  return SEMITONE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1);
}
export const midiHz = (n: number): number => 440 * 2 ** ((n - 69) / 12);

export type DrumId = 'k' | 's' | 'h' | 'c';
/** Times are in steps from the start of the track, so tempo can change while playing. */
export type NoteEvent =
  | { step: number; len: number; kind: 'note'; inst: InstrumentId; hz: number }
  | { step: number; len: 0; kind: 'drum'; drum: DrumId };

export interface Score { steps: number; events: NoteEvent[] }

export const stepSeconds = (t: Track, rate = 1): number => 60 / (t.bpm * rate) / 4;

/** Expands a track's bar patterns into one flat event list sorted by time. */
export function compile(t: Track): Score {
  const n = t.stepsPerBar, events: NoteEvent[] = [];
  if (t.lead.length !== t.chords.length) throw new Error(`lead has ${t.lead.length} bars, chords ${t.chords.length}`);
  for (const p of [t.bass, t.arp, ...Object.values(t.drums ?? {})]) if (p !== undefined && p.length !== n) throw new Error(`pattern "${p}" is not ${n} steps`);
  const at = (step: number) => step + (step % 2 ? t.swing ?? 0 : 0);
  const note = (step: number, len: number, inst: InstrumentId, m: number) => events.push({ step: at(step), len, kind: 'note', inst, hz: midiHz(m) });

  t.chords.forEach((chord, bar) => {
    const base = bar * n;
    const [root, ...voicing] = chord.split(' ').map(midi);
    if (t.pad) for (const v of voicing) note(base, n, 'pad', v);
    if (t.bass) {
      for (let i = 0; i < n; i++) {
        const add = { r: 0, f: 7, o: 12 }[t.bass[i]];
        if (add === undefined) continue;
        let len = 1;
        while (t.bass[i + len] === '-') len++;
        note(base + i, len, t.bassInst ?? 'bass', root + add);
      }
    }
    if (t.arp) {
      for (let i = 0; i < n; i++) {
        if (t.arp[i] === '.') continue;
        const k = Number(t.arp[i]);
        note(base + i, 1, t.arpInst ?? 'pluck', voicing[k % voicing.length] + 12 * Math.floor(k / voicing.length));
      }
    }
    let pos = 0;
    for (const tok of t.lead[bar].split(' ')) {
      const [name, l] = tok.split(':'), len = Number(l);
      if (!(len > 0)) throw new Error(`bad length in "${tok}"`);
      if (name !== '.') note(base + pos, len, t.leadInst, midi(name));
      pos += len;
    }
    if (pos !== n) throw new Error(`lead bar ${bar + 1} is ${pos} steps, expected ${n}`);
    for (const [drum, p] of Object.entries(t.drums ?? {})) {
      for (let i = 0; i < n; i++) if (p[i] === 'x') events.push({ step: at(base + i), len: 0, kind: 'drum', drum: drum as DrumId });
    }
  });
  events.sort((a, b) => a.step - b.step);
  return { steps: t.chords.length * n, events };
}

/** Which track fits the current screen. null = no music. */
export function musicFor(s: RunState): { track: TrackId | null; rate: number } {
  const on = (track: TrackId | null, rate = 1) => ({ track, rate });
  switch (s.phase) {
    case 'pick': return on('wake');
    case 'battle':
      if (!s.battle || s.battle.over) return on(null);
      return currentRoom(s).kind === 'boss' ? on('boss', s.battle.enraged ? ENRAGE_RATE : 1) : on('battle');
    case 'shop': return on('shop');
    case 'rest': return on('rest');
    case 'victory': return on('victory');
    case 'defeat': return on('defeat');
    default: return on('road');
  }
}

/** A sound effect to start `at` seconds from now. */
export interface Cue { id: SfxId; at: number }

const HIT: Record<WeaponClass, SfxId> = { hammer: 'hitHammer', spinner: 'hitSpinner', flipper: 'hitFlipper' };
/** Moves at or above this power get the extra low boom. */
export const HEAVY_POWER = 14;
/** Gap between the player's action and the foe's reply. */
export const REPLY_GAP = 0.45;

/** Sounds for one battle turn: the player's action first, then the foe's reply. */
export function turnCues(events: TurnEvent[]): Cue[] {
  const out: Cue[] = [];
  let t = 0, side: TurnEvent['who'] = 'me';
  for (const e of events) {
    if (e.who !== side) { side = e.who; t = Math.max(t, REPLY_GAP); }
    const add = (id: SfxId, delay = 0) => out.push({ id, at: t + delay });
    switch (e.kind) {
      case 'hit':
        add(e.weapon ? HIT[e.weapon] : 'hit');
        if (e.power >= HEAVY_POWER) add('boom');
        if (e.guarded) add('blocked', 0.02);
        if (e.crit) add('crit', 0.08);
        if (e.eff > 1) add('strong', 0.14);
        else if (e.eff < 1) add('weak', 0.14);
        t += 0.25;
        break;
      case 'buff': add(e.who === 'me' ? 'buffUp' : 'foeBuff'); t += 0.25; break;
      case 'rage': add('rage'); t += 0.4; break;
      case 'down': if (e.who === 'foe') { add('foeDown'); add('won', 0.5); } else add('faint'); break;
      default: add(e.kind); t += 0.2;
    }
  }
  return out;
}

/** The parts of the run that can trigger a sound when they change outside a battle turn. */
export interface Snap { phase: RunState['phase']; boss: boolean; scrap: number; /** Fitted parts, one per slot; a swap changes it too. */ parts: string; gear: number; rested: boolean }
export const snap = (s: RunState): Snap => ({
  phase: s.phase, boss: currentRoom(s).kind === 'boss', scrap: s.scrap, parts: SLOTS.map((k) => s.hero.slots[k] ?? '-').join(), gear: s.gear.length, rested: s.rested,
});

/** Sounds for everything that is not a battle turn, from the state before and after one tap. */
export function changeCues(a: Snap, b: Snap): Cue[] {
  if (b.phase === 'pick') return []; // new run
  if (a.phase === 'pick') return b.phase === 'map' ? [{ id: 'fit', at: 0 }, { id: 'boot', at: 0.4 }] : [];
  if (a.phase === 'map' && b.phase !== 'map') {
    if (b.phase === 'battle') return [{ id: b.boss ? 'bossIntro' : 'encounter', at: 0 }];
    return [{ id: 'step', at: 0 }, ...(b.phase === 'treasure' ? [{ id: 'salvage', at: 0.3 } as Cue] : [])];
  }
  if (a.phase === 'battle' && b.phase === 'reward') return [{ id: 'scrap', at: 0 }, { id: 'levelUp', at: 0.25 }];
  if (!a.rested && b.rested) return [{ id: 'repair', at: 0 }];
  const out: Cue[] = [];
  let t = 0;
  if (a.phase === 'shop' && b.scrap < a.scrap) { out.push({ id: 'vend', at: 0 }); t = 0.35; }
  if (b.scrap > a.scrap) out.push({ id: 'scrap', at: t });
  if (b.parts !== a.parts) out.push({ id: 'fit', at: t });
  if (b.gear > a.gear) out.push({ id: 'gear', at: t });
  return out;
}

// ---------- settings ----------
export const AUDIO_KEY = 'capsule-lab-rpg-audio';
export const AUDIO_VERSION = 1;
/** Volume steps: 0 off, 1 low, 2 medium, 3 high. */
export type Level = 0 | 1 | 2 | 3;
export const LEVELS: { label: string; gain: number }[] = [{ label: 'Off', gain: 0 }, { label: 'Low', gain: 0.35 }, { label: 'Mid', gain: 0.65 }, { label: 'High', gain: 1 }];
export interface AudioPrefs { music: Level; sfx: Level }
export const DEFAULT_PREFS: AudioPrefs = { music: 2, sfx: 3 };

export const serializePrefs = (p: AudioPrefs): string => JSON.stringify({ v: AUDIO_VERSION, music: p.music, sfx: p.sfx });
/** Missing, corrupt or old-version data falls back to the defaults. */
export function parsePrefs(raw: string | null): AudioPrefs {
  const ok = (x: unknown): x is Level => Number.isInteger(x) && (x as number) >= 0 && (x as number) < LEVELS.length;
  try {
    const d = JSON.parse(raw ?? 'null');
    if (d?.v === AUDIO_VERSION && ok(d.music) && ok(d.sfx)) return { music: d.music, sfx: d.sfx };
  } catch { /* fall through */ }
  return { ...DEFAULT_PREFS };
}
