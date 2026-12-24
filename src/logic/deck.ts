import { SLOT_LABEL, WEAPON_LABEL } from '../data/hero';
import { ITEMS, type ItemId } from '../data/items';
import { PARTS, type BuffStat, type Part, type PartId } from '../data/parts';
import { ENERGY_REGEN, GUARD_ENERGY, partsOf } from './battle';
import { canUsePart, finalPit, itemCount, replaces, type Phase, type RunState } from './run';

/** Everything that can be tapped on the game screen: what the tiles are, and where they sit in logical canvas pixels. */
export interface Rect { x: number; y: number; w: number; h: number }

export const VIEW_W = 360, VIEW_H = 460;
/** Battles use a taller view: the arena, then a deck of action tiles below the hero. */
export const BATTLE_H = 508;
/** Shop, repair bay and end screens add one row of tiles below the scene. */
export const BAR_H = 518;
const BAR_PHASES: Phase[] = ['shop', 'rest', 'victory', 'defeat'];
export const viewH = (phase: Phase): number => (phase === 'battle' ? BATTLE_H : BAR_PHASES.includes(phase) ? BAR_H : VIEW_H);
const GAP = 6, BATTLE_DECK: Rect = { x: 8, y: 382, w: VIEW_W - 16, h: 118 }, BAR: Rect = { x: 8, y: 464, w: VIEW_W - 16, h: 48 };

export type TileAct = { kind: 'part'; id: PartId } | { kind: 'item'; id: ItemId } | { kind: 'guard' | 'bag' | 'continue' | 'leaveShop' | 'rest' | 'leaveRest' | 'restart' };
export interface Tile { label: string; sub: string; off: boolean; act: TileAct }

const plain = (label: string, kind: 'leaveShop' | 'rest' | 'leaveRest' | 'restart'): Tile => ({ label, sub: '', off: false, act: { kind } });

/** The action tiles at the bottom of the game screen, for any scene. Empty where the scene itself is tapped. */
export function deckTiles(s: RunState): Tile[] {
  switch (s.phase) {
    case 'battle': return battleTiles(s);
    case 'shop': return [plain('Leave', 'leaveShop')];
    case 'rest': return s.rested ? [plain('Onward', 'leaveRest')] : [plain(finalPit(s) ? 'Full repair' : 'Repair +50% HP', 'rest'), plain('Skip', 'leaveRest')];
    case 'victory':
    case 'defeat': return [plain('Wake up again', 'restart')];
    default: return [];
  }
}

/** Battle: parts, Guard and Toolbox; or the open toolbox; or Continue once it is over. */
function battleTiles(s: RunState): Tile[] {
  const b = s.battle;
  if (!b) return [];
  if (b.over) return [{ label: 'Continue', sub: '', off: false, act: { kind: 'continue' } }];
  const items = (Object.keys(s.bag) as ItemId[]).filter((id) => itemCount(s, id) > 0);
  if (b.bagOpen) {
    return [
      ...items.map((id): Tile => ({ label: ITEMS[id].name, sub: `×${itemCount(s, id)}`, off: false, act: { kind: 'item', id } })),
      { label: items.length ? 'Back' : 'Empty, go back', sub: '', off: false, act: { kind: 'bag' } },
    ];
  }
  return [
    ...partsOf(s.hero).map((id): Tile => ({ label: PARTS[id].name, sub: PARTS[id].energy ? `${PARTS[id].energy}⚡` : 'Free', off: !canUsePart(s, id), act: { kind: 'part', id } })),
    { label: 'Guard', sub: `+${GUARD_ENERGY + ENERGY_REGEN}⚡`, off: false, act: { kind: 'guard' } },
    { label: 'Toolbox', sub: `×${items.reduce((n, id) => n + itemCount(s, id), 0)}`, off: false, act: { kind: 'bag' } },
  ];
}

/** Lays n tiles out in at most two rows that always fill the deck, so a full set of parts still fits. */
export function deckRects(n: number, phase: Phase): Rect[] {
  const DECK = phase === 'battle' ? BATTLE_DECK : BAR;
  const rows = n <= 3 ? 1 : 2, first = Math.ceil(n / rows);
  const h = (DECK.h - GAP * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, i) => {
    const row = i < first ? 0 : 1, inRow = row ? n - first : first, col = row ? i - first : i;
    const w = (DECK.w - GAP * (inRow - 1)) / inRow;
    return { x: DECK.x + col * (w + GAP), y: DECK.y + row * (h + GAP), w, h };
  });
}

/** Tap areas of the finds floating above the pile after a win or at a salvage stop. */
export function pickRects(n: number): Rect[] {
  return Array.from({ length: n }, (_, i) => ({ x: VIEW_W / 2 + (i - (n - 1) / 2) * 112 - 54, y: 106, w: 108, h: 166 }));
}

/** Parts shop shelves, two by two. */
export const SHOP_SLOTS: Rect[] = [0, 1, 2, 3].map((i) => ({ x: 57 + (i % 2) * 126, y: 106 + Math.floor(i / 2) * 114, w: 120, h: 106 }));

