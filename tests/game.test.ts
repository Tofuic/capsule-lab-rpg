import { describe, expect, it } from 'vitest';
import { HERO_BASE, SLOTS } from '../src/data/hero';
import { ENEMIES } from '../src/data/enemies';
import { ITEMS } from '../src/data/items';
import { PARTS, PART_POOL, STARTERS, type StarterId } from '../src/data/parts';
import { ROOM_ICON, TOWER, floorLabel, type RoomKind } from '../src/data/tower';
import { BUFF_TURNS, GUARD_ENERGY, ENERGY_REGEN, PERMANENT, calcDamage, classOf, effectiveness, partsOf } from '../src/logic/battle';
import { generateMap, isValid, mapStats, routeMins, type Room } from '../src/logic/map';
import {
  buy, canBuy, canTakeLoot, canUsePart, endBattle, enemiesFor, enterRoom, goTo, guard, leaveRest, leaveShop, newRun, nextRooms,
  replaces, rest, rollOffers, takeLoot, takePart, takeScrap, takeStarter, useItem, usePart, type RunState,
} from '../src/logic/run';
import { BARE, SMART, autoClimb, fight } from './sim';
import { lineFor, narrate } from '../src/logic/narrator';
import { LINES } from '../src/data/narrator';
import { parse, serialize } from '../src/logic/save';

/** Move on to the first linked room above. */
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

describe('lab map', () => {
  it('counts floors up from B11 to the ground', () => {
    const labels = Array.from({ length: TOWER.floors }, (_, f) => floorLabel(f));
    expect(labels).toEqual(['B11', 'B10', 'B9', 'B8', 'B7', 'B6', 'B5', 'B4', 'B3', 'B2', 'B1', 'G']);
  });
  it('has 12 floors: wake-up, battle, branching B9-B2, final rest, boss', () => {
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
        // links go one floor up to a neighbouring lane; every room but the boss leads on; every room above B11 is reachable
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
  it('foes get tougher above B6; the boss is the Grand Compactor', () => {
    expect(enemiesFor(1, false).map((e) => ENEMIES[e].weapon).sort()).toEqual(['flipper', 'hammer', 'spinner']);
    const t2 = enemiesFor(7, false);
    expect(t2.map((e) => ENEMIES[e].weapon).sort()).toEqual(['flipper', 'hammer', 'spinner']);
    const power = (ids: (keyof typeof ENEMIES)[]) => ids.reduce((t, e) => t + ENEMIES[e].hp + ENEMIES[e].atk + ENEMIES[e].def, 0);
    expect(power(t2)).toBeGreaterThan(power(enemiesFor(1, false)) * 1.15);
    expect(enemiesFor(11, true)).toEqual(['grandCompactor']);
  });
  it('every room kind has an icon', () => {
    for (const r of generateMap(3)) expect(ROOM_ICON[r.kind]).toBeTruthy();
  });
  it('every slot has parts to find, every weapon class has a starter, and starters are affordable', () => {
    for (const k of SLOTS) expect(PART_POOL.some((id) => PARTS[id].slot === k)).toBe(true);
    expect(STARTERS.map((id) => PARTS[id].weapon).sort()).toEqual(['flipper', 'hammer', 'spinner']);
    for (const id of STARTERS) { expect(PARTS[id].slot).toBe('right'); expect(PARTS[id].energy).toBeLessThanOrEqual(HERO_BASE.energy); }
    // foes' hits are measured against the right arm, so every right-arm part needs a class
    for (const p of Object.values(PARTS)) if (p.slot === 'right') expect(p.weapon).toBeTruthy();
  });
});

describe('moving on', () => {
  it('only linked rooms on the floor above can be entered', () => {
    const s = newRun(5); takeStarter(s, 'malletArm');
    climb(s); fight(s); endBattle(s); takeScrap(s);
    const opts = nextRooms(s).map((r) => r.id);
    const other = s.map.find((r) => !opts.includes(r.id) && r.floor > s.floor)!;
    goTo(s, other.id);
    expect(s.phase).toBe('map');
    goTo(s, opts[opts.length - 1]);
    expect(s.floor).toBe(TOWER.branchFrom);
  });
});

describe('B11: wake up', () => {
  it('you start as a bare tin body with only the fist', () => {
    const s = newRun(1);
    expect(s.hero).toMatchObject(HERO_BASE);
    expect(partsOf(s.hero)).toEqual(['tinFist']);
    expect(classOf(s.hero)).toBeNull();
  });
  it('the part you take goes on your right arm and sets your class', () => {
    for (const id of STARTERS) {
      const s = newRun(1);
      takeStarter(s, id);
      expect(partsOf(s.hero)).toEqual(['tinFist', id]);
      expect(classOf(s.hero)).toBe(PARTS[id].weapon);
      expect(s.phase).toBe('map');
    }
  });
  it('cannot leave before taking a part', () => {
    const s = newRun(1);
    climb(s);
    expect(s.floor).toBe(0);
  });
});

describe('parts and slots', () => {
  const atReward = (offers: RunState['reward'] extends infer R ? NonNullable<R> extends { offers: infer O } ? O : never : never) => {
    const s = newRun(1); takeStarter(s, 'malletArm');
    s.phase = 'reward'; s.reward = { scrap: 0, offers, skipScrap: 20 };
    return s;
  };
  it('a new part fills its own slot and keeps the rest', () => {
    const s = atReward(['airLauncher']);
    expect(replaces(s, 'airLauncher')).toBeNull();
    takePart(s, 'airLauncher');
    expect(s.hero.slots).toEqual({ right: 'malletArm', left: 'airLauncher', back: null, frame: null });
  });
  it('a full slot swaps the old part out and can change your class', () => {
    const s = atReward(['flywheel']);
    expect(replaces(s, 'flywheel')).toBe('malletArm');
    takePart(s, 'flywheel');
    expect(partsOf(s.hero)).toEqual(['tinFist', 'flywheel']);
    expect(classOf(s.hero)).toBe('spinner');
  });
  it('parts you already wear are never offered', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = newRun(seed); takeStarter(s, 'flipPaddle');
      s.hero.slots.left = 'drumSpinner'; s.hero.slots.back = 'repairArm';
      for (const id of rollOffers(s, 5)) expect(['flipPaddle', 'drumSpinner', 'repairArm']).not.toContain(id);
    }
  });
});

