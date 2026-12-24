import { describe, expect, it } from 'vitest';
import { ENRAGE_RATE, SFX, TRACKS, type Layer, type Track, type TrackId } from '../src/data/audio';
import { DEFAULT_PREFS, REPLY_GAP, changeCues, compile, midi, midiHz, musicFor, parsePrefs, serializePrefs, snap, stepSeconds, turnCues } from '../src/logic/audio';
import { PHASES, act, buy, endBattle, enterRoom, goTo, newRun, nextRooms, rest, takePart, takeStarter, type RunState } from '../src/logic/run';
import type { RoomKind } from '../src/data/tower';

const ids = (c: { id: string }[]) => c.map((x) => x.id);
/** A run with a first weapon, standing in a room of this kind (tries seeds until the map has one). */
function inRoom(kind: RoomKind): RunState {
  for (let seed = 1; ; seed++) {
    const s = newRun(seed);
    takeStarter(s, 'malletArm');
    const rm = s.map.find((r) => r.kind === kind);
    if (!rm) continue;
    s.room = rm.id; s.floor = rm.floor;
    enterRoom(s);
    return s;
  }
}

describe('music data', () => {
  it('parses notes', () => {
    expect([midi('A4'), midi('C4'), midi('C#4'), midi('Bb2')]).toEqual([69, 60, 61, 46]);
    expect(midiHz(69)).toBe(440);
    expect(() => midi('H4')).toThrow();
  });

  it.each(Object.keys(TRACKS) as TrackId[])('%s compiles: full bars, sorted, in range', (id) => {
    const t: Track = TRACKS[id], sc = compile(t);
    expect(sc.steps).toBe(t.chords.length * t.stepsPerBar);
    sc.events.forEach((e, i) => {
      expect(e.step).toBeGreaterThanOrEqual(i ? sc.events[i - 1].step : 0);
      expect(e.step).toBeLessThan(sc.steps);
      if (e.kind === 'note') { expect(e.hz).toBeGreaterThan(60); expect(e.hz).toBeLessThan(2500); }
    });
  });

  it('rejects a bar that does not add up', () => {
    expect(() => compile({ ...TRACKS.rest, lead: ['D5:4', ...TRACKS.rest.lead.slice(1)] })).toThrow(/bar 1 is 4 steps/);
  });

  it('converts tempo to step length', () => {
    expect(stepSeconds({ ...TRACKS.wake, bpm: 120 })).toBeCloseTo(0.125);
    expect(stepSeconds({ ...TRACKS.wake, bpm: 120 }, 2)).toBeCloseTo(0.0625);
  });

  it('sound effects are short and safe to glide (exponential ramps need f > 0)', () => {
    for (const [id, layers] of Object.entries(SFX) as [string, Layer[]][]) for (const l of layers) {
      expect(l.f0, id).toBeGreaterThan(0);
      if (l.f1 !== undefined) expect(l.f1, id).toBeGreaterThan(0);
      expect(l.gain, id).toBeLessThanOrEqual(0.6);
      expect((l.at ?? 0) + l.dur, id).toBeLessThan(1.5);
      expect(l.attack ?? 0.003, id).toBeLessThan(l.dur);
    }
  });
});

describe('which music plays', () => {
  it('has an answer for every phase', () => {
    const s = inRoom('shop');
    const map = Object.fromEntries(PHASES.map((phase) => [phase, musicFor({ ...s, phase, battle: null }).track]));
    expect(map).toEqual({ pick: 'wake', map: 'road', battle: null, reward: 'road', treasure: 'road', shop: 'shop', rest: 'rest', victory: 'victory', defeat: 'defeat' });
  });
  it('separates normal fights from the boss, and speeds up on rage', () => {
    expect(musicFor(inRoom('battle'))).toEqual({ track: 'battle', rate: 1 });
    const s = inRoom('boss');
    expect(musicFor(s)).toEqual({ track: 'boss', rate: 1 });
    s.battle!.enraged = true;
    expect(musicFor(s).rate).toBe(ENRAGE_RATE);
    s.battle!.over = 'win';
    expect(musicFor(s).track).toBeNull();
  });
});

