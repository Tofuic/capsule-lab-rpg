import { describe, expect, it } from 'vitest';
import { CREATURES, CREATURE_IDS } from '../src/data/creatures';
import { ENEMIES } from '../src/data/enemies';
import { ITEMS } from '../src/data/items';
import { MAX_SKILLS, SKILLS } from '../src/data/skills';
import { FLOORS } from '../src/data/tower';
import { BUFF_TURNS, GUARD_MP, MP_REGEN, PERMANENT, calcDamage, effectiveness } from '../src/logic/battle';
import {
  buy, canBuy, canUseSkill, climb, endBattle, guard, leaveRest, leaveShop, newRun, pickPartner, rest, rollOffers, takeChips,
  takeSkill, useItem, useSkill, type RunState,
} from '../src/logic/run';
import { autoClimb, fight } from './sim';
import { parse, serialize } from '../src/logic/save';

/** Plays the test tower start to finish with a fixed set of choices. */
function playThrough(seed: number, pick: 'skill' | 'chips' = 'skill'): RunState {
  const s = newRun(seed);
  pickPartner(s, 'driplet');
  climb(s); // F2 battle
  fight(s);
  endBattle(s);
  if (pick === 'skill') takeSkill(s, s.reward!.offers[0]); else takeChips(s);
  climb(s); // F3 shop
  buy(s, 0);
  leaveShop(s);
  climb(s); // F4 rest
  rest(s);
  leaveRest(s);
  climb(s); // F5 boss
  fight(s);
  endBattle(s);
  return s;
}

describe('tower data', () => {
  it('test tower is pick, battle, shop, rest, final battle', () => {
    expect(FLOORS.map((f) => f.kind)).toEqual(['pick', 'battle', 'shop', 'rest', 'boss']);
  });
  it('floor 2 offers one foe of each element; floor 5 is the Capsule Golem', () => {
    const f2 = FLOORS[1], f5 = FLOORS[4];
    expect(f2.kind === 'battle' && f2.enemies.map((e) => ENEMIES[e].element).sort()).toEqual(['ember', 'leaf', 'tide']);
    expect(f5.kind === 'boss' && f5.enemies).toEqual(['capsuleGolem']);
  });
  it('signature skills name a real creature', () => {
    for (const sk of Object.values(SKILLS)) if ('only' in sk) expect(CREATURE_IDS).toContain(sk.only);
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
  const atBattle = (seed = 7, id: 'mossling' | 'emberpup' | 'driplet' = 'mossling') => { const s = newRun(seed); pickPartner(s, id); climb(s); return s; };
  it('starts with a real foe, full partner HP and a telegraphed intent', () => {
    const s = atBattle();
    expect(s.phase).toBe('battle');
    const b = s.battle!;
    expect(b.foeHp).toBe(ENEMIES[b.enemy].hp);
    expect(b.foeHp).toBeGreaterThan(20);
    expect(s.partner!.hp).toBe(CREATURES.mossling.hp);
    expect(b.intent).toBeTruthy();
  });
  it('the floor 2 foe varies with the seed', () => {
    const seen = new Set(Array.from({ length: 30 }, (_, i) => atBattle(i + 1).battle!.enemy));
    expect(seen.size).toBe(3);
  });
  it('one hit does not win; the foe hits back', () => {
    const s = atBattle();
    useSkill(s, 'bump');
    expect(s.battle!.over).toBeNull();
    expect(s.battle!.foeHp).toBeLessThan(s.battle!.foeMaxHp);
    expect(s.partner!.hp).toBeLessThanOrEqual(CREATURES.mossling.hp);
    expect(s.battle!.turn).toBe(1);
  });
  it('cycle foes follow their pattern', () => {
    const s = newRun(1); pickPartner(s, 'driplet'); s.floor = 0; s.phase = 'map';
    climb(s);
    s.battle!.enemy = 'thistleMite'; s.battle!.foeHp = 999; s.battle!.foeMaxHp = 999; s.battle!.aiStep = 1; s.battle!.intent = 'prick'; // as startBattle leaves it
    s.partner!.hp = s.partner!.maxHp = 999;
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) { seen.push(s.battle!.intent); guard(s); }
    expect(seen).toEqual(['prick', 'prick', 'thornSpray', 'prick', 'prick', 'thornSpray']);
  });
  it('skills cost MP and are blocked without enough; MP regenerates each turn', () => {
    const s = atBattle();
    s.partner!.mp = 2;
    expect(canUseSkill(s, 'vineSnap')).toBe(false);
    useSkill(s, 'vineSnap');
    expect(s.battle!.turn).toBe(0);
    s.partner!.mp = 5;
    useSkill(s, 'vineSnap');
    expect(s.partner!.mp).toBe(2 + MP_REGEN);
  });
  it('guard halves the hit and restores MP', () => {
    const a = atBattle(3), b = atBattle(3);
    a.battle!.intent = b.battle!.intent = 'thornSpray';
    a.battle!.enemy = b.battle!.enemy = 'thistleMite';
    a.partner!.mp = b.partner!.mp = 0;
    guard(a);
    a.rng = b.rng; // same rolls for the comparison hit
    const hpBefore = b.partner!.hp;
    b.bag.fizzDrop = 1;
    useItem(b, 'fizzDrop'); // spends the turn without guarding
    expect(a.partner!.mp).toBe(GUARD_MP + MP_REGEN);
    expect(CREATURES.mossling.hp - a.partner!.hp).toBeLessThan(hpBefore - b.partner!.hp);
  });
  it('buff skills raise a stage for a few turns, then wear off', () => {
    const s = atBattle();
    s.partner!.skills.push('revUp');
    s.partner!.hp = s.partner!.maxHp = 999;
    useSkill(s, 'revUp');
    expect(s.battle!.myBuffs.atk.stage).toBe(1);
    for (let i = 1; i < BUFF_TURNS; i++) guard(s);
    expect(s.battle!.myBuffs.atk.stage).toBe(0);
  });
  it('using an item spends the turn so the foe acts', () => {
    const s = atBattle();
    s.bag.berryTonic = 1;
    s.partner!.hp = 10;
    useItem(s, 'berryTonic');
    expect(s.bag.berryTonic).toBeUndefined();
    expect(s.battle!.log.length).toBeGreaterThanOrEqual(2);
    expect(s.battle!.turn).toBe(1);
  });
  it('win gives chips and a reward choice of skill or extra chips', () => {
    const s = atBattle();
    expect(fight(s)).toBe('win');
    const e = s.battle!.enemy;
    endBattle(s);
    expect(s.phase).toBe('reward');
    expect(s.chips).toBe(ENEMIES[e].chips);
    expect(s.reward!.offers).toHaveLength(2);
    expect(new Set(s.reward!.offers).size).toBe(2);
    takeChips(s);
    expect(s.chips).toBe(ENEMIES[e].chips + 20);
    expect(s.phase).toBe('map');
  });
  it('never offers another partner\'s signature skill', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = newRun(seed); pickPartner(s, 'driplet');
      for (const id of rollOffers(s, 5)) expect(['sapSip', 'kindle']).not.toContain(id);
    }
  });
  it('losing ends the run', () => {
    const s = atBattle();
    s.partner!.hp = 1;
    s.partner!.def = 1;
    s.bag.fizzDrop = 1;
    useItem(s, 'fizzDrop');
    expect(s.battle!.over).toBe('lose');
    endBattle(s);
    expect(s.phase).toBe('defeat');
  });
});