describe('B10: battle', () => {
  const atBattle = (seed = 7, id: StarterId = 'malletArm') => { const s = newRun(seed); takeStarter(s, id); climb(s); return s; };
  it('starts with a real foe, full hero HP and a telegraphed intent', () => {
    const s = atBattle();
    expect(s.phase).toBe('battle');
    const b = s.battle!;
    expect(b.foeHp).toBe(ENEMIES[b.enemy].hp);
    expect(b.foeHp).toBeGreaterThan(20);
    expect(s.hero.hp).toBe(HERO_BASE.hp);
    expect(b.intent).toBeTruthy();
  });
  it('the B10 foe varies with the seed', () => {
    const seen = new Set(Array.from({ length: 30 }, (_, i) => atBattle(i + 1).battle!.enemy));
    expect(seen.size).toBe(3);
  });
  it('one hit does not win; the foe hits back', () => {
    const s = atBattle();
    usePart(s, 'tinFist');
    expect(s.battle!.over).toBeNull();
    expect(s.battle!.foeHp).toBeLessThan(s.battle!.foeMaxHp);
    expect(s.hero.hp).toBeLessThanOrEqual(HERO_BASE.hp);
    expect(s.battle!.turn).toBe(1);
  });
  it('cycle foes follow their pattern', () => {
    const s = newRun(1); takeStarter(s, 'flipPaddle'); s.floor = 0; s.phase = 'map';
    climb(s);
    s.battle!.enemy = 'rivetMite'; s.battle!.foeHp = 999; s.battle!.foeMaxHp = 999; s.battle!.aiStep = 1; s.battle!.intent = 'rivetShot'; // as startBattle leaves it
    s.hero.hp = s.hero.maxHp = 999;
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) { seen.push(s.battle!.intent); guard(s); }
    expect(seen).toEqual(['rivetShot', 'rivetShot', 'nailVolley', 'rivetShot', 'rivetShot', 'nailVolley']);
  });
  it('parts cost battery and are blocked without enough; the battery recharges each turn', () => {
    const s = atBattle();
    s.hero.energy = 2;
    expect(canUsePart(s, 'malletArm')).toBe(false);
    usePart(s, 'malletArm');
    expect(s.battle!.turn).toBe(0);
    s.hero.energy = 5;
    usePart(s, 'malletArm');
    expect(s.hero.energy).toBe(2 + ENERGY_REGEN);
  });
  it('guard halves the hit and recharges', () => {
    const a = atBattle(3), b = atBattle(3);
    a.battle!.intent = b.battle!.intent = 'nailVolley';
    a.battle!.enemy = b.battle!.enemy = 'rivetMite';
    a.hero.energy = b.hero.energy = 0;
    guard(a);
    a.rng = b.rng; // same rolls for the comparison hit
    const hpBefore = b.hero.hp;
    b.bag.batteryPack = 1;
    useItem(b, 'batteryPack'); // spends the turn without guarding
    expect(a.hero.energy).toBe(GUARD_ENERGY + ENERGY_REGEN);
    expect(HERO_BASE.hp - a.hero.hp).toBeLessThan(hpBefore - b.hero.hp);
  });
  it('buff parts raise a stage for a few turns, then wear off', () => {
    const s = atBattle();
    s.hero.slots.back = 'overclockChip';
    s.hero.hp = s.hero.maxHp = 999;
    usePart(s, 'overclockChip');
    expect(s.battle!.myBuffs.atk.stage).toBe(1);
    for (let i = 1; i < BUFF_TURNS; i++) guard(s);
    expect(s.battle!.myBuffs.atk.stage).toBe(0);
  });
  it('using an item spends the turn so the foe acts', () => {
    const s = atBattle();
    s.bag.repairKit = 1;
    s.hero.hp = 10;
    useItem(s, 'repairKit');
    expect(s.bag.repairKit).toBeUndefined();
    expect(s.battle!.log.length).toBeGreaterThanOrEqual(2);
    expect(s.battle!.turn).toBe(1);
  });
  it('win gives scrap and a reward choice of part or extra scrap', () => {
    const s = atBattle();
    expect(fight(s)).toBe('win');
    const e = s.battle!.enemy;
    endBattle(s);
    expect(s.phase).toBe('reward');
    expect(s.scrap).toBe(ENEMIES[e].scrap);
    expect(s.reward!.offers).toHaveLength(2);
    expect(new Set(s.reward!.offers).size).toBe(2);
    takeScrap(s);
    expect(s.scrap).toBe(ENEMIES[e].scrap + 20);
    expect(s.phase).toBe('map');
  });
  it('losing ends the run', () => {
    const s = atBattle();
    s.hero.hp = 1;
    s.hero.def = 1;
    s.bag.batteryPack = 1;
    useItem(s, 'batteryPack');
    expect(s.battle!.over).toBe('lose');
    endBattle(s);
    expect(s.phase).toBe('defeat');
  });
});

