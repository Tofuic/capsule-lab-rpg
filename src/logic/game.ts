import { CREATURES, ELEMENT_LABEL, counterOf, type CreatureId } from '../data/creatures';
import { ROOM, tileAt } from '../data/room';
import { startBattle, type BattleState } from './battle';

export const TICK_HZ = 60;
export const STEP_TICKS = 9; // ticks to walk one tile

export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Pt { x: number; y: number }
export type Choice = { kind: 'pickStarter'; id: CreatureId } | { kind: 'battle' };
export interface Dialog { lines: string[]; index: number; choice?: Choice }
export type Target = { kind: 'capsule'; slot: number } | { kind: 'rival' };

export interface Player { x: number; y: number; from: Pt; t: number; moving: boolean; path: Pt[]; facing: Dir }

export interface GameState {
  tick: number;
  player: Player;
  starter: CreatureId | null;
  rivalStarter: CreatureId | null;
  wins: number;
  losses: number;
  dialog: Dialog | null;
  target: Target | null;
  battle: BattleState | null;
}

export interface Progress { starter: CreatureId | null; rivalStarter: CreatureId | null; wins: number; losses: number }

export function createGame(p?: Partial<Progress>): GameState {
  const { x, y } = ROOM.playerStart;
  return {
    tick: 0,
    player: { x, y, from: { x, y }, t: 0, moving: false, path: [], facing: 'up' },
    starter: p?.starter ?? null,
    rivalStarter: p?.rivalStarter ?? null,
    wins: p?.wins ?? 0,
    losses: p?.losses ?? 0,
    dialog: null,
    target: null,
    battle: null,
  };
}

export const progressOf = (s: GameState): Progress =>
  ({ starter: s.starter, rivalStarter: s.rivalStarter, wins: s.wins, losses: s.losses });

const name = (id: CreatureId) => CREATURES[id].name;

export function capsuleAt(x: number, y: number): number {
  return ROOM.capsules.findIndex((c) => c.x === x && c.y === y);
}
export const isRival = (x: number, y: number) => x === ROOM.rival.x && y === ROOM.rival.y;

export function walkable(x: number, y: number): boolean {
  return tileAt(x, y) === '.' && !isRival(x, y);
}

const DIRS: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];

