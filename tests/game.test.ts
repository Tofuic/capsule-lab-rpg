import { describe, expect, it } from 'vitest';
import { CREATURES, CREATURE_IDS } from '../src/data/creatures';
import { ENEMIES } from '../src/data/enemies';
import { ITEMS } from '../src/data/items';
import { MAX_SKILLS, SKILLS } from '../src/data/skills';
import { FLOORS } from '../src/data/tower';
import { calcDamage } from '../src/logic/battle';
import {
  buy, canBuy, canUseSkill, climb, endBattle, leaveRest, leaveShop, newRun, pickPartner, rest, takeChips, takeSkill,
  useItem, useSkill, type RunState,
} from '../src/logic/run';
import { parse, serialize } from '../src/logic/save';

/** Plays the test tower start to finish with a fixed set of choices. */
function playThrough(seed: number, pick: 'skill' | 'chips' = 'skill'): RunState {
  const s = newRun(seed);
  pickPartner(s, 'driplet');
  climb(s); // F2 battle
  useSkill(s, 'bump');
  endBattle(s);
  if (pick === 'skill') takeSkill(s, s.reward!.offers[0]); else takeChips(s);
  climb(s); // F3 shop
  buy(s, 0);
  leaveShop(s);
  climb(s); // F4 rest
  rest(s);
  leaveRest(s);
  climb(s); // F5 boss
  useSkill(s, 'splashJab');
  endBattle(s);
  return s;
}

describe('tower data', () => {
  it('test tower is pick, battle, shop, rest, final battle', () => {
    expect(FLOORS.map((f) => f.kind)).toEqual(['pick', 'battle', 'shop', 'rest', 'boss']);
  });
  it('every dummy has 1 HP so a single blow wins', () => {
    for (const e of Object.values(ENEMIES)) expect(e.hp).toBe(1);
  });
  it('every creature starts with free and MP skills it can afford', () => {
    for (const c of Object.values(CREATURES)) {
      expect(c.skills.some((k) => SKILLS[k].mp === 0)).toBe(true);
      expect(c.skills.every((k) => SKILLS[k].mp <= c.mp)).toBe(true);
    }
  });
});

describe('floor 1: pick partner', () => {
  it('creates a partner with full HP/MP and moves to the map', () => {
    for (const id of CREATURE_IDS) {
      const s = newRun(1);
      pickPartner(s, id);
      expect(s.partner).toMatchObject({ id, hp: CREATURES[id].hp, mp: CREATURES[id].mp });
      expect(s.phase).toBe('map');
    }
  });
  it('cannot climb before picking', () => {
    const s = newRun(1);
    climb(s);
    expect(s.floor).toBe(0);
  });
});

describe('floor 2: battle', () => {
  const atBattle = () => { const s = newRun(7); pickPartner(s, 'mossling'); climb(s); return s; };
  it('dummy opens with a thump but never knocks you out', () => {
    const s = atBattle();
    expect(s.phase).toBe('battle');
    expect(s.partner!.hp).toBe(CREATURES.mossling.hp - ENEMIES.dummy.opener);
  });
  it('one hit breaks the dummy', () => {
    const s = atBattle();
    useSkill(s, 'bump');
    expect(s.battle!.over).toBe('win');
    expect(s.battle!.turn).toBe(1);
  });
  it('skills cost MP and are blocked without enough', () => {
    const s = atBattle();
    s.partner!.mp = 2;
    expect(canUseSkill(s, 'vineSnap')).toBe(false);
    useSkill(s, 'vineSnap');
    expect(s.battle!.turn).toBe(0);
    s.partner!.mp = 5;
    useSkill(s, 'vineSnap');
    expect(s.partner!.mp).toBe(2);
  });
  it('using an item gives the dummy a turn to hit back', () => {
    const s = atBattle();
    s.bag.berryTonic = 1;
    const hp = s.partner!.hp;
    useItem(s, 'berryTonic');
    expect(s.bag.berryTonic).toBeUndefined();
    expect(s.battle!.log.length).toBe(2);
    expect(s.partner!.hp).toBeLessThanOrEqual(Math.min(CREATURES.mossling.hp, hp + ITEMS.berryTonic.amount));
  });
  it('win gives chips and a reward choice of skill or extra chips', () => {
    const s = atBattle();
    useSkill(s, 'bump');
    endBattle(s);
    expect(s.phase).toBe('reward');
    expect(s.chips).toBe(ENEMIES.dummy.chips);
    expect(s.reward!.offers).toHaveLength(2);
    expect(new Set(s.reward!.offers).size).toBe(2);
    takeChips(s);
    expect(s.chips).toBe(ENEMIES.dummy.chips + 20);
    expect(s.phase).toBe('map');
  });
  it('losing ends the run', () => {
    const s = atBattle();
    s.partner!.hp = 1;
    s.partner!.def = 1;
    s.bag.fizzDrop = 1;
    useItem(s, 'fizzDrop');
    endBattle(s);
    expect(s.phase).toBe('defeat');
  });
});

