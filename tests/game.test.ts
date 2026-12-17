import { describe, expect, it } from 'vitest';
import { CREATURES, CREATURE_IDS } from '../src/data/creatures';
import { ENEMIES } from '../src/data/enemies';
import { ITEMS } from '../src/data/items';
import { MAX_SKILLS, SKILLS } from '../src/data/skills';
import { ROOM_ICON, TOWER, type RoomKind } from '../src/data/tower';
import { BUFF_TURNS, GUARD_MP, MP_REGEN, PERMANENT, calcDamage, effectiveness } from '../src/logic/battle';
import { generateMap, isValid, mapStats, routeMins, type Room } from '../src/logic/map';
import {
  buy, canBuy, canTakeLoot, canUseSkill, endBattle, enemiesFor, enterRoom, goTo, guard, leaveRest, leaveShop, newRun, nextRooms,
  pickPartner, rest, rollOffers, takeChips, takeLoot, useItem, useSkill, type RunState,
} from '../src/logic/run';
import { BARE, SMART, autoClimb, fight } from './sim';
import { parse, serialize } from '../src/logic/save';

/** Climb to the first linked room above. */
const climb = (s: RunState) => { const n = nextRooms(s)[0]; if (n) goTo(s, n.id); };
/** Test shortcut: drop the run into a room of the given kind (first one in the map) and enter it. */
function enter(s: RunState, kind: RoomKind, floor?: number): Room {
  const rm = s.map.find((r) => r.kind === kind && (floor === undefined || r.floor === floor));
  if (!rm) throw new Error(`no ${kind} room`);
  s.room = rm.id; s.floor = rm.floor;
  enterRoom(s);
  return rm;
}
/** Seed whose map has a room of this kind. */
const seedWith = (kind: RoomKind) => { for (let i = 1; ; i++) if (generateMap(i).some((r) => r.kind === kind && r.floor <= TOWER.branchTo)) return i; };

const SEEDS = Array.from({ length: 1000 }, (_, i) => (i + 1) * 2654435761 | 0);

