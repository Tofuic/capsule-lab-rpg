import { BEATS, SLOTS, type Slot, type WeaponClass } from '../data/hero';
import { ENEMIES, ENEMY_MOVES, type EnemyId, type EnemyMoveId } from '../data/enemies';
import { ITEMS, type ItemId } from '../data/items';
import { BUILT_IN, PARTS, type BuffStat, type PartId } from '../data/parts';

// ---- tuning constants (all battle numbers live here or in src/data) ----
/** Each buff stage changes ATK/DEF by this fraction. */
export const BUFF_STEP = 0.25;
export const MAX_STAGE = 2;
/** A buff lasts this many turns, counting the turn it was applied. */
export const BUFF_TURNS = 3;
/** turns value meaning "never expires" (boss overdrive). JSON-safe, unlike Infinity. */
export const PERMANENT = 99;
export const CRIT_CHANCE = 1 / 16;
export const CRIT_MULT = 1.5;
export const GUARD_MULT = 0.5;
/** Extra battery from guarding, on top of ENERGY_REGEN. */
export const GUARD_ENERGY = 2;
/** Battery the hero recharges at the end of every turn. */
export const ENERGY_REGEN = 1;
export const STRONG = 1.5, WEAK = 0.67;

/** The player's robot. */
export interface Hero {
  hp: number; maxHp: number;
  energy: number; maxEnergy: number;
  atk: number; def: number;
  /** The part fitted in each body slot. */
  slots: Record<Slot, PartId | null>;
}

/** Everything the hero can use in battle: the built-in fist, then fitted parts in slot order. */
export const partsOf = (p: Hero): PartId[] => [BUILT_IN, ...SLOTS.map((k) => p.slots[k]).filter((x) => x !== null)];
/** The right-arm weapon decides which class foes' hits are measured against. */
export const classOf = (p: Hero): WeaponClass | null => (p.slots.right ? PARTS[p.slots.right].weapon : null);

export interface Buff { stage: number; turns: number }
export type Buffs = Record<BuffStat, Buff>;

export interface BattleState {
  enemy: EnemyId;
  foeHp: number;
  foeMaxHp: number;
  foeBuffs: Buffs;
  myBuffs: Buffs;
  /** Player chose Guard this turn: the next hit is halved. */
  guarding: boolean;
  /** What the foe will do after the player's action. Shown to the player in advance. */
  intent: EnemyMoveId;
  /** Position in a cycle AI's move list. */
  aiStep: number;
  enraged: boolean;
  log: string[];
  over: 'win' | 'lose' | null;
  turn: number;
  /** Item menu open in the panel. UI-only, but harmless to save. */
  bagOpen: boolean;
}

export type Action = { kind: 'part'; id: PartId } | { kind: 'item'; id: ItemId } | { kind: 'guard' };
/** Seeded random source in [0, 1). Battle code never calls Math.random. */
export type Rand = () => number;

const noBuffs = (): Buffs => ({ atk: { stage: 0, turns: 0 }, def: { stage: 0, turns: 0 } });

export function startBattle(enemy: EnemyId, rand: Rand): BattleState {
  const e = ENEMIES[enemy];
  const b: BattleState = {
    enemy, foeHp: e.hp, foeMaxHp: e.hp, foeBuffs: noBuffs(), myBuffs: noBuffs(), guarding: false,
    intent: 'stomp', aiStep: 0, enraged: false, log: [`${e.name} rolls into the arena!`], over: null, turn: 0, bagOpen: false,
  };
  b.intent = nextIntent(b, rand);
  return b;
}

/** Picks the foe's next move from its AI table. Advances aiStep / consumes one roll for random AIs. */
export function nextIntent(b: BattleState, rand: Rand): EnemyMoveId {
  const ai = ENEMIES[b.enemy].ai;
  if (ai.kind === 'cycle') return ai.seq[b.aiStep++ % ai.seq.length];
  const total = ai.weights.reduce((t, [, w]) => t + w, 0);
  let r = rand() * total;
  for (const [id, w] of ai.weights) { if ((r -= w) < 0) return id; }
  return ai.weights[ai.weights.length - 1][0];
}

/** Multiplier for an attacker's weapon against a defender's weapon; null = neutral. */
export function effectiveness(atkEl: WeaponClass | null, defEl: WeaponClass | null): number {
  if (!atkEl || !defEl) return 1;
  if (BEATS[atkEl] === defEl) return STRONG;
  if (BEATS[defEl] === atkEl) return WEAK;
  return 1;
}

/** roll in [0,1) maps to an 85%..100% damage spread. Always at least 1. */
export function calcDamage(power: number, atk: number, def: number, roll: number, mult = 1): number {
  return Math.max(1, Math.floor(((power * atk) / Math.max(1, def)) * mult * (0.85 + roll * 0.15) / 1.2));
}

export const stageMult = (b: Buff) => 1 + BUFF_STEP * b.stage;

export function addBuff(buffs: Buffs, stat: BuffStat, stages: number, turns = BUFF_TURNS): void {
  const x = buffs[stat];
  x.stage = Math.max(-MAX_STAGE, Math.min(MAX_STAGE, x.stage + stages));
  x.turns = Math.max(x.turns, turns);
}

function tickBuffs(buffs: Buffs): void {
  for (const x of Object.values(buffs)) {
    if (x.turns >= PERMANENT || x.turns === 0) continue;
    if (--x.turns === 0) x.stage = 0;
  }
}