describe('boss', () => {
  it('enrages once below half HP, permanently', () => {
    const s = newRun(5); takeStarter(s, 'nibblerDisc');
    enter(s, 'boss');
    const b = s.battle!;
    expect(b.enemy).toBe('grandCompactor');
    s.hero.hp = s.hero.maxHp = 999;
    b.foeHp = Math.floor(b.foeMaxHp / 2);
    usePart(s, 'tinFist');
    expect(b.enraged).toBe(true);
    expect(b.foeBuffs.atk).toEqual({ stage: 1, turns: PERMANENT });
  });
  it('balance: a sensible run wins at least half the time per starting weapon; skipping shops/repair bays and only fighting rarely wins', () => {
    for (const id of STARTERS) {
      let smart = 0, bare = 0;
      for (let i = 1; i <= 200; i++) { if (autoClimb(i * 7919, id, SMART).won) smart++; if (autoClimb(i * 7919, id, BARE).won) bare++; }
      expect(smart).toBeGreaterThanOrEqual(100);
      expect(bare).toBeLessThan(40);
    }
  });
});

describe('parts shop', () => {
  const atShop = () => { const s = newRun(3); takeStarter(s, 'nibblerDisc'); s.scrap = 60; enter(s, 'shop'); return s; };
  it('stocks both supplies, one upgrade and one part', () => {
    const s = atShop();
    expect(s.shop!.map((x) => x.kind === 'item' ? ITEMS[x.id as keyof typeof ITEMS].kind : 'part')).toEqual(['heal', 'energy', 'gear', 'part']);
  });
  it('buying spends scrap and stocks the bag', () => {
    const s = atShop();
    const before = s.scrap;
    buy(s, 0);
    expect(s.scrap).toBe(before - ITEMS.repairKit.price);
    expect(s.bag.repairKit).toBe(1);
    expect(canBuy(s, 0)).toBe(false); // sold out
  });
  it('gear raises stats right away', () => {
    const s = atShop();
    const { atk, def } = s.hero;
    buy(s, 2);
    expect(s.hero.atk + s.hero.def).toBe(atk + def + 3);
  });
  it('cannot buy without enough scrap', () => {
    const s = atShop();
    s.scrap = 5;
    buy(s, 0);
    expect(s.bag.repairKit).toBeUndefined();
  });
  it('a bought part is fitted, even over an old one', () => {
    const s = atShop();
    s.scrap = 999;
    s.shop![3] = { kind: 'part', id: 'flywheel', price: 35, sold: false };
    buy(s, 3);
    expect(s.hero.slots.right).toBe('flywheel');
  });
});

