import { CREATURES, ELEMENT_LABEL, type CreatureId } from '../data/creatures';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { ITEMS, type Item, type ItemId } from '../data/items';
import { MAX_SKILLS, SKILLS, SKILL_POOL, type SkillId } from '../data/skills';
import { BATTLE_REWARD, BOSS, ENEMY_TIERS, LEVEL_UP, REST, ROOM_LABEL, SHOP, TOWER, TREASURE } from '../data/tower';
import { canAct, startBattle, takeTurn, type Action, type BattleState, type Partner, type TurnEvent } from './battle';
import { generateMap, type Room } from './map';
import { nextRandom } from './rng';

export const TICK_HZ = 60;

export type Phase = 'pick' | 'map' | 'battle' | 'reward' | 'treasure' | 'shop' | 'rest' | 'victory' | 'defeat';
export const PHASES: Phase[] = ['pick', 'map', 'battle', 'reward', 'treasure', 'shop', 'rest', 'victory', 'defeat'];

export type { Partner };

export interface ShopSlot { kind: 'item' | 'skill'; id: string; price: number; sold: boolean }
export interface Reward { chips: number; offers: SkillId[]; skipChips: number }
/** Treasure crate contents: take exactly one. skill is null when nothing is learnable. */
export interface Loot { skill: SkillId | null; gear: ItemId; chips: number }
export type LootPick = keyof Loot;

export interface RunState {
  tick: number;
  rng: number;
  /** Generated tower for this run (from the seed). */
  map: Room[];
  /** Id of the room you are in. */
  room: number;
  /** Floor of that room, 0-based (kept in sync with room for display). */
  floor: number;
  /** Partner level; +1 per battle won. */
  level: number;
  phase: Phase;
  partner: Partner | null;
  chips: number;
  bag: Partial<Record<ItemId, number>>;
  gear: ItemId[];
  battle: BattleState | null;
  reward: Reward | null;
  loot: Loot | null;
  shop: ShopSlot[] | null;
  rested: boolean;
  /** Short status line for the panel. */
  msg: string;
}

export function newRun(seed: number): RunState {
  return {
    tick: 0, rng: seed | 0, map: generateMap(seed | 0), room: 0, floor: 0, level: 1,
    phase: 'pick', partner: null, chips: 0, bag: {}, gear: [],
    battle: null, reward: null, loot: null, shop: null, rested: false,
    msg: 'Ground floor. Three capsules wait on the table. Pick a partner for the climb.',
  };
}

export const currentRoom = (s: RunState): Room => s.map[s.room];
/** Rooms you can climb to from here. */
export const nextRooms = (s: RunState): Room[] => currentRoom(s).next.map((id) => s.map[id]);

