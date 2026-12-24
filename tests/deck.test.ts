import { describe, expect, it } from 'vitest';
import { PARTS, type PartId } from '../src/data/parts';
import { BAR_H, BATTLE_H, SHOP_SLOTS, VIEW_W, deckTiles, deckRects, hitNearest, hitRect, partInfo, pickRects, tileInfo, type Rect } from '../src/logic/deck';
import { enterRoom, newRun, takeStarter, toggleBag, type RunState } from '../src/logic/run';

/** A run in its first battle with every body slot filled. */
function fullBattle(): RunState {
  const s = newRun(1);
  takeStarter(s, 'malletArm');
  s.hero.slots = { right: 'nibblerDisc', left: 'drumSpinner', back: 'overclockChip', frame: 'bulwarkWedge' };
  s.room = s.map.find((r) => r.kind === 'battle')!.id;
  s.floor = s.map[s.room].floor;
  enterRoom(s);
  return s;
}
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('tap targets', () => {
  it('never overlap or leave the view, for any number of tiles', () => {
    const sets = [...[1, 2, 3, 4, 5, 6, 7].map((n) => deckRects(n, 'battle')), ...[1, 2, 3].map((n) => pickRects(n)), SHOP_SLOTS];
    for (const rects of sets) rects.forEach((r, i) => {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(VIEW_W);
      expect(r.y + r.h).toBeLessThanOrEqual(BATTLE_H);
      for (const o of rects.slice(i + 1)) expect(overlap(r, o)).toBe(false);
      expect(hitRect(rects, r.x + r.w / 2, r.y + r.h / 2)).toBe(i);
    });
  });
  it('picks the nearest map stop within reach', () => {
    const spots = [{ x: 100, y: 100 }, { x: 184, y: 100 }];
    expect(hitNearest(spots, 135, 100, 42)).toBe(0);
    expect(hitNearest(spots, 150, 100, 42)).toBe(1);
    expect(hitNearest(spots, 100, 200, 42)).toBe(-1);
  });
});

describe('battle tiles', () => {
  it('lists five parts, Guard and Toolbox when every slot is full', () => {
    const tiles = deckTiles(fullBattle());
    expect(tiles.map((t) => t.label)).toEqual(['Tin Fist', 'Nibbler Disc', 'Drum Spinner', 'Overclock Chip', 'Bulwark Wedge', 'Guard', 'Toolbox']);
    expect(deckRects(tiles.length, 'battle')).toHaveLength(7);
  });
  it('turns off parts the battery cannot pay for, but still explains them', () => {
    const s = fullBattle();
    s.hero.energy = 3;
    const t = deckTiles(s).find((x) => x.label === 'Drum Spinner')!;
    expect(t.off).toBe(true);
    expect(tileInfo(s, t)!.lines.join(' ')).toContain('Uses 7⚡');
  });
  it('swaps to the toolbox, and to Continue once the fight is over', () => {
    const s = fullBattle();
    s.bag = { repairKit: 2 };
    toggleBag(s);
    expect(deckTiles(s).map((t) => [t.label, t.sub])).toEqual([['Repair Kit', '×2'], ['Back', '']]);
    s.battle!.over = 'win';
    expect(deckTiles(s).map((t) => t.label)).toEqual(['Continue']);
  });
});

describe('other scenes', () => {
  it('keep their actions on the game screen, inside the view', () => {
    const s = fullBattle();
    s.battle = null;
    s.floor = 4; // an ordinary floor, not the full-repair stop before the boss
    for (const [phase, labels] of [['shop', ['Leave']], ['rest', ['Repair +50% HP', 'Skip']], ['defeat', ['Wake up again']], ['victory', ['Wake up again']]] as const) {
      s.phase = phase;
      expect(deckTiles(s).map((t) => t.label)).toEqual(labels);
      for (const r of deckRects(labels.length, phase)) expect(r.y + r.h).toBeLessThanOrEqual(BAR_H);
    }
  });
});

describe('hold info', () => {
  it('describes every part and names the one it would replace', () => {
    const s = fullBattle();
    for (const id of Object.keys(PARTS) as PartId[]) expect(partInfo(s, id).lines).toContain(PARTS[id].desc);
    expect(partInfo(s, 'sledgeArm').lines).toContain('Replaces your Drum Spinner.');
    expect(partInfo(s, 'drumSpinner').lines.join(' ')).not.toContain('Replaces');
  });
});
