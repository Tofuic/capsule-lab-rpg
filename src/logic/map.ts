import { TOWER, type MapKind, type RoomKind } from '../data/tower';
import { nextRandom } from './rng';

export interface Room {
  id: number;
  /** 0-based floor (F1 = 0). */
  floor: number;
  /** Column 0..TOWER.lanes-1. */
  lane: number;
  kind: RoomKind;
  /** Room ids on the floor above that this room links to. */
  next: number[];
}

/** Map generation uses its own RNG stream so it never shifts battle rolls. */
const MAP_SALT = 0x5bd1e995;

class Rng {
  constructor(public s: number) {}
  next(): number { const [v, n] = nextRandom(this.s); this.s = n; return v; }
  int(n: number): number { return Math.floor(this.next() * n); }
}

type Edge = [number, number]; // [laneFrom, laneTo] between floor f and f+1
const crosses = (a: Edge, b: Edge) => (a[0] < b[0] && a[1] > b[1]) || (a[0] > b[0] && a[1] < b[1]);

/** Carves lanes floor by floor with random walkers. Returns occupied lanes per branching floor and links. */
function carve(r: Rng): { lanes: Set<number>[]; edges: Edge[][] } | null {
  const { branchFrom: lo, branchTo: hi, lanes: L, walkers: W } = TOWER;
  const rows = hi - lo + 1;
  const lanes = Array.from({ length: rows }, () => new Set<number>());
  const edges: Edge[][] = Array.from({ length: rows - 1 }, () => []);
  for (let w = 0; w < W; w++) {
    // First two walkers start on the outer lanes so the first branching floor always forks.
    let lane = w === 0 ? 0 : w === 1 ? L - 1 : r.int(L);
    lanes[0].add(lane);
    for (let i = 0; i < rows - 1; i++) {
      const moves = [-1, 0, 1].map((d) => lane + d).filter((x) => x >= 0 && x < L);
      // Shuffle-pick a move whose link does not cross an existing link; straight never crosses.
      let to = lane;
      for (let k = moves.length; k > 0; k--) {
        const pick = moves.splice(r.int(moves.length), 1)[0];
        if (!edges[i].some((e) => crosses(e, [lane, pick]))) { to = pick; break; }
      }
      if (!edges[i].some((e) => e[0] === lane && e[1] === to)) edges[i].push([lane, to]);
      lane = to;
      lanes[i + 1].add(lane);
    }
  }
  if (lanes.some((s) => s.size < TOWER.minRoomsPerFloor)) return null;
  return { lanes, edges };
}

function pickKind(r: Rng, floor: number, parents: RoomKind[]): MapKind {
  const banned = new Set<MapKind>(TOWER.bans[floor] ?? []);
  // No shop/rest/treasure straight after the same kind.
  for (const p of parents) if (p !== 'battle') banned.add(p as MapKind);
  const opts = (Object.entries(TOWER.weights) as [MapKind, number][]).filter(([k]) => !banned.has(k));
  const total = opts.reduce((t, [, w]) => t + w, 0);
  let x = r.next() * total;
  for (const [k, w] of opts) if ((x -= w) < 0) return k;
  return opts[opts.length - 1][0];
}

/** Fewest battles / shops on any route from the first room to the last. */
export function routeMins(rooms: Room[]): { battles: number; shops: number } {
  const memo = new Map<number, { battles: number; shops: number }>();
  const go = (id: number): { battles: number; shops: number } => {
    const hit = memo.get(id);
    if (hit) return hit;
    const rm = rooms[id];
    const below = rm.next.length ? rm.next.map(go) : [{ battles: 0, shops: 0 }];
    const res = {
      battles: Math.min(...below.map((b) => b.battles)) + (rm.kind === 'battle' ? 1 : 0),
      shops: Math.min(...below.map((b) => b.shops)) + (rm.kind === 'shop' ? 1 : 0),
    };
    memo.set(id, res);
    return res;
  };
  return go(0);
}