describe('battle sounds', () => {
  it('plays the player action, then the foe reply after a gap', () => {
    const s = inRoom('boss');
    const ev = act(s, { kind: 'part', id: 'malletArm' });
    expect(ev.map((e) => [e.who, e.kind])).toEqual([['me', 'hit'], ['foe', 'hit']]);
    const cues = turnCues(ev);
    expect(cues[0]).toEqual({ id: 'hitHammer', at: 0 });
    expect(cues.find((c) => c.id === 'hit')!.at).toBe(REPLY_GAP);
  });
  it('guarding a heavy hit booms and clangs', () => {
    const s = inRoom('boss');
    s.battle!.intent = 'fullCrush';
    expect(ids(turnCues(act(s, { kind: 'guard' })))).toEqual(expect.arrayContaining(['guard', 'hit', 'boom', 'blocked']));
  });
  it('reports rage, wind-up, foe down and shutdown', () => {
    const s = inRoom('boss'), b = s.battle!;
    b.foeHp = Math.floor(b.foeMaxHp / 2); b.intent = 'chargeUp';
    expect(act(s, { kind: 'part', id: 'tinFist' }).map((e) => e.kind)).toEqual(['hit', 'rage', 'windUp']);
    s.hero.hp = 1; b.intent = 'stomp';
    expect(ids(turnCues(act(s, { kind: 'part', id: 'tinFist' })))).toContain('faint');
    const w = inRoom('battle');
    w.battle!.foeHp = 1;
    expect(ids(turnCues(act(w, { kind: 'part', id: 'tinFist' })))).toEqual(expect.arrayContaining(['foeDown', 'won']));
  });
  it('is silent for an action that is not allowed', () => {
    const s = inRoom('battle');
    s.hero.energy = 0;
    expect(act(s, { kind: 'part', id: 'malletArm' })).toEqual([]);
  });
});

describe('sounds outside battle', () => {
  /** Cues for one action. */
  const after = (s: RunState, fn: () => void) => { const a = snap(s); fn(); return ids(changeCues(a, snap(s))); };
  it('boots up with the first arm, then announces the first fight', () => {
    const s = newRun(5);
    expect(after(s, () => takeStarter(s, 'flipPaddle'))).toEqual(['fit', 'boot']);
    expect(after(s, () => goTo(s, nextRooms(s)[0].id))).toEqual(['encounter']);
    s.battle!.foeHp = 1;
    act(s, { kind: 'part', id: 'tinFist' });
    expect(after(s, () => endBattle(s))).toEqual(['scrap', 'levelUp']);
    s.reward!.offers = ['scrapMagnet']; // right arm is full, so this is a swap
    expect(after(s, () => takePart(s, 'scrapMagnet'))).toEqual(['fit']);
  });
  it('shop clunks, repair bay welds, plain taps change nothing', () => {
    const s = inRoom('shop');
    expect(after(s, () => {})).toEqual([]);
    s.scrap = 200;
    expect(after(s, () => buy(s, 0))).toEqual(['vend']);
    expect(after(s, () => buy(s, 2))).toEqual(['vend', 'gear']);
    const r = inRoom('rest');
    expect(after(r, () => rest(r))).toEqual(['repair']);
  });
});

describe('volume settings', () => {
  it('round-trips and falls back to defaults on bad data', () => {
    expect(parsePrefs(serializePrefs({ music: 0, sfx: 1 }))).toEqual({ music: 0, sfx: 1 });
    for (const bad of [null, '', '{', '{"v":0,"music":1,"sfx":1}', '{"v":1,"music":9,"sfx":1}']) expect(parsePrefs(bad)).toEqual(DEFAULT_PREFS);
  });
});
