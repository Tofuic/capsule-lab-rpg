import { CREATURES, ELEMENT_LABEL, type CreatureId } from '../data/creatures';
import { ENEMIES } from '../data/enemies';
import { ITEMS, type ItemId } from '../data/items';
import { MAX_SKILLS, SKILLS, SKILL_POOL, type SkillId } from '../data/skills';
import { FLOORS, FLOOR_LABEL, type Floor } from '../data/tower';
import { calcDamage, startBattle, type BattleState } from './battle';
import { nextRandom } from './rng';

export const TICK_HZ = 60;

export type Phase = 'pick' | 'map' | 'battle' | 'reward' | 'shop' | 'rest' | 'victory' | 'defeat';
export const PHASES: Phase[] = ['pick', 'map', 'battle', 'reward', 'shop', 'rest', 'victory', 'defeat'];

export interface Partner {
  id: CreatureId;
  hp: number; maxHp: number;
  mp: number; maxMp: number;
  atk: number; def: number;
  skills: SkillId[];
}

export interface ShopSlot { kind: 'item' | 'skill'; id: string; price: number; sold: boolean }
export interface Reward { chips: number; offers: SkillId[]; skipChips: number }

export interface RunState {
  tick: number;
  rng: number;
  /** Index into FLOORS of the floor you are on (0 = ground floor). */
  floor: number;
  phase: Phase;
  partner: Partner | null;
  chips: number;
  bag: Partial<Record<ItemId, number>>;
  gear: ItemId[];
  battle: BattleState | null;
  reward: Reward | null;
  shop: ShopSlot[] | null;
  rested: boolean;
  /** Short status line for the panel. */
  msg: string;
}

export function newRun(seed: number): RunState {
  return {
    tick: 0, rng: seed | 0, floor: 0, phase: 'pick', partner: null, chips: 0, bag: {}, gear: [],
    battle: null, reward: null, shop: null, rested: false,
    msg: 'Ground floor. Three capsules wait on the table. Pick a partner for the climb.',
  };
}

export const currentFloor = (s: RunState): Floor => FLOORS[s.floor];
export const nextFloor = (s: RunState): Floor | undefined => FLOORS[s.floor + 1];

function rand(s: RunState): number {
  const [v, n] = nextRandom(s.rng);
  s.rng = n;
  return v;
}

const name = (s: RunState) => (s.partner ? CREATURES[s.partner.id].name : '');

// ---------- floor 1: pick ----------
export function pickPartner(s: RunState, id: CreatureId): void {
  if (s.phase !== 'pick' || s.partner) return;
  const c = CREATURES[id];
  s.partner = { id, hp: c.hp, maxHp: c.hp, mp: c.mp, maxMp: c.mp, atk: c.atk, def: c.def, skills: [...c.skills] };
  s.phase = 'map';
  s.msg = `${c.name} (${ELEMENT_LABEL[c.element]}) hops out of its capsule and joins you!`;
}

// ---------- climbing ----------
/** Leave a cleared floor and climb to the next one. */
export function climb(s: RunState): void {
  if (s.phase !== 'map' || !nextFloor(s)) return;
  s.floor++;
  enterFloor(s);
}

export function enterFloor(s: RunState): void {
  const f = currentFloor(s);
  s.reward = null;
  s.shop = null;
  s.rested = false;
  switch (f.kind) {
    case 'pick': s.phase = 'pick'; break;
    case 'battle':
    case 'boss': beginBattle(s, f.enemy); break;
    case 'shop':
      s.phase = 'shop';
      s.shop = f.slots.map((d) => d.kind === 'item'
        ? { kind: 'item', id: d.id, price: ITEMS[d.id].price, sold: false }
        : { kind: 'skill', id: d.id, price: d.price, sold: false });
      s.msg = 'A humming vending machine. Tap a slot to buy.';
      break;
    case 'rest':
      s.phase = 'rest';
      s.msg = 'A warm rest pod glows in the corner.';
      break;
  }
}