function build(lanesPerFloor: Set<number>[], edges: Edge[][], kindOf: (floor: number, lane: number, parents: RoomKind[]) => RoomKind): Room[] {
  const { floors, fixed, branchFrom: lo, branchTo: hi, lanes: L } = TOWER;
  const mid = Math.floor(L / 2);
  const rooms: Room[] = [];
  const at = new Map<string, Room>();
  const add = (floor: number, lane: number, kind: RoomKind) => {
    const rm: Room = { id: rooms.length, floor, lane, kind, next: [] };
    rooms.push(rm); at.set(`${floor}:${lane}`, rm);
    return rm;
  };
  const parentsOf = (floor: number, lane: number) =>
    rooms.filter((p) => p.floor === floor - 1 && p.next.some((n) => rooms[n]?.lane === lane && rooms[n]?.floor === floor)).map((p) => p.kind);
  for (let f = 0; f < floors; f++) {
    if (f in fixed) {
      const rm = add(f, mid, fixed[f]);
      if (f > 0) for (const p of rooms) if (p.floor === f - 1) p.next.push(rm.id);
      continue;
    }
    const i = f - lo;
    for (const lane of [...lanesPerFloor[i]].sort((a, b) => a - b)) {
      // Links come before kinds so the "no repeat" rule can see the parents.
      const placeholder = add(f, lane, 'battle');
      if (f === lo) rooms.filter((p) => p.floor === f - 1).forEach((p) => p.next.push(placeholder.id));
      else for (const [a, b] of edges[i - 1]) if (b === lane) at.get(`${f - 1}:${a}`)!.next.push(placeholder.id);
      placeholder.kind = kindOf(f, lane, parentsOf(f, lane));
    }
  }
  for (const rm of rooms) rm.next.sort((a, b) => rooms[a].lane - rooms[b].lane);
  return rooms;
}

/** Fallback that always satisfies the rules: a straight 3-lane ladder of battles with one shop on every route. */
function safeMap(): Room[] {
  const { branchFrom: lo, branchTo: hi, lanes: L } = TOWER;
  const all = new Set(Array.from({ length: L }, (_, i) => i));
  const lanes = Array.from({ length: hi - lo + 1 }, () => new Set(all));
  const edges = Array.from({ length: hi - lo }, () => [...all].map((l): Edge => [l, l]));
  // ...except the centre lane, which stays a battle so the floor still has one; lanes never change, so
  // the centre route meets a shop one floor higher.
  const mid = Math.floor(L / 2);
  return build(lanes, edges, (f, lane) => ((f === lo + 3 && lane !== mid) || (f === lo + 4 && lane === mid) ? 'shop' : 'battle'));
}

/** A route from the first room to the top that passes no shop, or null if every route has one. */
function shoplessRoute(rooms: Room[]): Room[] | null {
  const memo = new Map<number, Room[] | null>();
  const go = (id: number): Room[] | null => {
    if (memo.has(id)) return memo.get(id)!;
    const rm = rooms[id];
    let res: Room[] | null = null;
    if (rm.kind !== 'shop') {
      if (!rm.next.length) res = [rm];
      else for (const n of rm.next) { const r = go(n); if (r) { res = [rm, ...r]; break; } }
    }
    memo.set(id, res);
    return res;
  };
  return go(0);
}

/**
 * Turns battles into shops until every route has one. Only touches a battle whose floor keeps another battle
 * and whose neighbours above/below are not shops. Returns false if it gets stuck.
 */
function addShops(rooms: Room[], r: Rng): boolean {
  for (let guard = 0; guard < 20; guard++) {
    const route = shoplessRoute(rooms);
    if (!route) return true;
    const parents = (rm: Room) => rooms.filter((p) => p.next.includes(rm.id));
    const ok = route.filter((rm) => rm.kind === 'battle' && rm.floor > TOWER.branchFrom && rm.floor <= TOWER.branchTo
      && !(TOWER.bans[rm.floor] ?? []).includes('shop')
      && rooms.some((o) => o.floor === rm.floor && o.id !== rm.id && o.kind === 'battle')
      && ![...parents(rm), ...rm.next.map((n) => rooms[n])].some((x) => x.kind === 'shop'));
    if (!ok.length) return false;
    ok[r.int(ok.length)].kind = 'shop';
  }
  return false;
}

export function isValid(rooms: Room[]): boolean {
  const { lo, hi } = { lo: TOWER.branchFrom, hi: TOWER.branchTo };
  for (let f = lo; f <= hi; f++) if (!rooms.some((r) => r.floor === f && r.kind === 'battle')) return false;
  const m = routeMins(rooms);
  return m.battles >= TOWER.minBattlesPerRoute && m.shops >= TOWER.minShopsPerRoute;
}

/** Pure and deterministic: same seed, same tower. */
/** How often generation gave up and used safeMap (tests assert this stays 0). */
export const mapStats = { fallbacks: 0 };
export function generateMap(seed: number): Room[] {
  const r = new Rng((seed ^ MAP_SALT) | 0);
  for (let t = 0; t < TOWER.maxTries; t++) {
    const shape = carve(r);
    if (!shape) continue;
    const rooms = build(shape.lanes, shape.edges, (f, _lane, parents) => pickKind(r, f, parents));
    if (addShops(rooms, r) && isValid(rooms)) return rooms;
  }
  mapStats.fallbacks++;
  return safeMap();
}

/** Rooms on a floor, left to right. */
export const roomsOn = (rooms: Room[], floor: number) => rooms.filter((r) => r.floor === floor);