interface Hit { dmg: number; crit: boolean; eff: number }
function strike(power: number, atk: number, def: number, atkEl: WeaponClass | null, defEl: WeaponClass | null, extra: number, rand: Rand): Hit {
  const eff = effectiveness(atkEl, defEl);
  const crit = rand() < CRIT_CHANCE;
  const dmg = calcDamage(power, atk, def, rand(), eff * (crit ? CRIT_MULT : 1) * extra);
  return { dmg, crit, eff };
}
const flavor = (h: Hit) => `${h.crit ? ' Critical!' : ''}${h.eff > 1 ? ' Strong!' : h.eff < 1 ? ' Weak.' : ''}`;
const STAT_NAME: Record<BuffStat, string> = { atk: 'ATK', def: 'DEF' };

export function canAct(b: BattleState | null, p: Hero | null, a: Action, bag: Partial<Record<ItemId, number>>): boolean {
  if (!b || !p || b.over) return false;
  if (a.kind === 'guard') return true;
  if (a.kind === 'part') return partsOf(p).includes(a.id) && p.energy >= PARTS[a.id].energy;
  return (bag[a.id] ?? 0) > 0 && ITEMS[a.id].kind !== 'gear';
}

/**
 * Resolves one full turn: hero action, foe's telegraphed move, end-of-turn upkeep, next intent.
 * Mutates b and p. Caller checks canAct and removes spent items from the bag.
 */
export function takeTurn(b: BattleState, p: Hero, a: Action, rand: Rand): void {
  const e = ENEMIES[b.enemy];
  b.turn++;
  b.bagOpen = false;
  b.log = [];
  // 1. hero acts
  if (a.kind === 'guard') {
    b.guarding = true;
    p.energy = Math.min(p.maxEnergy, p.energy + GUARD_ENERGY);
    b.log.push(`You brace for impact.`);
  } else if (a.kind === 'item') {
    const it = ITEMS[a.id];
    if (it.kind === 'heal') {
      const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + it.amount);
      b.log.push(`Used ${it.name}. You repaired ${p.hp - before} HP.`);
    } else {
      const before = p.energy; p.energy = Math.min(p.maxEnergy, p.energy + it.amount);
      b.log.push(`Used ${it.name}. You recharged ${p.energy - before} battery.`);
    }
  } else {
    const sk: (typeof PARTS)[PartId] = PARTS[a.id];
    p.energy -= sk.energy;
    if (sk.kind === 'heal') {
      const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + sk.power);
      b.log.push(`Your ${sk.name} repaired ${p.hp - before} HP.`);
    } else if (sk.kind === 'attack') {
      const h = strike(sk.power, p.atk * stageMult(b.myBuffs.atk), e.def * stageMult(b.foeBuffs.def), sk.weapon, e.weapon, 1, rand);
      b.foeHp = Math.max(0, b.foeHp - h.dmg);
      b.log.push(`${sk.name}: ${h.dmg} damage.${flavor(h)}`);
      if ('drain' in sk && sk.drain) {
        const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.floor(h.dmg * sk.drain));
        if (p.hp > before) b.log.push(`You weld on ${p.hp - before} HP of scrap.`);
      }
    } else {
      b.log.push(`${sk.name} engaged!`);
    }
    if ('buff' in sk && sk.buff) {
      addBuff(b.myBuffs, sk.buff.stat, sk.buff.stages);
      b.log.push(`Your ${STAT_NAME[sk.buff.stat]} rose!`);
    }
  }
  if (b.foeHp === 0) {
    b.over = 'win';
    b.log.push(`${e.name} is knocked out!`);
    return;
  }
  // 2. overdrive check (boss)
  const rage = 'enrage' in e ? e.enrage : undefined;
  if (rage && !b.enraged && b.foeHp < b.foeMaxHp * rage.belowPct) {
    b.enraged = true;
    addBuff(b.foeBuffs, rage.stat, rage.stages, PERMANENT);
    b.log.push(`${e.name} goes into overdrive! ${STAT_NAME[rage.stat]} up!`);
  }
  // 3. foe does what it telegraphed
  const mv: (typeof ENEMY_MOVES)[EnemyMoveId] = ENEMY_MOVES[b.intent];
  if (mv.kind === 'attack') {
    const h = strike(mv.power, e.atk * stageMult(b.foeBuffs.atk), p.def * stageMult(b.myBuffs.def), mv.weapon,
      classOf(p), b.guarding ? GUARD_MULT : 1, rand);
    p.hp = Math.max(0, p.hp - h.dmg);
    b.log.push(`${e.name}'s ${mv.name}: ${h.dmg} damage${b.guarding ? ', guarded' : ''}.${flavor(h)}`);
    if (p.hp === 0) { b.over = 'lose'; b.log.push(`You shut down...`); return; }
  } else if (mv.kind === 'buff' && 'buff' in mv) {
    addBuff(b.foeBuffs, mv.buff.stat, mv.buff.stages);
    b.log.push(`${e.name} used ${mv.name}! Its ${STAT_NAME[mv.buff.stat]} rose.`);
  } else {
    b.log.push(`${e.name} is ${mv.intent.toLowerCase()}`);
  }
  // 4. upkeep
  b.guarding = false;
  p.energy = Math.min(p.maxEnergy, p.energy + ENERGY_REGEN);
  tickBuffs(b.myBuffs);
  tickBuffs(b.foeBuffs);
  b.intent = nextIntent(b, rand);
}

export const partLabel = (id: PartId) => {
  const s = PARTS[id];
  return s.energy ? `${s.name} ${s.energy}⚡` : s.name;
};

/** Short text for the foe's next move, e.g. "Nail Volley (big)". */
export function intentLabel(b: BattleState): string {
  return ENEMY_MOVES[b.intent].intent;
}
