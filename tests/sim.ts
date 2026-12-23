import { ENEMY_MOVES } from '../src/data/enemies';
import { ITEMS, type ItemId } from '../src/data/items';
import { SKILLS, type SkillId } from '../src/data/skills';
import type { CreatureId } from '../src/data/creatures';
import type { TurnEvent } from '../src/logic/battle';
import type { Room } from '../src/logic/map';
import {
  act, buy, canBuy, canLearn, canTakeLoot, canUseSkill, endBattle, goTo, leaveRest, leaveShop, newRun, nextRooms, pickPartner,
  rest, takeChips, takeLoot, takeSkill, type RunState,
} from '../src/logic/run';

/** A simple, reasonable player: heal when low, guard big hits when hurt, else strongest affordable attack. */
export function autoTurn(s: RunState): TurnEvent[] {
  const b = s.battle!, p = s.partner!;
  const mv = ENEMY_MOVES[b.intent];
  if (p.hp < p.maxHp * 0.35 && (s.bag.berryTonic ?? 0) > 0) return act(s, { kind: 'item', id: 'berryTonic' });
  if (p.hp < p.maxHp * 0.35 && canUseSkill(s, 'patchUp')) return act(s, { kind: 'skill', id: 'patchUp' });
  if (p.mp < 3 && (s.bag.fizzDrop ?? 0) > 0 && p.hp > p.maxHp * 0.5) return act(s, { kind: 'item', id: 'fizzDrop' });
  if (mv.power >= 20 || (mv.power >= 12 && p.hp < p.maxHp * 0.5)) return act(s, { kind: 'guard' });
  const atk = p.skills.filter((id) => SKILLS[id].kind === 'attack' && canUseSkill(s, id))
    .sort((x, y) => SKILLS[y].power - SKILLS[x].power);
  return act(s, { kind: 'skill', id: atk[0] as SkillId });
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
  const p = s.partner!;
  const score = (r: Room): number => {
    if (pol.route === 'battle') return r.kind === 'battle' ? 2 : 0;
    const hurt = p.hp < p.maxHp * 0.6;
    switch (r.kind) {
      case 'rest': return hurt ? 5 : 0;
      case 'shop': return s.chips >= 40 ? 4 : 1;
      case 'treasure': return 3;
      case 'battle': return hurt ? 1 : 2;
      default: return 0;
    }
  };
  return [...opts].sort((a, b) => score(b) - score(a) || a.lane - b.lane)[0];
}

function shopBuys(s: RunState): void {
  // Prefer gear, then a skill if room, then tonics.
  for (;;) {
    const shop = s.shop!;
    const order = shop.map((sl, i) => ({ sl, i })).filter(({ i }) => canBuy(s, i)).sort((a, b) => rank(a.sl) - rank(b.sl));
    if (!order.length) return;
    buy(s, order[0].i);
  }
  function rank(sl: { kind: string; id: string }) {
    if (sl.kind === 'skill') return SKILLS[sl.id as SkillId].kind === 'attack' ? 1 : 3;
    const it = ITEMS[sl.id as ItemId];
    return it.kind === 'gear' ? 0 : it.kind === 'heal' ? 2 : 4;
  }
}

/** Plays a whole climb with the auto player. Returns floor reached (1-based) and outcome. */
export function autoClimb(seed: number, id: CreatureId, pol: Policy = SMART) {
  const s = newRun(seed);
  pickPartner(s, id);
  while (s.phase === 'map') {
    goTo(s, chooseRoom(s, nextRooms(s), pol).id);
    switch (s.phase) {
      case 'battle':
        if (fight(s) === 'lose') { endBattle(s); return { s, won: false, floor: s.floor + 1 }; }
        endBattle(s);
        if (s.phase === 'reward') {
          const pick = s.reward!.offers.filter((k) => canLearn(s, k)).sort((a, b) => SKILLS[b].power - SKILLS[a].power)
            .find((k) => SKILLS[k].kind === 'attack' || SKILLS[k].kind === 'heal');
          if (pick) takeSkill(s, pick); else takeChips(s);
        }
        break;
      case 'treasure':
        takeLoot(s, canTakeLoot(s, 'skill') && SKILLS[s.loot!.skill!].kind === 'attack' ? 'skill' : 'gear');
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