export function rand(s: RunState): number {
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
/** Leave a cleared room and climb to one of the linked rooms above. */
export function goTo(s: RunState, id: number): void {
  if (s.phase !== 'map' || !currentRoom(s).next.includes(id)) return;
  s.room = id;
  s.floor = s.map[id].floor;
  enterRoom(s);
}

/** Foe pool for a floor. */
export function enemiesFor(floor: number, boss: boolean): EnemyId[] {
  if (boss) return BOSS;
  return (ENEMY_TIERS.find((t) => floor <= t.upTo) ?? ENEMY_TIERS[ENEMY_TIERS.length - 1]).enemies;
}

const pickOne = <T>(s: RunState, xs: T[]): T => xs[Math.floor(rand(s) * xs.length)];

export function enterRoom(s: RunState): void {
  const rm = currentRoom(s);
  s.reward = null;
  s.loot = null;
  s.shop = null;
  s.rested = false;
  switch (rm.kind) {
    case 'pick': s.phase = 'pick'; break;
    case 'battle':
    case 'boss': beginBattle(s, pickOne(s, enemiesFor(rm.floor, rm.kind === 'boss'))); break;
    case 'shop': {
      s.phase = 'shop';
      const skills = SKILL_POOL.filter((id) => learnable(s, id));
      const gear = pickOne(s, SHOP.gear);
      s.shop = [
        ...SHOP.drinks.map((id): ShopSlot => ({ kind: 'item', id, price: ITEMS[id].price, sold: false })),
        { kind: 'item', id: gear, price: ITEMS[gear].price, sold: false },
        ...(skills.length ? [{ kind: 'skill', id: pickOne(s, skills), price: SHOP.skillPrice, sold: false } as ShopSlot] : []),
      ];
      s.msg = 'A humming vending machine. Tap a slot to buy.';
      break;
    }
    case 'rest':
      s.phase = 'rest';
      s.msg = summitPod(s) ? 'The summit rest pod hums. One last full recharge before the roof.' : 'A small rest pod glows in the corner.';
      break;
    case 'treasure': {
      s.phase = 'treasure';
      const skills = SKILL_POOL.filter((id) => canLearn(s, id));
      s.loot = { skill: skills.length ? pickOne(s, skills) : null, gear: pickOne(s, TREASURE.gear), chips: TREASURE.chips };
      s.msg = 'A supply crate! You can carry one thing out.';
      break;
    }
  }
}

function finishRoom(s: RunState, msg: string): void {
  s.phase = currentRoom(s).next.length ? 'map' : 'victory';
  s.msg = msg;
}

// ---------- battle ----------
function beginBattle(s: RunState, enemy: EnemyId): void {
  s.phase = 'battle';
  s.battle = startBattle(enemy, () => rand(s));
}

export function canUseSkill(s: RunState, id: SkillId): boolean {
  return canAct(s.battle, s.partner, { kind: 'skill', id }, s.bag);
}

/** Plays one battle turn and returns what happened (empty if the action is not allowed). */
export function act(s: RunState, a: Action): TurnEvent[] {
  if (s.phase !== 'battle' || !canAct(s.battle, s.partner, a, s.bag)) return [];
  if (a.kind === 'item') {
    s.bag[a.id] = itemCount(s, a.id) - 1;
    if (!s.bag[a.id]) delete s.bag[a.id];
  }
  return takeTurn(s.battle!, s.partner!, a, () => rand(s));
}

export const useSkill = (s: RunState, id: SkillId) => act(s, { kind: 'skill', id });
export const useItem = (s: RunState, id: ItemId) => act(s, { kind: 'item', id });
export const guard = (s: RunState) => act(s, { kind: 'guard' });

export function itemCount(s: RunState, id: ItemId): number {
  return s.bag[id] ?? 0;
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
  const rm = currentRoom(s);
  const chips = ENEMIES[b.enemy].chips;
  s.chips += chips;
  if (rm.kind === 'battle') {
    levelUp(s);
    s.phase = 'reward';
    s.reward = { chips, offers: rollOffers(s, BATTLE_REWARD.skillOffers), skipChips: BATTLE_REWARD.skipChips };
    s.msg = `The ${ENEMIES[b.enemy].name} dropped ${chips} chips and a skill disc case! ${name(s)} grew to Lv ${s.level}.`;
  } else {
    finishRoom(s, `The ${ENEMIES[b.enemy].name} is down. You reached the top!`);
  }
}

/** Random distinct skills from the pool that the partner does not know yet. */
export function rollOffers(s: RunState, n: number): SkillId[] {
  const pool = SKILL_POOL.filter((id) => learnable(s, id));
  const out: SkillId[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
  return out;
}

/** Partner does not know it yet and, for a signature skill, is the right partner. */
export function learnable(s: RunState, id: SkillId): boolean {
  const only = (SKILLS[id] as { only?: string }).only;
  return !!s.partner && !s.partner.skills.includes(id) && (!only || only === s.partner.id);
}

export function canLearn(s: RunState, id: SkillId): boolean {
  return learnable(s, id) && s.partner!.skills.length < MAX_SKILLS;
}

/** +1 level: raises max HP/MP (and heals that much), ATK and DEF. */
export function levelUp(s: RunState): void {
  const p = s.partner;
  if (!p) return;
  s.level++;
  p.maxHp += LEVEL_UP.hp; p.hp += LEVEL_UP.hp;
  p.maxMp += LEVEL_UP.mp; p.mp += LEVEL_UP.mp;
  p.atk += LEVEL_UP.atk; p.def += LEVEL_UP.def;
}

// ---------- reward ----------
export function takeSkill(s: RunState, id: SkillId): void {
  if (s.phase !== 'reward' || !s.reward?.offers.includes(id) || !canLearn(s, id)) return;
  s.partner!.skills.push(id);
  s.reward = null;
  finishRoom(s, `${name(s)} learned ${SKILLS[id].name}!`);
}

export function takeChips(s: RunState): void {
  if (s.phase !== 'reward' || !s.reward) return;
  const n = s.reward.skipChips;
  s.chips += n;
  s.reward = null;
  finishRoom(s, `You pocketed ${n} more chips instead.`);
}

// ---------- treasure ----------
export function canTakeLoot(s: RunState, pick: LootPick): boolean {
  if (s.phase !== 'treasure' || !s.loot) return false;
  return pick !== 'skill' || (!!s.loot.skill && canLearn(s, s.loot.skill));
}

export function takeLoot(s: RunState, pick: LootPick): void {
  if (!canTakeLoot(s, pick)) return;
  const l = s.loot!;
  s.loot = null;
  if (pick === 'skill') { s.partner!.skills.push(l.skill!); finishRoom(s, `${name(s)} learned ${SKILLS[l.skill!].name}!`); }
  else if (pick === 'gear') { wearGear(s, l.gear); finishRoom(s, `${name(s)} wears the ${ITEMS[l.gear].name}. ${ITEMS[l.gear].desc}`); }
  else { s.chips += l.chips; finishRoom(s, `You stuff ${l.chips} chips into your pockets.`); }
}

function wearGear(s: RunState, id: ItemId): void {
  const it: Item = ITEMS[id], p = s.partner!;
  s.gear.push(id);
  if (it.stat === 'def') p.def += it.amount; else p.atk += it.amount;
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
    wearGear(s, id);
    s.msg = `Clunk! ${name(s)} wears the ${it.name}. ${it.desc}`;
  } else {
    s.bag[id] = itemCount(s, id) + 1;
    s.msg = `Clunk! ${it.name} dropped into your bag.`;
  }
}

export function leaveShop(s: RunState): void {
  if (s.phase === 'shop') finishRoom(s, 'You step away from the vending machine.');
}

// ---------- rest ----------
/** The fixed pod just below the boss heals fully; map pods heal part. */
export const summitPod = (s: RunState) => s.floor in TOWER.fixed;

export function rest(s: RunState): void {
  if (s.phase !== 'rest' || s.rested || currentRoom(s).kind !== 'rest' || !s.partner) return;
  const p = s.partner, f = summitPod(s) ? REST.summit : REST.map;
  const hp = Math.min(p.maxHp - p.hp, Math.ceil(p.maxHp * f.hpPct));
  const mp = Math.min(p.maxMp - p.mp, Math.ceil(p.maxMp * f.mpPct));
  p.hp += hp;
  p.mp += mp;
  s.rested = true;
  s.msg = `${name(s)} naps in the pod. +${hp} HP, +${mp} MP.`;
}

export function leaveRest(s: RunState): void {
  if (s.phase === 'rest') finishRoom(s, s.rested ? 'Rested up. Onward!' : 'You skip the pod and head on.');
}

export function roomTitle(rm: Room): string {
  return `F${rm.floor + 1} · ${ROOM_LABEL[rm.kind]}`;
}

/** One fixed-timestep update (1/60 s). Only drives animation timing. */
export function update(s: RunState): void {
  s.tick++;
}