describe('tower map', () => {
  it('has 12 floors: pick, battle, branching F3-F10, summit rest, boss', () => {
    const m = generateMap(42);
    const kinds = (f: number) => m.filter((r) => r.floor === f).map((r) => r.kind);
    expect(Math.max(...m.map((r) => r.floor))).toBe(TOWER.floors - 1);
    expect(kinds(0)).toEqual(['pick']);
    expect(kinds(1)).toEqual(['battle']);
    expect(kinds(10)).toEqual(['rest']);
    expect(kinds(11)).toEqual(['boss']);
  });
  it('is deterministic per seed and varies across seeds', () => {
    expect(generateMap(7)).toEqual(generateMap(7));
    const shapes = new Set(SEEDS.slice(0, 50).map((sd) => JSON.stringify(generateMap(sd).map((r) => [r.lane, r.kind]))));
    expect(shapes.size).toBeGreaterThan(45);
  });
  it('holds every rule over 1,000 seeds without the safe fallback', () => {
    const before = mapStats.fallbacks;
    for (const sd of SEEDS) {
      const m = generateMap(sd);
      expect(isValid(m)).toBe(true);
      const mins = routeMins(m);
      expect(mins.battles).toBeGreaterThanOrEqual(TOWER.minBattlesPerRoute);
      expect(mins.shops).toBeGreaterThanOrEqual(TOWER.minShopsPerRoute);
      for (let f = TOWER.branchFrom; f <= TOWER.branchTo; f++) {
        const row = m.filter((r) => r.floor === f);
        expect(row.length).toBeGreaterThanOrEqual(TOWER.minRoomsPerFloor);
        for (const k of TOWER.bans[f] ?? []) expect(row.map((r) => r.kind)).not.toContain(k);
      }
      for (const r of m) {
        // links go one floor up to a neighbouring lane; every room but the boss leads on; every room above F1 is reachable
        if (r.kind !== 'boss') expect(r.next.length).toBeGreaterThan(0);
        for (const n of r.next) {
          expect(m[n].floor).toBe(r.floor + 1);
          if (r.floor >= TOWER.branchFrom && m[n].floor <= TOWER.branchTo) expect(Math.abs(m[n].lane - r.lane)).toBeLessThanOrEqual(1);
          if (r.kind !== 'battle' && r.floor >= TOWER.branchFrom && m[n].floor <= TOWER.branchTo) expect(m[n].kind).not.toBe(r.kind);
        }
        if (r.floor > 0) expect(m.some((p) => p.next.includes(r.id))).toBe(true);
      }
      // no two links between the same pair of floors cross
      for (let f = TOWER.branchFrom; f < TOWER.branchTo; f++) {
        const es = m.filter((r) => r.floor === f).flatMap((r) => r.next.map((n) => [r.lane, m[n].lane]));
        for (const a of es) for (const b of es) expect((a[0] < b[0] && a[1] > b[1])).toBe(false);
      }
    }
    expect(mapStats.fallbacks).toBe(before);
  });
  it('room mix is roughly the table odds', () => {
    const n: Record<string, number> = {};
    let tot = 0;
    for (const sd of SEEDS) for (const r of generateMap(sd)) if (r.floor >= TOWER.branchFrom && r.floor <= TOWER.branchTo) { n[r.kind] = (n[r.kind] ?? 0) + 1; tot++; }
    expect(n.battle / tot).toBeGreaterThan(0.45);
    for (const k of ['treasure', 'shop', 'rest']) expect(n[k] / tot).toBeGreaterThan(0.05);
  });
  it('foes get tougher above F6; the boss is the Capsule Golem', () => {
    expect(enemiesFor(1, false).map((e) => ENEMIES[e].element).sort()).toEqual(['ember', 'leaf', 'tide']);
    const t2 = enemiesFor(7, false);
    expect(t2.map((e) => ENEMIES[e].element).sort()).toEqual(['ember', 'leaf', 'tide']);
    const power = (ids: (keyof typeof ENEMIES)[]) => ids.reduce((t, e) => t + ENEMIES[e].hp + ENEMIES[e].atk + ENEMIES[e].def, 0);
    expect(power(t2)).toBeGreaterThan(power(enemiesFor(1, false)) * 1.15);
    expect(enemiesFor(11, true)).toEqual(['capsuleGolem']);
  });
  it('every room kind has an icon', () => {
    for (const r of generateMap(3)) expect(ROOM_ICON[r.kind]).toBeTruthy();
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

describe('climbing', () => {
  it('only linked rooms on the floor above can be entered', () => {
    const s = newRun(5); pickPartner(s, 'mossling');
    climb(s); fight(s); endBattle(s); takeChips(s);
    const opts = nextRooms(s).map((r) => r.id);
    const other = s.map.find((r) => !opts.includes(r.id) && r.floor > s.floor)!;
    goTo(s, other.id);
    expect(s.phase).toBe('map');
    goTo(s, opts[opts.length - 1]);
    expect(s.floor).toBe(TOWER.branchFrom);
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
    enter(s, 'boss');
    const b = s.battle!;
    expect(b.enemy).toBe('capsuleGolem');
    s.partner!.hp = s.partner!.maxHp = 999;
    b.foeHp = Math.floor(b.foeMaxHp / 2);
    useSkill(s, 'bump');
    expect(b.enraged).toBe(true);
    expect(b.foeBuffs.atk).toEqual({ stage: 1, turns: PERMANENT });
  });
  it('balance: a sensible climb wins at least half the time per partner; skipping shops/rests and only fighting rarely wins', () => {
    for (const id of CREATURE_IDS) {
      let smart = 0, bare = 0;
      for (let i = 1; i <= 200; i++) { if (autoClimb(i * 7919, id, SMART).won) smart++; if (autoClimb(i * 7919, id, BARE).won) bare++; }
      expect(smart).toBeGreaterThanOrEqual(100);
      expect(bare).toBeLessThan(40);
    }
  });
});

describe('vending machine', () => {
  const atShop = () => { const s = newRun(3); pickPartner(s, 'emberpup'); s.chips = 60; enter(s, 'shop'); return s; };
  it('stocks both drinks, one gear piece and one skill disc', () => {
    const s = atShop();
    expect(s.shop!.map((x) => x.kind === 'item' ? ITEMS[x.id as keyof typeof ITEMS].kind : 'skill')).toEqual(['heal', 'mp', 'gear', 'skill']);
  });
  it('buying spends chips and stocks the bag', () => {
    const s = atShop();
    const before = s.chips;
    buy(s, 0);
    expect(s.chips).toBe(before - ITEMS.berryTonic.price);
    expect(s.bag.berryTonic).toBe(1);
    expect(canBuy(s, 0)).toBe(false); // sold out
  });
  it('gear raises stats right away', () => {
    const s = atShop();
    const { atk, def } = s.partner!;
    buy(s, 2);
    expect(s.partner!.atk + s.partner!.def).toBe(atk + def + 3);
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

describe('treasure crate', () => {
  const atCrate = () => { const s = newRun(seedWith('treasure')); pickPartner(s, 'driplet'); enter(s, 'treasure'); return s; };
  it('offers a skill disc, a gear piece and chips; you take one', () => {
    const s = atCrate();
    expect(s.phase).toBe('treasure');
    expect(s.loot!.skill).toBeTruthy();
    const chips = s.chips;
    takeLoot(s, 'chips');
    expect(s.chips).toBe(chips + 40);
    expect(s.phase).toBe('map');
    takeLoot(s, 'gear');
    expect(s.gear).toHaveLength(0);
  });
  it('the skill disc is learned; the gear is worn', () => {
    const a = atCrate(), sk = a.loot!.skill!;
    takeLoot(a, 'skill');
    expect(a.partner!.skills).toContain(sk);
    const b = atCrate(), g = b.loot!.gear;
    takeLoot(b, 'gear');
    expect(b.gear).toEqual([g]);
  });
  it('the disc cannot be taken with a full skill list', () => {
    const s = atCrate();
    s.partner!.skills = ['bump', 'splashJab', 'focusJab', 'patchUp'];
    expect(canTakeLoot(s, 'skill')).toBe(false);
  });
});

describe('rest pods', () => {
  it('map pods restore half HP and all MP, once', () => {
    const s = newRun(seedWith('rest')); pickPartner(s, 'driplet');
    const rm = s.map.find((r) => r.kind === 'rest' && r.floor <= TOWER.branchTo)!;
    s.room = rm.id; s.floor = rm.floor; enterRoom(s);
    s.partner!.hp = 3; s.partner!.mp = 0;
    rest(s);
    expect(s.partner!.hp).toBe(3 + Math.ceil(s.partner!.maxHp / 2));
    expect(s.partner!.mp).toBe(s.partner!.maxMp);
    rest(s);
    expect(s.partner!.hp).toBe(3 + Math.ceil(s.partner!.maxHp / 2));
    leaveRest(s);
    expect(s.phase).toBe('map');
  });
  it('the summit pod on F11 restores everything', () => {
    const s = newRun(5); pickPartner(s, 'driplet');
    enter(s, 'rest', 10);
    s.partner!.hp = 3; s.partner!.mp = 0;
    rest(s);
    expect(s.partner!.hp).toBe(s.partner!.maxHp);
    expect(s.partner!.mp).toBe(s.partner!.maxMp);
  });
});

describe('level up', () => {
  it('each battle win raises HP, MP, ATK and DEF', () => {
    const s = newRun(7); pickPartner(s, 'mossling');
    const p0 = { ...s.partner! };
    climb(s); fight(s); endBattle(s);
    expect(s.level).toBe(2);
    expect(s.partner!.maxHp).toBe(p0.maxHp + 4);
    expect(s.partner!.maxMp).toBe(p0.maxMp + 1);
    expect(s.partner!.atk).toBe(p0.atk + 1);
    expect(s.partner!.def).toBe(p0.def + 1);
  });
});

describe('full climb', () => {
  it('reaches the top of the 12-floor tower and wins', () => {
    const r = autoClimb(7919, 'mossling');
    expect(r.s.phase).toBe('victory');
    expect(r.s.floor).toBe(TOWER.floors - 1);
    expect(r.s.level).toBeGreaterThan(3);
  });
  it('is deterministic for the same seed', () => {
    expect(serialize(autoClimb(9, 'driplet').s)).toBe(serialize(autoClimb(9, 'driplet').s));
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
  it('round-trips a run at a treasure crate', () => {
    const s = newRun(seedWith('treasure')); pickPartner(s, 'emberpup'); enter(s, 'treasure');
    expect(parse(serialize(s))).toEqual(s);
  });
  it('round-trips a run mid-climb', () => {
    const s = newRun(11);
    pickPartner(s, 'mossling');
    climb(s);
    expect(parse(serialize(s))).toEqual(s);
  });
  it('rejects old lab saves, bad versions and corrupt data', () => {
    expect(parse('{"v":1,"starter":"mossling","wins":0,"losses":0}')).toBeNull();
    expect(parse('{"v":99}')).toBeNull();
    expect(parse('{"v":3,"run":{}}')).toBeNull();
    expect(parse('not json')).toBeNull();
    const s = newRun(1);
    pickPartner(s, 'mossling');
    const bad = JSON.parse(serialize(s));
    bad.run.partner.id = 'nobody';
    expect(parse(JSON.stringify(bad))).toBeNull();
    const badMap = JSON.parse(serialize(s));
    badMap.run.map[0].next = [999];
    expect(parse(JSON.stringify(badMap))).toBeNull();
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
