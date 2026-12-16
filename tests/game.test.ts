import { describe, expect, it } from 'vitest';
import { counterOf, CREATURES } from '../src/data/creatures';
import { ROOM } from '../src/data/room';
import { advanceDialog, choose, createGame, endBattle, findPath, tapTile, update, awaitingChoice, type GameState } from '../src/logic/game';
import { damage, playerTurn, runAway, startBattle } from '../src/logic/battle';
import { parse, serialize } from '../src/logic/save';

function runUntilIdle(s: GameState, max = 2000) {
  for (let i = 0; i < max && (s.player.moving || s.player.path.length || s.target); i++) update(s);
}
function readToChoice(s: GameState) {
  while (s.dialog && !awaitingChoice(s.dialog)) advanceDialog(s);
}

describe('creatures', () => {
  it('rival always picks the counter element', () => {
    expect(counterOf('mossling')).toBe('emberpup');
    expect(counterOf('emberpup')).toBe('driplet');
    expect(counterOf('driplet')).toBe('mossling');
  });
});

describe('room movement', () => {
  it('finds a path around the table', () => {
    const path = findPath(ROOM.playerStart, [{ x: 4, y: 3 }]);
    expect(path).not.toBeNull();
    expect(path!.every((p) => !(p.y === 4 && p.x >= 3 && p.x <= 6))).toBe(true);
  });
  it('walks to a tapped floor tile', () => {
    const s = createGame();
    tapTile(s, 1, 9);
    runUntilIdle(s);
    expect([s.player.x, s.player.y]).toEqual([1, 9]);
  });
  it('ignores taps on walls', () => {
    const s = createGame();
    tapTile(s, 0, 0);
    expect(s.player.path).toEqual([]);
  });
});

describe('starter pick flow', () => {
  it('tapping a capsule walks over and offers it; yes picks it', () => {
    const s = createGame();
    tapTile(s, 5, 4);
    runUntilIdle(s);
    expect([s.player.x, s.player.y]).toEqual([5, 5]);
    expect(s.player.facing).toBe('up');
    readToChoice(s);
    expect(s.dialog?.choice).toEqual({ kind: 'pickStarter', id: 'driplet' });
    choose(s, true);
    expect(s.starter).toBe('driplet');
    expect(s.rivalStarter).toBe('mossling');
  });
  it('no keeps the capsule', () => {
    const s = createGame();
    tapTile(s, 3, 4);
    runUntilIdle(s);
    readToChoice(s);
    choose(s, false);
    expect(s.starter).toBeNull();
    expect(s.dialog).toBeNull();
  });
  it('rival refuses to battle before a pick, then starts a battle after', () => {
    const s = createGame();
    tapTile(s, 6, 4);
    runUntilIdle(s);
    expect(s.dialog?.choice).toBeUndefined();
    advanceDialog(s);
    const t = createGame({ starter: 'emberpup', rivalStarter: 'driplet' });
    tapTile(t, 6, 4);
    runUntilIdle(t);
    readToChoice(t);
    choose(t, true);
    expect(t.battle?.player.id).toBe('emberpup');
    expect(t.battle?.foe.id).toBe('driplet');
  });
});

describe('battle', () => {
  it('element advantage deals more damage', () => {
    expect(damage('mossling', 'driplet', 'vineSnap', 0.5)).toBeGreaterThan(damage('mossling', 'emberpup', 'vineSnap', 0.5));
  });
  it('is deterministic for the same seed and ends', () => {
    const play = () => {
      const b = startBattle('mossling', 'emberpup', 42);
      while (!b.over) playerTurn(b, 'vineSnap');
      return [b.over, b.player.hp, b.foe.hp, b.turn];
    };
    expect(play()).toEqual(play());
  });
  it('run ends battle and records nothing', () => {
    const s = createGame({ starter: 'mossling', rivalStarter: 'emberpup' });
    s.battle = startBattle('mossling', 'emberpup', 1);
    runAway(s.battle);
    endBattle(s);
    expect(s.battle).toBeNull();
    expect(s.wins + s.losses).toBe(0);
  });
});

describe('save', () => {
  it('round-trips and rejects bad data', () => {
    const p = { starter: 'mossling' as const, rivalStarter: 'emberpup' as const, wins: 2, losses: 1 };
    expect(parse(serialize(p))).toEqual(p);
    expect(parse('{"v":99}')).toBeNull();
    expect(parse('not json')).toBeNull();
    expect(parse('{"v":1,"starter":"nobody"}')?.starter).toBeNull();
  });
  it('all creatures have stats', () => {
    for (const c of Object.values(CREATURES)) expect(c.hp).toBeGreaterThan(0);
  });
});
