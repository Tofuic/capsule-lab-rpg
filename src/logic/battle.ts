import { BEATS, CREATURES, MOVES, type CreatureId, type MoveId, type Move } from '../data/creatures';
import { nextRandom } from './rng';

export interface Fighter { id: CreatureId; hp: number; maxHp: number }
export type BattleResult = 'win' | 'lose' | 'run';
export interface BattleState {
  player: Fighter; foe: Fighter; log: string[]; over: BattleResult | null; rng: number; turn: number;
}

const fighter = (id: CreatureId): Fighter => ({ id, hp: CREATURES[id].hp, maxHp: CREATURES[id].hp });

export function startBattle(player: CreatureId, foe: CreatureId, seed: number): BattleState {
  return { player: fighter(player), foe: fighter(foe), log: [`Rook sent out ${CREATURES[foe].name}!`], over: null, rng: seed | 0, turn: 0 };
}

export function effectiveness(move: Move, defender: CreatureId): number {
  if (!move.element) return 1;
  const d = CREATURES[defender].element;
  if (BEATS[move.element] === d) return 1.5;
  if (BEATS[d] === move.element) return 0.67;
  return 1;
}

/** roll in [0,1) maps to an 85%..100% damage spread. */
export function damage(attacker: CreatureId, defender: CreatureId, moveId: MoveId, roll: number): number {
  const move = MOVES[moveId];
  const a = CREATURES[attacker], d = CREATURES[defender];
  const base = (move.power * a.atk) / d.def;
  return Math.max(1, Math.floor((base * effectiveness(move, defender) * (0.85 + roll * 0.15)) / 1.2));
}

function strike(b: BattleState, from: Fighter, to: Fighter, moveId: MoveId, who: string): void {
  const [roll, rng] = nextRandom(b.rng);
  b.rng = rng;
  const dmg = damage(from.id, to.id, moveId, roll);
  to.hp = Math.max(0, to.hp - dmg);
  const eff = effectiveness(MOVES[moveId], to.id);
  const note = eff > 1 ? ' It hit hard!' : eff < 1 ? ' Not very strong...' : '';
  b.log.push(`${who}${CREATURES[from.id].name} used ${MOVES[moveId].name}!${note}`);
}

/** Foe AI: always uses its element move (last in list). */
export function foeMove(id: CreatureId): MoveId {
  const m = CREATURES[id].moves;
  return m[m.length - 1];
}

export function playerTurn(b: BattleState, moveId: MoveId): void {
  if (b.over) return;
  b.turn++;
  b.log = [];
  strike(b, b.player, b.foe, moveId, '');
  if (b.foe.hp === 0) { b.over = 'win'; b.log.push(`Rook's ${CREATURES[b.foe.id].name} fainted. You win!`); return; }
  strike(b, b.foe, b.player, foeMove(b.foe.id), "Rook's ");
  if (b.player.hp === 0) { b.over = 'lose'; b.log.push(`${CREATURES[b.player.id].name} fainted. You lost...`); }
}

export function runAway(b: BattleState): void {
  if (b.over) return;
  b.over = 'run';
  b.log = ['You got away safely.'];
}
