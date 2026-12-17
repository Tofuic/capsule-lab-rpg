import { ENEMY_MOVES } from '../src/data/enemies';
import { SKILLS, type SkillId } from '../src/data/skills';
import type { CreatureId } from '../src/data/creatures';
import { act, buy, canBuy, canUseSkill, climb, endBattle, leaveRest, leaveShop, newRun, pickPartner, rest, takeSkill, type RunState } from '../src/logic/run';

/** A simple, reasonable player: heal when low, guard big hits when hurt, else strongest affordable attack. */
export function autoTurn(s: RunState): void {
  const b = s.battle!, p = s.partner!;
  const mv = ENEMY_MOVES[b.intent];
  if (p.hp < p.maxHp * 0.35 && (s.bag.berryTonic ?? 0) > 0) return act(s, { kind: 'item', id: 'berryTonic' });
  if (p.hp < p.maxHp * 0.35 && canUseSkill(s, 'patchUp')) return act(s, { kind: 'skill', id: 'patchUp' });
  if (mv.power >= 20 || (mv.power >= 12 && p.hp < p.maxHp * 0.5)) return act(s, { kind: 'guard' });
  const atk = p.skills.filter((id) => SKILLS[id].kind === 'attack' && canUseSkill(s, id))
    .sort((x, y) => SKILLS[y].power - SKILLS[x].power);
  return act(s, { kind: 'skill', id: atk[0] as SkillId });
}

export function fight(s: RunState): 'win' | 'lose' {
  for (let i = 0; i < 60 && !s.battle!.over; i++) autoTurn(s);
  return s.battle!.over ?? 'lose';
}

/** Plays a whole climb with the auto player. Returns floor reached (1-based) and outcome. */
export function autoClimb(seed: number, id: CreatureId, useShop = true, useRest = true) {
  const s = newRun(seed);
  pickPartner(s, id);
  climb(s);
  if (fight(s) === 'lose') { endBattle(s); return { s, won: false, floor: 2 }; }
  endBattle(s);
  takeSkill(s, s.reward!.offers.find((k) => SKILLS[k].kind === 'attack') ?? s.reward!.offers[0]);
  climb(s);
  if (useShop) for (const i of [0, 1, 0]) if (canBuy(s, i)) buy(s, i);
  leaveShop(s);
  climb(s);
  if (useRest) rest(s);
  leaveRest(s);
  climb(s);
  const r = fight(s);
  endBattle(s);
  return { s, won: r === 'win', floor: 5 };
}