export const hitRect = (rects: Rect[], x: number, y: number): number =>
  rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);

/** Index of the spot nearest to a tap, if the tap is within reach of it. */
export function hitNearest(spots: { x: number; y: number }[], x: number, y: number, reach: number): number {
  let best = -1, dist = reach;
  spots.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d <= dist) { best = i; dist = d; } });
  return best;
}

/** Where a found part would go: the body slot, and what is in it now. */
export interface SlotTag { slot: string; note: string; swap: boolean }
export function slotTag(s: RunState, id: PartId): SlotTag {
  const { slot } = PARTS[id], old = replaces(s, id);
  return { slot: slot ? SLOT_LABEL[slot] : 'Built in', note: old ? `replaces ${PARTS[old].name}` : 'empty slot', swap: !!old };
}

/** One line of the swap card. better: 1 the new part wins, -1 it loses, 0 just different or equal. dir: which way the number moves. */
export interface SwapRow { label: string; old: string; next: string; better: -1 | 0 | 1; dir: -1 | 0 | 1 }
export interface SwapPreview { slot: string; old: PartId; next: PartId; rows: SwapRow[] }

/** The swap card's tap targets; the card is drawn around them. */
export const SWAP_CARD: Rect = { x: 12, y: 62, w: VIEW_W - 24, h: 336 };
export const SWAP_KEEP: Rect = { x: 24, y: 336, w: 153, h: 50 };
export const SWAP_GO: Rect = { x: 183, y: 336, w: 153, h: 50 };

/** Old and new part compared line by line, or null if the part would not push anything out. */
export function swapPreview(s: RunState, id: PartId): SwapPreview | null {
  const oldId = replaces(s, id), slot = PARTS[id].slot;
  if (!oldId || !slot) return null;
  const a: Part = PARTS[oldId], b: Part = PARTS[id], rows: SwapRow[] = [];
  const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);
  /** Adds a numeric row, unless neither part has the feature. lowWins: a smaller number is better. */
  const num = (label: string, x: number, y: number, show: (n: number) => string, lowWins = false) => {
    if (x || y) rows.push({ label, old: x ? show(x) : 'none', next: y ? show(y) : 'none', better: sign(lowWins ? x - y : y - x), dir: sign(y - x) });
  };
  const power = (p: Part) => (p.kind === 'attack' ? p.power : 0), repair = (p: Part) => (p.kind === 'heal' ? p.power : 0);
  const boost = (p: Part, stat: BuffStat) => (p.buff?.stat === stat ? p.buff.stages : 0);
  num('Power', power(a), power(b), String);
  num('Repair', repair(a), repair(b), (n) => `${n} HP`);
  num('Repair', a.drain ?? 0, b.drain ?? 0, (n) => `${n * 100}% of hit`);
  num('ATK boost', boost(a, 'atk'), boost(b, 'atk'), (n) => `+${n}`);
  num('DEF boost', boost(a, 'def'), boost(b, 'def'), (n) => `+${n}`);
  num('Battery use', a.energy, b.energy, (n) => `${n}⚡`, true);
  if (a.weapon || b.weapon) rows.push({ label: 'Class', old: a.weapon ? WEAPON_LABEL[a.weapon] : 'none', next: b.weapon ? WEAPON_LABEL[b.weapon] : 'none', better: 0, dir: 0 });
  return { slot: SLOT_LABEL[slot], old: oldId, next: id, rows };
}

/** What holding a finger on a skill or item shows. */
export interface Info { title: string; lines: string[] }

export function partInfo(s: RunState, id: PartId): Info {
  const p = PARTS[id], old = replaces(s, id);
  const facts = [p.slot ? SLOT_LABEL[p.slot] : 'Built in', ...(p.weapon ? [`${WEAPON_LABEL[p.weapon]} class`] : [])];
  const cost = p.energy ? `Uses ${p.energy}⚡` : 'Uses no battery';
  return { title: p.name, lines: [facts.join(' · '), p.kind === 'attack' ? `Power ${p.power} · ${cost}` : cost, p.desc, ...(old ? [`Replaces your ${PARTS[old].name}.`] : [])] };
}

export const itemInfo = (id: ItemId): Info => ({ title: ITEMS[id].name, lines: [ITEMS[id].desc] });

export function tileInfo(s: RunState, { act }: Tile): Info | null {
  switch (act.kind) {
    case 'part': return partInfo(s, act.id);
    case 'item': return itemInfo(act.id);
    case 'guard': return { title: 'Guard', lines: [`Halves the next hit and recharges ${GUARD_ENERGY + ENERGY_REGEN}⚡ in total this turn.`] };
    case 'bag': return s.battle?.bagOpen ? null : { title: 'Toolbox', lines: ['Repair Kits and Battery Packs you carry. Using one takes your turn.'] };
    case 'rest': return { title: 'Repair', lines: [finalPit(s) ? 'Repairs all HP and fully charges the battery.' : 'Repairs half your HP and fully charges the battery.'] };
    default: return null;
  }
}