/** BFS from start to the nearest of goals. Returns steps excluding start, or null if unreachable. */
export function findPath(start: Pt, goals: Pt[]): Pt[] | null {
  const key = (p: Pt) => p.y * ROOM.cols + p.x;
  const goalSet = new Set(goals.map(key));
  if (goalSet.has(key(start))) return [];
  const prev = new Map<number, number>([[key(start), -1]]);
  const queue: Pt[] = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const [dx, dy] of DIRS) {
      const n = { x: cur.x + dx, y: cur.y + dy };
      const k = key(n);
      if (prev.has(k) || !walkable(n.x, n.y)) continue;
      prev.set(k, key(cur));
      if (goalSet.has(k)) {
        const path: Pt[] = [];
        for (let c = k; c !== key(start); c = prev.get(c)!) path.unshift({ x: c % ROOM.cols, y: Math.floor(c / ROOM.cols) });
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

function targetPos(t: Target): Pt {
  return t.kind === 'rival' ? ROOM.rival : ROOM.capsules[t.slot];
}

function dirTo(from: Pt, to: Pt): Dir {
  if (to.x > from.x) return 'right';
  if (to.x < from.x) return 'left';
  return to.y < from.y ? 'up' : 'down';
}

/** Handle a tap on room tile (x, y). */
export function tapTile(s: GameState, x: number, y: number): void {
  if (s.dialog || s.battle) return;
  const p = s.player;
  const slot = capsuleAt(x, y);
  const target: Target | null = slot >= 0 ? { kind: 'capsule', slot } : isRival(x, y) ? { kind: 'rival' } : null;
  const here = { x: p.x, y: p.y };
  if (target) {
    const tp = targetPos(target);
    const goals = DIRS.map(([dx, dy]) => ({ x: tp.x + dx, y: tp.y + dy })).filter((g) => walkable(g.x, g.y));
    const path = findPath(here, goals);
    if (!path) return;
    p.path = path;
    s.target = target;
    if (!path.length && !p.moving) arrive(s);
  } else if (walkable(x, y)) {
    const path = findPath(here, [{ x, y }]);
    if (!path) return;
    p.path = path;
    s.target = null;
  }
}

function arrive(s: GameState): void {
  const t = s.target;
  if (!t) return;
  s.target = null;
  s.player.facing = dirTo(s.player, targetPos(t));
  interact(s, t);
}

export function interact(s: GameState, t: Target): void {
  if (t.kind === 'capsule') {
    const id = ROOM.capsules[t.slot].id;
    const c = CREATURES[id];
    if (!s.starter) {
      s.dialog = {
        lines: [`A glass capsule. Inside is ${c.name}, the ${ELEMENT_LABEL[c.element]} creature.`, c.blurb, `Choose ${c.name} as your partner?`],
        index: 0, choice: { kind: 'pickStarter', id },
      };
    } else if (id === s.starter || id === s.rivalStarter) {
      s.dialog = { lines: ['This capsule is empty now.'], index: 0 };
    } else {
      s.dialog = { lines: [`${c.name} is still napping in its capsule.`], index: 0 };
    }
  } else if (!s.starter) {
    s.dialog = { lines: [`${ROOM.rivalName}: Took you long enough! Go pick a capsule from the table first.`], index: 0 };
  } else {
    s.dialog = {
      lines: [`${ROOM.rivalName}: My ${name(s.rivalStarter!)} against your ${name(s.starter)}.`, `${ROOM.rivalName}: Let's see who picked better. Battle?`],
      index: 0, choice: { kind: 'battle' },
    };
  }
}

/** True when the dialog is on its last line and waiting for Yes/No. */
export const awaitingChoice = (d: Dialog | null) => !!d?.choice && d.index === d.lines.length - 1;

export function advanceDialog(s: GameState): void {
  const d = s.dialog;
  if (!d || awaitingChoice(d)) return;
  d.index++;
  if (d.index >= d.lines.length) s.dialog = null;
}

export function choose(s: GameState, yes: boolean): void {
  const d = s.dialog;
  if (!d || !awaitingChoice(d)) return;
  const c = d.choice!;
  s.dialog = null;
  if (!yes) return;
  if (c.kind === 'pickStarter') {
    s.starter = c.id;
    s.rivalStarter = counterOf(c.id);
    s.dialog = {
      lines: [`You chose ${name(c.id)}!`, `${ROOM.rivalName}: Then I'll take ${name(s.rivalStarter)}. It has the edge on yours!`, 'Tap Rook when you are ready to battle.'],
      index: 0,
    };
  } else if (s.starter && s.rivalStarter) {
    s.battle = startBattle(s.starter, s.rivalStarter, s.tick * 2654435761);
  }
}

export function endBattle(s: GameState): void {
  const b = s.battle;
  if (!b?.over) return;
  s.battle = null;
  if (b.over === 'win') s.wins++;
  if (b.over === 'lose') s.losses++;
  const line = b.over === 'win' ? `${ROOM.rivalName}: Hmph. Lucky break. Rematch anytime!`
    : b.over === 'lose' ? `${ROOM.rivalName}: Ha! Told you mine was better.`
    : `${ROOM.rivalName}: Running already? Come back when you're ready.`;
  s.dialog = { lines: [line], index: 0 };
}

export function resetProgress(s: GameState): void {
  Object.assign(s, createGame());
}

/** One fixed-timestep update (1/60 s). */
export function update(s: GameState): void {
  s.tick++;
  if (s.dialog || s.battle) return;
  const p = s.player;
  if (p.moving) {
    p.t += 1 / STEP_TICKS;
    if (p.t < 1) return;
    p.t = 0;
    p.moving = false;
  }
  const next = p.path.shift();
  if (next) {
    p.facing = dirTo(p, next);
    p.from = { x: p.x, y: p.y };
    p.x = next.x;
    p.y = next.y;
    p.moving = true;
  } else if (s.target) {
    arrive(s);
  }
}

/** Interpolated draw position of the player in tile units. */
export function playerDrawPos(p: Player): Pt {
  if (!p.moving) return { x: p.x, y: p.y };
  return { x: p.from.x + (p.x - p.from.x) * p.t, y: p.from.y + (p.y - p.from.y) * p.t };
}