describe('storage room', () => {
  const atCrate = () => { const s = newRun(seedWith('treasure')); takeStarter(s, 'flipPaddle'); enter(s, 'treasure'); return s; };
  it('offers a part, an upgrade and scrap; you take one', () => {
    const s = atCrate();
    expect(s.phase).toBe('treasure');
    expect(s.loot!.part).toBeTruthy();
    const scrap = s.scrap;
    takeLoot(s, 'scrap');
    expect(s.scrap).toBe(scrap + 40);
    expect(s.phase).toBe('map');
    takeLoot(s, 'gear');
    expect(s.gear).toHaveLength(0);
  });
  it('the part and the upgrade are fitted', () => {
    const a = atCrate(), sk = a.loot!.part!;
    takeLoot(a, 'part');
    expect(partsOf(a.hero)).toContain(sk);
    const b = atCrate(), g = b.loot!.gear;
    takeLoot(b, 'gear');
    expect(b.gear).toEqual([g]);
  });
});

describe('repair bays', () => {
  it('map repair bays repair half HP and fully recharge, once', () => {
    const s = newRun(seedWith('rest')); takeStarter(s, 'flipPaddle');
    const rm = s.map.find((r) => r.kind === 'rest' && r.floor <= TOWER.branchTo)!;
    s.room = rm.id; s.floor = rm.floor; enterRoom(s);
    s.hero.hp = 3; s.hero.energy = 0;
    rest(s);
    expect(s.hero.hp).toBe(3 + Math.ceil(s.hero.maxHp / 2));
    expect(s.hero.energy).toBe(s.hero.maxEnergy);
    rest(s);
    expect(s.hero.hp).toBe(3 + Math.ceil(s.hero.maxHp / 2));
    leaveRest(s);
    expect(s.phase).toBe('map');
  });
  it('the last repair bay on B1 restores everything', () => {
    const s = newRun(5); takeStarter(s, 'flipPaddle');
    enter(s, 'rest', 10);
    s.hero.hp = 3; s.hero.energy = 0;
    rest(s);
    expect(s.hero.hp).toBe(s.hero.maxHp);
    expect(s.hero.energy).toBe(s.hero.maxEnergy);
  });
});

describe('level up', () => {
  it('each battle win raises HP, battery, ATK and DEF', () => {
    const s = newRun(7); takeStarter(s, 'malletArm');
    const p0 = { ...s.hero };
    climb(s); fight(s); endBattle(s);
    expect(s.level).toBe(2);
    expect(s.hero.maxHp).toBe(p0.maxHp + 4);
    expect(s.hero.maxEnergy).toBe(p0.maxEnergy + 1);
    expect(s.hero.atk).toBe(p0.atk + 1);
    expect(s.hero.def).toBe(p0.def + 1);
  });
});

describe('full run', () => {
  it('climbs all 12 floors and gets out', () => {
    const r = autoClimb(7919, 'malletArm');
    expect(r.s.phase).toBe('victory');
    expect(r.s.floor).toBe(TOWER.floors - 1);
    expect(r.s.level).toBeGreaterThan(3);
  });
  it('is deterministic for the same seed', () => {
    expect(serialize(autoClimb(9, 'flipPaddle').s)).toBe(serialize(autoClimb(9, 'flipPaddle').s));
  });
});

describe('battle math', () => {
  it('classes: Hammer > Flipper > Spinner > Hammer, neutral for null', () => {
    expect(effectiveness('hammer', 'flipper')).toBe(1.5);
    expect(effectiveness('flipper', 'hammer')).toBe(0.67);
    expect(effectiveness('spinner', 'spinner')).toBe(1);
    expect(effectiveness(null, 'hammer')).toBe(1);
    expect(effectiveness('hammer', null)).toBe(1);
  });
  it('more power or attack means more damage, minimum 1', () => {
    expect(calcDamage(20, 10, 10, 0.5)).toBeGreaterThan(calcDamage(8, 10, 10, 0.5));
    expect(calcDamage(1, 1, 99, 0)).toBe(1);
  });
});

