import { ENEMIES, ENEMY_MOVES } from '../data/enemies';
import { WEAPON_LABEL } from '../data/hero';
import { LINES, type LineId } from '../data/narrator';
import { PARTS } from '../data/parts';
import { TOWER, floorLabel } from '../data/tower';
import { classOf, effectiveness } from './battle';
import { currentRoom, finalPit, replaces, type RunState } from './run';

/** Below these fractions Ohm starts to worry. */
const LOW_HP = 0.35, HURT_ON_MAP = 0.5;
const BIG_HIT = 12;

/** Which kind of line fits the moment. Most urgent first. */
export function lineFor(s: RunState): LineId {
  const p = s.hero, hp = p.hp / p.maxHp;
  switch (s.phase) {
    case 'pick': return 'wake';
    case 'map': {
      if (s.floor === 0) return 'mapFirst';
      if (currentRoom(s).next.some((id) => s.map[id].kind === 'boss')) return 'mapFinal';
      if (hp < HURT_ON_MAP) return 'mapHurt';
      return s.scrap >= 100 ? 'mapRich' : 'map';
    }
    case 'battle': {
      const b = s.battle!, foe = ENEMIES[b.enemy], mv = ENEMY_MOVES[b.intent];
      if (b.over) return b.over === 'win' ? 'won' : 'lost';
      if (b.turn === 0) {
        if (currentRoom(s).kind === 'boss') return 'meetBoss';
        const eff = effectiveness(classOf(p), foe.weapon);
        return eff > 1 ? 'meetStrong' : eff < 1 ? 'meetWeak' : 'meetEven';
      }
      if (mv.kind === 'wind') return 'winding';
      if (mv.power >= BIG_HIT) return 'bigHit';
      if (hp < LOW_HP) return 'hurt';
      if (b.foeHp <= b.foeMaxHp * 0.2) return 'winning';
      if (p.energy < 3) return 'empty';
      if (mv.kind === 'buff') return 'foeBuff';
      return b.enraged ? 'overdrive' : 'battle';
    }
    case 'reward': return s.reward?.offers.some((id) => replaces(s, id)) ? 'rewardSwap' : 'reward';
    case 'treasure': return 'treasure';
    case 'shop': return s.shop?.some((x) => !x.sold && x.price <= s.scrap) ? 'shop' : 'shopPoor';
    case 'rest': return s.rested ? 'rested' : finalPit(s) ? 'restFinal' : 'rest';
    case 'victory': return 'victory';
    case 'defeat': return 'defeat';
  }
}

/**
 * What Ohm says right now. A pure function of the run: it never draws from the run's random stream,
 * so narration cannot change a fight, and a reloaded save shows the same line.
 */
export function narrate(s: RunState): string {
  const lines: string[] = LINES[lineFor(s)];
  const line = lines[(s.room * 7 + s.level + (s.battle?.turn ?? 0)) % lines.length];
  const foe = s.battle && ENEMIES[s.battle.enemy], right = s.hero.slots.right;
  const left = TOWER.floors - 1 - s.floor;
  return line
    .replace('{floor}', floorLabel(s.floor))
    .replace('{left}', `${left} ${left === 1 ? 'floor' : 'floors'}`)
    .replace('{foe}', foe?.name ?? '')
    .replace('{foeClass}', foe?.weapon ? WEAPON_LABEL[foe.weapon] : 'Unknown')
    .replace('{part}', right ? PARTS[right].name : 'fist');
}
