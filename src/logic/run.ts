import { HERO_BASE, SLOT_LABEL } from '../data/hero';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { ITEMS, type Item, type ItemId } from '../data/items';
import { PARTS, PART_POOL, STARTERS, type PartId, type StarterId } from '../data/parts';
import { BATTLE_REWARD, BOSS, ENEMY_TIERS, LEVEL_UP, REST, ROOM_LABEL, SHOP, TOWER, TREASURE, floorLabel } from '../data/tower';
import { canAct, startBattle, takeTurn, type Action, type BattleState, type Hero, type TurnEvent } from './battle';
import { generateMap, type Room } from './map';
import { nextRandom } from './rng';

export const TICK_HZ = 60;

export type Phase = 'pick' | 'map' | 'battle' | 'reward' | 'treasure' | 'shop' | 'rest' | 'victory' | 'defeat';
export const PHASES: Phase[] = ['pick', 'map', 'battle', 'reward', 'treasure', 'shop', 'rest', 'victory', 'defeat'];

export type { Hero };

export interface ShopSlot { kind: 'item' | 'part'; id: string; price: number; sold: boolean }
export interface Reward { scrap: number; offers: PartId[]; skipScrap: number }
/** Storage room contents: take exactly one. part is null when nothing new is left. */
export interface Loot { part: PartId | null; gear: ItemId; scrap: number }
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
  /** Hero level; +1 per battle won. */
  level: number;
  phase: Phase;
  hero: Hero;
  scrap: number;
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
    phase: 'pick',
    hero: { hp: HERO_BASE.hp, maxHp: HERO_BASE.hp, energy: HERO_BASE.energy, maxEnergy: HERO_BASE.energy, atk: HERO_BASE.atk, def: HERO_BASE.def,
      slots: { right: null, left: null, back: null, frame: null } },
    scrap: 0, bag: {}, gear: [],
    battle: null, reward: null, loot: null, shop: null, rested: false,
    msg: 'You wake up on a workbench deep underground, in a body made of tin. Three spare arms lie within reach.',
  };
}

export const currentRoom = (s: RunState): Room => s.map[s.room];
/** Rooms you can move on to from here. */
export const nextRooms = (s: RunState): Room[] => currentRoom(s).next.map((id) => s.map[id]);

export function rand(s: RunState): number {
  const [v, n] = nextRandom(s.rng);
  s.rng = n;
  return v;
}

// ---------- parts ----------
/** Fits a part to its slot. Whatever was there before is thrown away. Returns the status line. */
function fitPart(s: RunState, id: PartId): string {
  const slot = PARTS[id].slot;
  if (!slot) return '';
  const old = s.hero.slots[slot];
  s.hero.slots[slot] = id;
  return `${PARTS[id].name} fitted to your ${SLOT_LABEL[slot].toLowerCase()}${old ? `, replacing the ${PARTS[old].name}` : ''}.`;
}

/** The part that fitting this one would push out, if any. */
export function replaces(s: RunState, id: PartId): PartId | null {
  const slot = PARTS[id].slot;
  return slot && s.hero.slots[slot] !== id ? s.hero.slots[slot] : null;
}

/** Any part you are not already wearing can be fitted; a full slot swaps. */
export function canInstall(s: RunState, id: PartId): boolean {
  const slot = PARTS[id].slot;
  return !!slot && s.hero.slots[slot] !== id;
}

// ---------- bottom floor: wake up ----------
export function takeStarter(s: RunState, id: StarterId): void {
  if (s.phase !== 'pick' || !STARTERS.includes(id)) return;
  s.msg = `${fitPart(s, id)} It clicks in as if it was always yours.`;
  s.phase = 'map';
}

// ---------- climbing ----------
/** Leave a cleared room and climb to one of the linked rooms on the floor above. */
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
      const parts = PART_POOL.filter((id) => canInstall(s, id));
      const gear = pickOne(s, SHOP.gear);
      s.shop = [
        ...SHOP.supplies.map((id): ShopSlot => ({ kind: 'item', id, price: ITEMS[id].price, sold: false })),
        { kind: 'item', id: gear, price: ITEMS[gear].price, sold: false },
        ...(parts.length ? [{ kind: 'part', id: pickOne(s, parts), price: SHOP.partPrice, sold: false } as ShopSlot] : []),
      ];
      s.msg = 'The parts shop is open.';
      break;
    }
    case 'rest':
      s.phase = 'rest';
      s.msg = finalPit(s) ? 'The last repair bay before the surface. Full repair, full charge.' : 'A repair bay with a welder, a charger and a friendly mechanic.';
      break;
    case 'treasure': {
      s.phase = 'treasure';
      const parts = PART_POOL.filter((id) => canInstall(s, id));
      s.loot = { part: parts.length ? pickOne(s, parts) : null, gear: pickOne(s, TREASURE.gear), scrap: TREASURE.scrap };
      s.msg = 'Carry one thing out.';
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

export function canUsePart(s: RunState, id: PartId): boolean {
  return canAct(s.battle, s.hero, { kind: 'part', id }, s.bag);
}

/** Plays one battle turn and returns what happened (empty if the action is not allowed). */
export function act(s: RunState, a: Action): TurnEvent[] {
  if (s.phase !== 'battle' || !canAct(s.battle, s.hero, a, s.bag)) return [];
  if (a.kind === 'item') {
    s.bag[a.id] = itemCount(s, a.id) - 1;
    if (!s.bag[a.id]) delete s.bag[a.id];
  }
  return takeTurn(s.battle!, s.hero, a, () => rand(s));
}

export const usePart = (s: RunState, id: PartId) => act(s, { kind: 'part', id });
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
  if (b.over === 'lose') { s.phase = 'defeat'; s.msg = s.floor === TOWER.floors - 1 ? 'Your light goes out at the exit, one door from daylight.' : `Your light goes out on ${floorLabel(s.floor)}.`; return; }
  const rm = currentRoom(s);
  const scrap = ENEMIES[b.enemy].scrap;
  s.scrap += scrap;
  if (rm.kind === 'battle') {
    levelUp(s);
    s.phase = 'reward';
    s.reward = { scrap, offers: rollOffers(s, BATTLE_REWARD.partOffers), skipScrap: BATTLE_REWARD.skipScrap };
    s.msg = `+${scrap} scrap, and you are now Lv ${s.level}.`;
  } else {
    finishRoom(s, `${ENEMIES[b.enemy].name} is down. The exit gate rolls open, and you step out into daylight!`);
  }
}