describe('Ohm, the narrator', () => {
  it('has a finished line for every moment of whole runs, and never touches the random stream', () => {
    for (let i = 1; i <= 30; i++) {
      const s = newRun(i * 101), said: string[] = [];
      const hear = () => { const before = JSON.stringify(s); said.push(narrate(s)); expect(JSON.stringify(s)).toBe(before); };
      hear(); takeStarter(s, STARTERS[i % 3]); hear();
      for (let n = 0; n < 12 && s.phase === 'map'; n++) {
        climb(s); hear();
        if (s.battle) { s.hero.hp = s.hero.maxHp = 999; while (!s.battle.over) { usePart(s, 'tinFist'); hear(); } endBattle(s); hear(); }
        if (s.phase === 'reward') takeScrap(s);
        if (s.phase === 'treasure') takeLoot(s, 'gear');
        if (s.phase === 'shop') leaveShop(s);
        if (s.phase === 'rest') { rest(s); hear(); leaveRest(s); }
      }
      expect(s.phase).toBe('victory'); hear();
      for (const l of said) { expect(l.length).toBeGreaterThan(5); expect(l).not.toMatch(/[{}]|undefined/); }
    }
  });
  it('warns about big hits before anything else, then about low HP', () => {
    const s = newRun(3); takeStarter(s, 'malletArm'); climb(s);
    s.battle!.turn = 2; s.hero.hp = 1; s.battle!.intent = 'fullCrush';
    expect(lineFor(s)).toBe('bigHit');
    s.battle!.intent = 'stomp';
    expect(lineFor(s)).toBe('hurt');
  });
  it('keeps every line short enough for a phone', () => {
    for (const set of Object.values(LINES)) for (const l of set) expect(l.length, l).toBeLessThanOrEqual(110);
  });
});

describe('save', () => {
  it('round-trips a run in a storage room', () => {
    const s = newRun(seedWith('treasure')); takeStarter(s, 'nibblerDisc'); enter(s, 'treasure');
    expect(parse(serialize(s))).toEqual(s);
  });
  it('round-trips a run mid-run', () => {
    const s = newRun(11);
    takeStarter(s, 'malletArm');
    climb(s);
    expect(parse(serialize(s))).toEqual(s);
  });
  it('rejects old lab saves, bad versions and corrupt data', () => {
    expect(parse('{"v":1,"starter":"bonkbox","wins":0,"losses":0}')).toBeNull();
    expect(parse('{"v":99}')).toBeNull();
    expect(parse('{"v":4,"run":{}}')).toBeNull();
    expect(parse('{"v":5,"run":{}}')).toBeNull();
    expect(parse('not json')).toBeNull();
    const s = newRun(1);
    takeStarter(s, 'malletArm');
    const bad = JSON.parse(serialize(s));
    bad.run.hero.slots.left = 'malletArm'; // wrong slot
    expect(parse(JSON.stringify(bad))).toBeNull();
    const badMap = JSON.parse(serialize(s));
    badMap.run.map[0].next = [999];
    expect(parse(JSON.stringify(badMap))).toBeNull();
  });
});

describe('2.5D sprites', async () => {
  const { existsSync } = await import('node:fs');
  const { SPRITES } = await import('../src/data/sprites');
  it('the hero, every part and upgrade, and every foe has a rendered sheet with the poses the game draws', () => {
    const has = (id: string, poses: string[]) => {
      const sh = SPRITES[id as keyof typeof SPRITES];
      expect(sh, id).toBeTruthy();
      expect(sh.rows.map((r) => r[0])).toEqual(expect.arrayContaining(poses));
      expect(existsSync(`public/sprites/${sh.file}`), sh.file).toBe(true);
    };
    for (const id of ['heroBody', ...STARTERS, ...PART_POOL, ...Object.keys(ITEMS).filter((k) => ITEMS[k as keyof typeof ITEMS].kind === 'gear')]) has(id, ['front', 'back', 'off']);
    for (const id of Object.keys(ENEMIES)) has(id, ['idle', 'broken']);
  });
});
