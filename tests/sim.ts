import { ENEMY_MOVES } from '../src/data/enemies';
import { ITEMS, type ItemId } from '../src/data/items';
import { PARTS, type PartId, type StarterId } from '../src/data/parts';
import { effectiveness, partsOf, type TurnEvent } from '../src/logic/battle';
import { ENEMIES } from '../src/data/enemies';
import type { Room } from '../src/logic/map';
import {
  act, buy, canBuy, canInstall, canUsePart, endBattle, goTo, leaveRest, leaveShop, newRun, nextRooms, takeStarter,
  replaces, rest, takeScrap, takeLoot, takePart, type RunState,
} from '../src/logic/run';

/** A simple, reasonable player: heal when low, guard big hits when hurt, else strongest affordable attack. */
export function autoTurn(s: RunState): TurnEvent[] {
  const b = s.battle!, p = s.hero;
  const mv = ENEMY_MOVES[b.intent];
  if (p.hp < p.maxHp * 0.35 && (s.bag.repairKit ?? 0) > 0) return act(s, { kind: 'item', id: 'repairKit' });
  if (p.hp < p.maxHp * 0.35 && canUsePart(s, 'repairArm')) return act(s, { kind: 'part', id: 'repairArm' });
  if (p.energy < 3 && (s.bag.batteryPack ?? 0) > 0 && p.hp > p.maxHp * 0.5) return act(s, { kind: 'item', id: 'batteryPack' });
  if (mv.power >= 20 || (mv.power >= 12 && p.hp < p.maxHp * 0.5)) return act(s, { kind: 'guard' });
  const hit = (id: PartId) => PARTS[id].power * effectiveness(PARTS[id].weapon, ENEMIES[b.enemy].weapon);
  const atk = partsOf(p).filter((id) => PARTS[id].kind === 'attack' && canUsePart(s, id)).sort((x, y) => hit(y) - hit(x));
  return act(s, { kind: 'part', id: atk[0] as PartId });
}

/** Is this part worth fitting? Empty slots: attacks and repairs. Full slots: only for more power. */
function wants(s: RunState, id: PartId): boolean {
  if (!canInstall(s, id)) return false;
  const old = replaces(s, id), p = PARTS[id];
  if (!old) return p.kind !== 'buff';
  return p.kind === 'heal' || (p.kind === 'attack' && p.power > PARTS[old].power);
}

export function fight(s: RunState): 'win' | 'lose' {
  for (let i = 0; i < 80 && !s.battle!.over; i++) autoTurn(s);
  return s.battle!.over ?? 'lose';
}

export interface Policy {
  /** Use shops and rest pods (false = treat them as rooms to walk past). */
  useShop: boolean;
  useRest: boolean;
  /** Route choice: 'smart' rests when hurt, shops when rich; 'battle' always prefers fights. */
  route: 'smart' | 'battle';
}
export const SMART: Policy = { useShop: true, useRest: true, route: 'smart' };
export const BARE: Policy = { useShop: false, useRest: false, route: 'battle' };

function chooseRoom(s: RunState, opts: Room[], pol: Policy): Room {
  const p = s.hero;
  const score = (r: Room): number => {
    if (pol.route === 'battle') return r.kind === 'battle' ? 2 : 0;
    const hurt = p.hp < p.maxHp * 0.6;
    switch (r.kind) {
      case 'rest': return hurt ? 5 : 0;
      case 'shop': return s.scrap >= 40 ? 4 : 1;
      case 'treasure': return 3;
      case 'battle': return hurt ? 1 : 2;
      default: return 0;
    }
  };
  return [...opts].sort((a, b) => score(b) - score(a) || a.lane - b.lane)[0];
}

function shopBuys(s: RunState): void {
  // Prefer gear, then a part if room, then tonics.
  for (;;) {
    const shop = s.shop!;
    const order = shop.map((sl, i) => ({ sl, i })).filter(({ sl, i }) => canBuy(s, i) && (sl.kind === 'item' || wants(s, sl.id as PartId))).sort((a, b) => rank(a.sl) - rank(b.sl));
    if (!order.length) return;
    buy(s, order[0].i);
  }
  function rank(sl: { kind: string; id: string }) {
    if (sl.kind === 'part') return PARTS[sl.id as PartId].kind === 'attack' ? 1 : 3;
    const it = ITEMS[sl.id as ItemId];
    return it.kind === 'gear' ? 0 : it.kind === 'heal' ? 2 : 4;
  }
}

/** Plays a whole run with the auto player. Returns floor reached (1-based) and outcome. */
export function autoClimb(seed: number, id: StarterId, pol: Policy = SMART) {
  const s = newRun(seed);
  takeStarter(s, id);
  while (s.phase === 'map') {
    goTo(s, chooseRoom(s, nextRooms(s), pol).id);
    switch (s.phase) {
      case 'battle':
        if (fight(s) === 'lose') { endBattle(s); return { s, won: false, floor: s.floor + 1 }; }
        endBattle(s);
        if (s.phase === 'reward') {
          const pick = s.reward!.offers.filter((k) => wants(s, k)).sort((a, b) => PARTS[b].power - PARTS[a].power)[0];
          if (pick) takePart(s, pick); else takeScrap(s);
        }
        break;
      case 'treasure':
        takeLoot(s, s.loot!.part && wants(s, s.loot!.part) ? 'part' : 'gear');
        break;
      case 'shop':
        if (pol.useShop) shopBuys(s);
        leaveShop(s);
        break;
      case 'rest':
        if (pol.useRest) rest(s);
        leaveRest(s);
        break;
    }
  }
  return { s, won: s.phase === 'victory', floor: s.floor + 1 };
}
