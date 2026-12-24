import { SLOT_LABEL, WEAPON_LABEL } from '../data/hero';
import { ITEMS, type ItemId } from '../data/items';
import { PARTS, type PartId } from '../data/parts';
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
  return Array.from({ length: n }, (_, i) => ({ x: VIEW_W / 2 + (i - (n - 1) / 2) * 112 - 54, y: 124, w: 108, h: 114 }));
}

/** Parts shop shelves, two by two. */
export const SHOP_SLOTS: Rect[] = [0, 1, 2, 3].map((i) => ({ x: 97 + (i % 2) * 84, y: 114 + Math.floor(i / 2) * 104, w: 82, h: 96 }));

export const hitRect = (rects: Rect[], x: number, y: number): number =>
  rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);

/** Index of the spot nearest to a tap, if the tap is within reach of it. */
export function hitNearest(spots: { x: number; y: number }[], x: number, y: number, reach: number): number {
  let best = -1, dist = reach;
  spots.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d <= dist) { best = i; dist = d; } });
  return best;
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