function finishFloor(s: RunState, msg: string): void {
  s.phase = nextFloor(s) ? 'map' : 'victory';
  s.msg = msg;
}

// ---------- battle ----------
function beginBattle(s: RunState, enemy: keyof typeof ENEMIES): void {
  const p = s.partner!;
  const e = ENEMIES[enemy];
  s.phase = 'battle';
  s.battle = startBattle(enemy);
  const hit = Math.min(e.opener, p.hp - 1);
  p.hp -= hit;
  s.battle.log = [`A ${e.name} springs to life!`, `It thumps ${name(s)} for ${hit}!`];
}

function foeAttacks(s: RunState): void {
  const b = s.battle!, p = s.partner!, e = ENEMIES[b.enemy];
  const dmg = calcDamage(8, e.atk, p.def, rand(s));
  p.hp = Math.max(0, p.hp - dmg);
  b.log.push(`${e.name} swings back for ${dmg}.`);
  if (p.hp === 0) { b.over = 'lose'; b.log.push(`${name(s)} is worn out...`); }
}

export function canUseSkill(s: RunState, id: SkillId): boolean {
  return !!s.partner && !!s.battle && !s.battle.over && s.partner.skills.includes(id) && s.partner.mp >= SKILLS[id].mp;
}

export function useSkill(s: RunState, id: SkillId): void {
  if (!canUseSkill(s, id)) return;
  const b = s.battle!, p = s.partner!, sk = SKILLS[id], e = ENEMIES[b.enemy];
  b.turn++;
  b.bagOpen = false;
  p.mp -= sk.mp;
  if (sk.kind === 'heal') {
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + sk.power);
    b.log = [`${name(s)} used ${sk.name} and recovered ${p.hp - before} HP.`];
  } else {
    const dmg = calcDamage(sk.power, p.atk, e.def, rand(s));
    b.foeHp = Math.max(0, b.foeHp - dmg);
    b.log = [`${name(s)} used ${sk.name}! ${dmg} damage.`];
    if (b.foeHp === 0) {
      b.over = 'win';
      b.log.push(`The ${e.name} falls apart in one blow!`);
      return;
    }
  }
  foeAttacks(s);
}

export function itemCount(s: RunState, id: ItemId): number {
  return s.bag[id] ?? 0;
}

export function useItem(s: RunState, id: ItemId): void {
  const b = s.battle, p = s.partner, it = ITEMS[id];
  if (!b || !p || b.over || itemCount(s, id) <= 0 || it.kind === 'gear') return;
  b.turn++;
  b.bagOpen = false;
  s.bag[id] = itemCount(s, id) - 1;
  if (!s.bag[id]) delete s.bag[id];
  if (it.kind === 'heal') {
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + it.amount);
    b.log = [`Used ${it.name}. ${name(s)} recovered ${p.hp - before} HP.`];
  } else {
    const before = p.mp;
    p.mp = Math.min(p.maxMp, p.mp + it.amount);
    b.log = [`Used ${it.name}. ${name(s)} recovered ${p.mp - before} MP.`];
  }
  foeAttacks(s);
}

export function toggleBag(s: RunState): void {
  if (s.battle && !s.battle.over) s.battle.bagOpen = !s.battle.bagOpen;
}

/** Tap Continue after a battle ends. */
export function endBattle(s: RunState): void {
  const b = s.battle;
  if (!b?.over) return;
  s.battle = null;
  if (b.over === 'lose') { s.phase = 'defeat'; s.msg = `${name(s)} could not go on. The climb ends on floor ${s.floor + 1}.`; return; }
  const f = currentFloor(s);
  const chips = ENEMIES[b.enemy].chips;
  s.chips += chips;
  if (f.kind === 'battle') {
    s.phase = 'reward';
    s.reward = { chips, offers: rollOffers(s, f.skillOffers), skipChips: f.skipChips };
    s.msg = `You found ${chips} chips in the dummy's stuffing, and a skill disc case!`;
  } else {
    finishFloor(s, `The ${ENEMIES[b.enemy].name} is down. You reached the top!`);
  }
}

