import type { CreatureId } from './creatures';

/**
 * Tile legend: # wall, S shelf, M machine, P plant, T table, D door, . floor
 */
export const ROOM = {
  cols: 9,
  rows: 13,
  tiles: [
    '#########',
    '#SSM.MSS#',
    '#.......#',
    '#.......#',
    '#..TTT..#',
    '#.......#',
    '#.......#',
    '#P.....P#',
    '#.......#',
    '#.......#',
    '#.......#',
    '#.......#',
    '####D####',
  ],
  capsules: [
    { x: 3, y: 4, id: 'mossling' },
    { x: 4, y: 4, id: 'emberpup' },
    { x: 5, y: 4, id: 'driplet' },
  ] as { x: number; y: number; id: CreatureId }[],
  rival: { x: 6, y: 4 },
  playerStart: { x: 4, y: 10 },
  rivalName: 'Rook',
};

export function tileAt(x: number, y: number): string {
  return ROOM.tiles[y]?.[x] ?? '#';
}