describe('boss', () => {
  it('enrages once below half HP, permanently', () => {
    const s = newRun(5); pickPartner(s, 'emberpup');
    s.floor = 3; s.phase = 'map'; climb(s);
    const b = s.battle!;
    expect(b.enemy).toBe('capsuleGolem');
    s.partner!.hp = s.partner!.maxHp = 999;
    b.foeHp = Math.floor(b.foeMaxHp / 2);
    useSkill(s, 'bump');
    expect(b.enraged).toBe(true);
    expect(b.foeBuffs.atk).toEqual({ stage: 1, turns: PERMANENT });
  });
  it('balance: shop + rest pod make the boss winnable; skipping them loses', () => {
    for (const id of CREATURE_IDS) {
      let helped = 0, bare = 0;
      for (let i = 1; i <= 100; i++) { if (autoClimb(i * 7919, id).won) helped++; if (autoClimb(i * 7919, id, false, false).won) bare++; }
      expect(helped).toBeGreaterThanOrEqual(50);
      expect(bare).toBeLessThan(20);
    }
  });
});

describe('floor 3: vending machine', () => {
  const atShop = () => { const s = newRun(3); pickPartner(s, 'emberpup'); climb(s); fight(s); endBattle(s); takeChips(s); climb(s); return s; };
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
    const s = playThrough(4);
    expect(s.phase).toBe('victory');
    expect(s.floor).toBe(FLOORS.length - 1);
    expect(s.partner!.skills).toHaveLength(3);
  });
  it('is deterministic for the same seed', () => {
    expect(serialize(playThrough(9))).toBe(serialize(playThrough(9)));
  });
});

describe('battle math', () => {
  it('elements: Leaf > Tide > Ember > Leaf, neutral for null', () => {
    expect(effectiveness('leaf', 'tide')).toBe(1.5);
    expect(effectiveness('tide', 'leaf')).toBe(0.67);
    expect(effectiveness('ember', 'ember')).toBe(1);
    expect(effectiveness(null, 'leaf')).toBe(1);
    expect(effectiveness('leaf', null)).toBe(1);
  });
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
      expect(id in SPRITES).toBe(true);
      const s = SPRITES[id as keyof typeof SPRITES];
      expect(s.rows.map((r) => r[0])).toEqual(expect.arrayContaining(['idle', 'broken']));
      expect(existsSync(`public/sprites/${s.file}`)).toBe(true);
    }
  });
});