/** Random distinct skills from the pool that the partner does not know yet. */
export function rollOffers(s: RunState, n: number): SkillId[] {
  const pool = SKILL_POOL.filter((id) => !s.partner?.skills.includes(id));
  const out: SkillId[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
  return out;
}

export function canLearn(s: RunState, id: SkillId): boolean {
  return !!s.partner && !s.partner.skills.includes(id) && s.partner.skills.length < MAX_SKILLS;
}

// ---------- reward ----------
export function takeSkill(s: RunState, id: SkillId): void {
  if (s.phase !== 'reward' || !s.reward?.offers.includes(id) || !canLearn(s, id)) return;
  s.partner!.skills.push(id);
  s.reward = null;
  finishFloor(s, `${name(s)} learned ${SKILLS[id].name}!`);
}

export function takeChips(s: RunState): void {
  if (s.phase !== 'reward' || !s.reward) return;
  const n = s.reward.skipChips;
  s.chips += n;
  s.reward = null;
  finishFloor(s, `You pocketed ${n} more chips instead.`);
}

// ---------- shop ----------
export function slotLabel(slot: ShopSlot): string {
  return slot.kind === 'item' ? ITEMS[slot.id as ItemId].name : SKILLS[slot.id as SkillId].name;
}

export function canBuy(s: RunState, i: number): boolean {
  const slot = s.shop?.[i];
  if (!slot || slot.sold || s.chips < slot.price || s.phase !== 'shop') return false;
  return slot.kind === 'item' || canLearn(s, slot.id as SkillId);
}

export function buy(s: RunState, i: number): void {
  if (!canBuy(s, i)) return;
  const slot = s.shop![i], p = s.partner!;
  s.chips -= slot.price;
  slot.sold = true;
  if (slot.kind === 'skill') {
    p.skills.push(slot.id as SkillId);
    s.msg = `Clunk! ${name(s)} learned ${SKILLS[slot.id as SkillId].name}.`;
    return;
  }
  const id = slot.id as ItemId, it = ITEMS[id];
  if (it.kind === 'gear') {
    s.gear.push(id);
    if (it.stat === 'def') p.def += it.amount; else p.atk += it.amount;
    s.msg = `Clunk! ${name(s)} wears the ${it.name}. ${it.desc}`;
  } else {
    s.bag[id] = itemCount(s, id) + 1;
    s.msg = `Clunk! ${it.name} dropped into your bag.`;
  }
}

export function leaveShop(s: RunState): void {
  if (s.phase === 'shop') finishFloor(s, 'You step away from the vending machine.');
}

// ---------- rest ----------
export function rest(s: RunState): void {
  const f = currentFloor(s);
  if (s.phase !== 'rest' || s.rested || f.kind !== 'rest' || !s.partner) return;
  const p = s.partner;
  const hp = Math.min(p.maxHp - p.hp, Math.ceil(p.maxHp * f.hpPct));
  const mp = Math.min(p.maxMp - p.mp, Math.ceil(p.maxMp * f.mpPct));
  p.hp += hp;
  p.mp += mp;
  s.rested = true;
  s.msg = `${name(s)} naps in the pod. +${hp} HP, +${mp} MP.`;
}

export function leaveRest(s: RunState): void {
  if (s.phase === 'rest') finishFloor(s, s.rested ? 'Fully rested. Onward!' : 'You skip the pod and head on.');
}

export function floorTitle(i: number): string {
  const f = FLOORS[i];
  return `Floor ${i + 1} · ${FLOOR_LABEL[f.kind]}`;
}

/** One fixed-timestep update (1/60 s). Only drives animation timing. */
export function update(s: RunState): void {
  s.tick++;
}