/** Random distinct parts from the pool that are not already fitted. */
export function rollOffers(s: RunState, n: number): PartId[] {
  const pool = PART_POOL.filter((id) => canInstall(s, id));
  const out: PartId[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
  return out;
}

/** +1 level: raises max HP/battery (and repairs/recharges that much), ATK and DEF. */
export function levelUp(s: RunState): void {
  const p = s.hero;
  s.level++;
  p.maxHp += LEVEL_UP.hp; p.hp += LEVEL_UP.hp;
  p.maxEnergy += LEVEL_UP.energy; p.energy += LEVEL_UP.energy;
  p.atk += LEVEL_UP.atk; p.def += LEVEL_UP.def;
}

// ---------- reward ----------
export function takePart(s: RunState, id: PartId): void {
  if (s.phase !== 'reward' || !s.reward?.offers.includes(id) || !canInstall(s, id)) return;
  s.reward = null;
  finishRoom(s, fitPart(s, id));
}

export function takeScrap(s: RunState): void {
  if (s.phase !== 'reward' || !s.reward) return;
  const n = s.reward.skipScrap;
  s.scrap += n;
  s.reward = null;
  finishRoom(s, `You hauled off ${n} more scrap instead.`);
}

// ---------- treasure ----------
export function canTakeLoot(s: RunState, pick: LootPick): boolean {
  if (s.phase !== 'treasure' || !s.loot) return false;
  return pick !== 'part' || (!!s.loot.part && canInstall(s, s.loot.part));
}

/** What a salvage stop offers, in display order. */
export const lootPicks = (s: RunState): LootPick[] => (['part', 'gear', 'scrap'] as const).filter((k) => canTakeLoot(s, k));

export function takeLoot(s: RunState, pick: LootPick): void {
  if (!canTakeLoot(s, pick)) return;
  const l = s.loot!;
  s.loot = null;
  if (pick === 'part') finishRoom(s, fitPart(s, l.part!));
  else if (pick === 'gear') { fitGear(s, l.gear); finishRoom(s, `${ITEMS[l.gear].name} fitted. ${ITEMS[l.gear].desc}`); }
  else { s.scrap += l.scrap; finishRoom(s, `You load ${l.scrap} scrap onto the cart.`); }
}

function fitGear(s: RunState, id: ItemId): void {
  const it: Item = ITEMS[id], p = s.hero;
  s.gear.push(id);
  if (it.stat === 'def') p.def += it.amount; else p.atk += it.amount;
}

// ---------- shop ----------
export function slotLabel(slot: ShopSlot): string {
  return slot.kind === 'item' ? ITEMS[slot.id as ItemId].name : PARTS[slot.id as PartId].name;
}

export function canBuy(s: RunState, i: number): boolean {
  const slot = s.shop?.[i];
  if (!slot || slot.sold || s.scrap < slot.price || s.phase !== 'shop') return false;
  return slot.kind === 'item' || canInstall(s, slot.id as PartId);
}

export function buy(s: RunState, i: number): void {
  if (!canBuy(s, i)) return;
  const slot = s.shop![i];
  s.scrap -= slot.price;
  slot.sold = true;
  if (slot.kind === 'part') {
    s.msg = `Clunk! ${fitPart(s, slot.id as PartId)}`;
    return;
  }
  const id = slot.id as ItemId, it = ITEMS[id];
  if (it.kind === 'gear') {
    fitGear(s, id);
    s.msg = `Clunk! ${it.name} fitted. ${it.desc}`;
  } else {
    s.bag[id] = itemCount(s, id) + 1;
    s.msg = `Clunk! ${it.name} goes into your toolbox.`;
  }
}

export function leaveShop(s: RunState): void {
  if (s.phase === 'shop') finishRoom(s, 'You roll out of the parts shop.');
}

// ---------- rest ----------
/** The fixed repair bay just before the boss repairs fully; the others repair part. */
export const finalPit = (s: RunState) => s.floor in TOWER.fixed;

export function rest(s: RunState): void {
  if (s.phase !== 'rest' || s.rested || currentRoom(s).kind !== 'rest') return;
  const p = s.hero, f = finalPit(s) ? REST.final : REST.map;
  const hp = Math.min(p.maxHp - p.hp, Math.ceil(p.maxHp * f.hpPct));
  const energy = Math.min(p.maxEnergy - p.energy, Math.ceil(p.maxEnergy * f.energyPct));
  p.hp += hp;
  p.energy += energy;
  s.rested = true;
  s.msg = `Welded and charged. +${hp} HP, +${energy}⚡.`;
}

export function leaveRest(s: RunState): void {
  if (s.phase === 'rest') finishRoom(s, s.rested ? 'Repairs done. Upward!' : 'You skip the repairs and head for the stairs.');
}

export function roomTitle(rm: Room): string {
  return `${floorLabel(rm.floor)} · ${ROOM_LABEL[rm.kind]}`;
}

/** One fixed-timestep update (1/60 s). Only drives animation timing. */
export function update(s: RunState): void {
  s.tick++;
}