describe('floor 3: vending machine', () => {
  const atShop = () => { const s = newRun(3); pickPartner(s, 'emberpup'); climb(s); useSkill(s, 'bump'); endBattle(s); takeChips(s); climb(s); return s; };
  it('buying spends chips and stocks the bag', () => {
    const s = atShop();
    expect(s.phase).toBe('shop');
    const before = s.chips;
    buy(s, 0);
    expect(s.chips).toBe(before - ITEMS.berryTonic.price);
    expect(s.bag.berryTonic).toBe(1);
    expect(canBuy(s, 0)).toBe(false); // sold out
  });
  it('gear raises stats right away', () => {
    const s = atShop();
    const atk = s.partner!.atk;
    buy(s, 2);
    expect(s.partner!.atk).toBe(atk + ITEMS.powerBand.amount);
  });
  it('cannot buy without enough chips', () => {
    const s = atShop();
    s.chips = 5;
    buy(s, 0);
    expect(s.bag.berryTonic).toBeUndefined();
  });
  it('cannot learn a skill past the cap', () => {
    const s = atShop();
    s.chips = 999;
    s.partner!.skills = ['bump', 'cinderNip', 'riptide', 'patchUp'].slice(0, MAX_SKILLS) as never;
    expect(canBuy(s, 3)).toBe(false);
  });
});

describe('floor 4: rest pod', () => {
  it('restores HP and MP to full, once', () => {
    const s = newRun(5);
    pickPartner(s, 'driplet');
    s.floor = 2; s.phase = 'map';
    climb(s);
    expect(s.phase).toBe('rest');
    s.partner!.hp = 3; s.partner!.mp = 0;
    rest(s);
    expect(s.partner!.hp).toBe(s.partner!.maxHp);
    expect(s.partner!.mp).toBe(s.partner!.maxMp);
    expect(s.rested).toBe(true);
  });
});

describe('full climb', () => {
  it('reaches the top and wins', () => {
    const s = playThrough(42);
    expect(s.phase).toBe('victory');
    expect(s.floor).toBe(FLOORS.length - 1);
    expect(s.partner!.skills).toHaveLength(3);
  });
  it('is deterministic for the same seed', () => {
    expect(serialize(playThrough(9))).toBe(serialize(playThrough(9)));
  });
});

describe('battle math', () => {
  it('more power or attack means more damage, minimum 1', () => {
    expect(calcDamage(20, 10, 10, 0.5)).toBeGreaterThan(calcDamage(8, 10, 10, 0.5));
    expect(calcDamage(1, 1, 99, 0)).toBe(1);
  });
});

describe('save', () => {
  it('round-trips a run mid-climb', () => {
    const s = newRun(11);
    pickPartner(s, 'mossling');
    climb(s);
    expect(parse(serialize(s))).toEqual(s);
  });
  it('rejects old lab saves, bad versions and corrupt data', () => {
    expect(parse('{"v":1,"starter":"mossling","wins":0,"losses":0}')).toBeNull();
    expect(parse('{"v":99}')).toBeNull();
    expect(parse('not json')).toBeNull();
    const s = newRun(1);
    pickPartner(s, 'mossling');
    const bad = JSON.parse(serialize(s));
    bad.run.partner.id = 'nobody';
    expect(parse(JSON.stringify(bad))).toBeNull();
  });
});

describe('2.5D sprites', async () => {
  const { existsSync } = await import('node:fs');
  const { SPRITES } = await import('../src/data/sprites');
  it('every creature and enemy has a rendered sheet with the poses the game draws', () => {
    for (const id of CREATURE_IDS) {
      const s = SPRITES[id];
      expect(s.rows.map((r) => r[0])).toEqual(expect.arrayContaining(['front', 'back', 'asleep']));
      expect(existsSync(`public/sprites/${s.file}`)).toBe(true);
    }
    for (const id of Object.keys(ENEMIES) as (keyof typeof ENEMIES)[]) {
      const s = SPRITES[id];
      expect(s.rows.map((r) => r[0])).toEqual(expect.arrayContaining(['idle', 'broken']));
      expect(existsSync(`public/sprites/${s.file}`)).toBe(true);
    }
  });
});
