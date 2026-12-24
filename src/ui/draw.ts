import { WEAPON_LABEL } from '../data/hero';
import { ENEMIES } from '../data/enemies';
import { ITEMS, type ItemId } from '../data/items';
import { PARTS, STARTERS, type PartId, type StarterId } from '../data/parts';
import { ROOM_ICON, ROOM_NAME, TOWER, floorLabel } from '../data/tower';
import type { Room } from '../logic/map';
import { currentRoom, slotLabel, type RunState } from '../logic/run';
import { ENEMY_MOVES, type EnemyId } from '../data/enemies';
import type { Buffs, Hero } from '../logic/battle';
import { NARRATOR } from '../data/narrator';
import type { SpriteId } from '../data/sprites';
import { SHOP_SLOTS, SWAP_CARD, SWAP_GO, SWAP_KEEP, VIEW_H, VIEW_W, deckTiles, viewH, deckRects, pickRects, slotTag, type Info, type Rect, type SwapPreview, type Tile } from '../logic/deck';
import { drawSprite } from './sprites';

type Ctx = CanvasRenderingContext2D;

/** Scrap (currency) symbol; the variation selector asks iOS for the plain glyph instead of an emoji. */
export const SCRAP = '\u2699\uFE0E';

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function text(c: Ctx, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', bold = true, maxW?: number) {
  c.fillStyle = color; c.font = `${bold ? 'bold ' : ''}${size}px -apple-system, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y, maxW);
}

function floorTag(c: Ctx, s: RunState) {
  const label = `${floorLabel(s.floor)} · ${ROOM_NAME[currentRoom(s).kind]}${s.phase === 'pick' ? '' : ` · Lv ${s.level}`}`;
  c.font = 'bold 13px -apple-system, sans-serif';
  rr(c, 8, 8, Math.max(150, c.measureText(label).width + 22), 26, 13); c.fillStyle = '#1d2433cc'; c.fill();
  text(c, label, 18, 21, 13, '#f3efe6', 'left');
}

/** Yellow and black hazard tape. */
function hazard(c: Ctx, x: number, y: number, w: number, h: number) {
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#f0c43c'; c.fillRect(x, y, w, h);
  c.fillStyle = '#2b3043';
  for (let i = -h; i < w + h; i += h * 2) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); c.lineTo(x + i + h * 2, y); c.lineTo(x + i + h, y + h); c.fill(); }
  c.restore();
}

/** Metal wall with panel seams and rivets, plus a plain floor. */
function garage(c: Ctx, wall: string, seam: string, floor: string, line: string) {
  const fy = VIEW_H * 0.42;
  c.fillStyle = wall; c.fillRect(0, 0, VIEW_W, fy);
  c.fillStyle = seam;
  for (let x = 0; x <= VIEW_W; x += 72) { c.fillRect(x - 1, 0, 2, fy); for (let y = 14; y < fy; y += 44) { c.beginPath(); c.arc(x + 8, y, 2, 0, 7); c.fill(); } }
  c.fillRect(0, fy * 0.52, VIEW_W, 2);
  c.fillStyle = floor; c.fillRect(0, fy, VIEW_W, VIEW_H - fy);
  c.strokeStyle = line; c.lineWidth = 2;
  for (let i = -3; i <= 9; i++) { c.beginPath(); c.moveTo(VIEW_W / 2 + (i - 3) * 46, fy); c.lineTo(VIEW_W / 2 + (i - 3) * 120, VIEW_H); c.stroke(); }
  for (const k of [0.12, 0.32, 0.64]) { const y = fy + (VIEW_H - fy) * k; c.beginPath(); c.moveTo(0, y); c.lineTo(VIEW_W, y); c.stroke(); }
}

const WEAPON_COLOR = { hammer: '#3f9a52', spinner: '#d0662b', flipper: '#2f78c4' } as const;
const partColor = (id: PartId) => { const p = PARTS[id]; return p.weapon ? WEAPON_COLOR[p.weapon] : p.kind === 'heal' ? '#b5487a' : '#7a6bd0'; };

/** Round badge with a pictogram of what the part does: hammer, saw disc, flipper, wrench, ram, or up-arrow. */
function partIcon(c: Ctx, id: PartId, x: number, y: number, r: number, tick: number) {
  const p = PARTS[id];
  c.save(); c.translate(x, y); c.scale(r / 24, r / 24);
  c.fillStyle = partColor(id); c.strokeStyle = '#2b3043'; c.lineWidth = 2.5;
  c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#f7f3ea';
  if (p.weapon === 'hammer') {
    c.rotate(0.6); c.fillRect(-2.5, -6, 5, 22); rr(c, -12, -15, 24, 12, 3); c.fill();
  } else if (p.weapon === 'spinner') {
    c.rotate(tick / 14);
    for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-6, -10); c.lineTo(5, -17); c.lineTo(6, -9); c.fill(); }
    c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill();
    c.fillStyle = partColor(id); c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill();
  } else if (p.weapon === 'flipper') {
    c.fillRect(-15, 8, 30, 5);
    c.save(); c.translate(-13, 7); c.rotate(-0.55); c.fillRect(0, -4, 27, 5); c.restore();
    c.beginPath(); c.moveTo(8, -17); c.lineTo(15, -9); c.lineTo(1, -9); c.fill();
  } else if (p.kind === 'heal') {
    c.rotate(0.75); c.fillRect(-3, -8, 6, 24);
    c.beginPath(); c.arc(0, -10, 8.5, 0, 7); c.fill();
    c.fillStyle = partColor(id); c.fillRect(-3, -20, 6, 11);
  } else if (p.kind === 'buff') {
    c.beginPath(); c.moveTo(0, -15); c.lineTo(13, 0); c.lineTo(5, 0); c.lineTo(5, 14); c.lineTo(-5, 14); c.lineTo(-5, 0); c.lineTo(-13, 0); c.fill();
  } else {
    c.fillRect(-15, -8, 9, 16); c.beginPath(); c.moveTo(-6, -8); c.lineTo(16, 0); c.lineTo(-6, 8); c.fill();
  }
  c.restore();
}

/** Supplies and upgrades: repair kit, battery, motor, armor plate. Drawn about (0, 0), roughly 40 px tall. */
function itemIcon(c: Ctx, id: ItemId) {
  const it = ITEMS[id];
  c.fillStyle = it.color; c.strokeStyle = '#2b3043'; c.lineWidth = 2;
  if (id === 'repairKit') {
    c.strokeRect(-7, -17, 14, 8);
    rr(c, -20, -11, 40, 28, 5); c.fill(); c.stroke();
    c.fillStyle = '#f7f3ea'; c.fillRect(-3, -5, 6, 16); c.fillRect(-8, 0, 16, 6);
  } else if (id === 'batteryPack') {
    c.fillStyle = '#6b7488'; c.fillRect(-6, -20, 12, 6); c.strokeRect(-6, -20, 12, 6);
    c.fillStyle = it.color; rr(c, -13, -15, 26, 33, 5); c.fill(); c.stroke();
    c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(3, -11); c.lineTo(-7, 4); c.lineTo(0, 4); c.lineTo(-3, 14); c.lineTo(7, -1); c.lineTo(0, -1); c.fill();
  } else if (id === 'torqueMotor') {
    c.fillStyle = '#cfd6e6'; c.fillRect(14, -3, 9, 6); c.strokeRect(14, -3, 9, 6);
    c.fillStyle = it.color; rr(c, -18, -14, 33, 28, 6); c.fill(); c.stroke();
    c.beginPath(); for (const x of [-10, -3, 4]) { c.moveTo(x, -14); c.lineTo(x, 14); } c.stroke();
  } else {
    c.beginPath(); c.moveTo(-16, -15); c.lineTo(16, -15); c.lineTo(18, 4); c.lineTo(0, 19); c.lineTo(-18, 4); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#f7f3ea'; for (const [x, y] of [[-11, -10], [11, -10], [-12, 2], [12, 2]]) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }
  }
}

/** A gear-shaped piece of scrap (the currency). */
function cog(c: Ctx, x: number, y: number, r: number, spin = 0) {
  c.save(); c.translate(x, y); c.rotate(spin);
  c.fillStyle = '#c8973a'; c.strokeStyle = '#5e4419'; c.lineWidth = Math.max(1, r * 0.1);
  for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillRect(-r * 0.18, -r, r * 0.36, r * 0.4); }
  c.beginPath(); c.arc(0, 0, r * 0.76, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#5e4419'; c.beginPath(); c.arc(0, 0, r * 0.3, 0, 7); c.fill();
  c.restore();
}

/** The hero: the tin body, then every fitted part and upgrade as a layer on top. (cx, cy) is the middle, size the height in px. */
export function drawHero(c: Ctx, hero: Hero, gear: ItemId[], cx: number, cy: number, size: number, tick: number, pose: 'front' | 'back' | 'off') {
  const ground = cy + size * 0.5, unit = size * 0.9, frame = tick / 12;
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, ground, size * 0.36, size * 0.09, 0, 0, 7); c.fill();
  if (!drawSprite(c, 'heroBody', pose, frame, cx, ground, unit)) {
    // Plain stand-in until the sprite sheets have loaded.
    c.fillStyle = '#c3ccda'; c.strokeStyle = '#2b3043'; c.lineWidth = 3;
    rr(c, cx - size * 0.2, cy, size * 0.4, size * 0.38, size * 0.05); c.fill(); c.stroke();
    rr(c, cx - size * 0.25, cy - size * 0.4, size * 0.5, size * 0.36, size * 0.06); c.fill(); c.stroke();
    return;
  }
  // far to near for the front view; reversed when seen from behind
  const { right, left, back, frame: armor } = hero.slots;
  const layers = [back, gear.includes('torqueMotor') && 'torqueMotor', gear.includes('titaniumPlate') && 'titaniumPlate', armor, left, right].filter(Boolean) as SpriteId[];
  if (pose === 'back') layers.reverse();
  for (const id of layers) drawSprite(c, id, pose, frame, cx, ground, unit);
}

/** Bonk, Whizzle and Scoop: the helpers in repair bays, storage rooms and shops. */
function drawHelper(c: Ctx, id: 'bonkbox' | 'whizzle' | 'scooplet', cx: number, ground: number, size: number, tick: number) {
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, ground, size * 0.42, size * 0.1, 0, 0, 7); c.fill();
  drawSprite(c, id, 'front', tick / 12, cx, ground, size * 0.95);
}

/** Enemy: pre-rendered 2.5D sprite, or a plain colored blob until the sheet loads. */
function drawFoe(c: Ctx, id: EnemyId, cx: number, baseY: number, size: number, color: string, down: boolean, tick: number, flash: boolean) {
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, baseY, size * 0.38, size * 0.09, 0, 0, 7); c.fill();
  if (flash) c.globalAlpha = 0.45;
  if (!drawSprite(c, id, down ? 'broken' : 'idle', down ? 0 : tick / 14, cx, baseY, size * 0.95)) {
    c.fillStyle = color; c.strokeStyle = '#2b3043'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(cx, baseY - size * 0.35, size * 0.35, size * (down ? 0.18 : 0.33), 0, 0, 7); c.fill(); c.stroke();
  }
  c.globalAlpha = 1;
}

/** Small "ATK+1" style tags for active buffs. */
function buffTags(c: Ctx, buffs: Buffs, x: number, y: number) {
  let dx = 0;
  for (const st of ['atk', 'def'] as const) {
    const b = buffs[st];
    if (!b.stage) continue;
    const label = `${st.toUpperCase()}${b.stage > 0 ? '+' : ''}${b.stage}`;
    rr(c, x + dx, y, 48, 16, 8); c.fillStyle = b.stage > 0 ? '#e3793c' : '#5a7ce8'; c.fill();
    text(c, label, x + dx + 24, y + 8, 10, '#fff');
    dx += 52;
  }
}

/** Speech-bubble telegraph of the foe's next move. */
function intentBubble(c: Ctx, label: string, big: boolean, x: number, y: number, tick: number) {
  c.font = 'bold 12px -apple-system, sans-serif';
  const w = c.measureText(label).width + 30, bob = Math.sin(tick / 12) * 2;
  x = Math.max(x, 206 + w / 2); // clear of the foe's name card
  rr(c, x - w / 2, y + bob, w, 24, 12); c.fillStyle = big ? '#dd5a4a' : '#1d2433dd'; c.fill();
  c.beginPath(); c.moveTo(x - 6, y + 24 + bob); c.lineTo(x + 6, y + 24 + bob); c.lineTo(x, y + 31 + bob); c.fill();
  text(c, `${big ? '⚠' : '▸'} ${label}`, x, y + 12 + bob, 12, '#fff');
}

function bar(c: Ctx, x: number, y: number, w: number, v: number, max: number, col: string, label: string) {
  const f = Math.max(0, v / max);
  c.fillStyle = '#c9cfdb'; rr(c, x, y, w, 9, 4.5); c.fill();
  c.fillStyle = col; if (f > 0) { rr(c, x, y, w * f, 9, 4.5); c.fill(); }
  text(c, `${label} ${v}/${max}`, x + w, y - 7, 11, '#24283a', 'right', false);
}

function card(c: Ctx, x: number, y: number, w: number, h: number) {
  c.fillStyle = '#f7f3ea'; c.strokeStyle = '#3a4560'; c.lineWidth = 3;
  rr(c, x, y, w, h, 10); c.fill(); c.stroke();
}

// ---------- scenes ----------
export const STARTER_SPOTS = STARTERS.map((id, i) => ({ id, x: VIEW_W * (0.19 + i * 0.31), y: VIEW_H * 0.8 }));

/** Glass tank with a dormant robot shape inside: the lab's other experiments. */
function tank(c: Ctx, x: number, y: number, w: number, h: number, tick: number, lit: boolean) {
  c.fillStyle = '#2a3348'; rr(c, x - 4, y - 8, w + 8, 12, 4); c.fill(); rr(c, x - 4, y + h - 4, w + 8, 14, 4); c.fill();
  c.fillStyle = lit ? '#2f8f8a' : '#24505c'; c.fillRect(x, y, w, h);
  c.fillStyle = '#12283a'; rr(c, x + w * 0.24, y + h * 0.22, w * 0.52, h * 0.24, 4); c.fill(); rr(c, x + w * 0.3, y + h * 0.5, w * 0.4, h * 0.32, 4); c.fill();
  c.fillStyle = '#c8fff055';
  for (let i = 0; i < 4; i++) { const t = (tick / 160 + i * 0.27) % 1; c.beginPath(); c.arc(x + w * (0.18 + ((i * 37) % 60) / 90), y + h * (1 - t), 2, 0, 7); c.fill(); }
  c.fillStyle = '#ffffff2a'; c.fillRect(x + 4, y + 4, 5, h - 12);
}

/** Pipes along the ceiling, with collars. */
function pipes(c: Ctx, y: number, col: string, dark: string) {
  for (const [dy, h] of [[0, 9], [13, 6]]) {
    c.fillStyle = col; c.fillRect(0, y + dy, VIEW_W, h);
    c.fillStyle = dark; c.fillRect(0, y + dy + h - 2, VIEW_W, 2);
    for (let x = 30 + dy * 3; x < VIEW_W; x += 92) c.fillRect(x, y + dy - 2, 7, h + 4);
  }
}

/** Wake-up scene: the lowest lab floor. The hero lies dark under one lamp until a part is touched; Ohm's hologram, three arms to take. */
export function drawPick(c: Ctx, s: RunState, sel: StarterId | null) {
  const horizon = VIEW_H * 0.5;
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, '#141a2b'); g.addColorStop(1, '#2c3954');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, horizon);
  c.fillStyle = '#1b2338'; for (let x = 0; x <= VIEW_W; x += 60) c.fillRect(x, 0, 2, horizon);
  pipes(c, 44, '#46536f', '#2b3550');
  tank(c, 14, 96, 42, 116, s.tick, false);
  // stairwell door with the way out marked: up, eleven floors
  c.fillStyle = '#4a5670'; rr(c, 268, 112, 76, 118, 4); c.fill();
  c.fillStyle = '#0d1220'; c.fillRect(276, 120, 60, 110);
  for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(150, 175, 215, ${0.12 + i * 0.05})`; c.fillRect(276 + i * 10, 214 - i * 16, 60 - i * 10, 16); }
  c.fillStyle = Math.floor(s.tick / 50) % 7 === 0 ? '#1d5a44' : '#2f9a6c'; rr(c, 272, 84, 68, 22, 4); c.fill();
  text(c, '▲ EXIT', 306, 95, 13, '#eafff4');
  text(c, floorLabel(0), 226, 112, 26, '#5b6b8c');
  c.fillStyle = '#59657f'; c.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  c.strokeStyle = '#4d5872'; c.lineWidth = 2;
  for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(VIEW_W / 2 + i * 46, horizon); c.lineTo(VIEW_W / 2 + i * 120, VIEW_H); c.stroke(); }
  for (const k of [0.12, 0.34, 0.66]) { const y = horizon + (VIEW_H - horizon) * k; c.beginPath(); c.moveTo(0, y); c.lineTo(VIEW_W, y); c.stroke(); }
  // lamp over the workbench
  c.fillStyle = '#ffe9a822'; c.beginPath(); c.moveTo(158, 82); c.lineTo(202, 82); c.lineTo(286, 312); c.lineTo(74, 312); c.fill();
  c.fillStyle = '#8b98ae'; c.fillRect(178, 60, 4, 14); c.beginPath(); c.moveTo(166, 72); c.lineTo(194, 72); c.lineTo(204, 84); c.lineTo(156, 84); c.fill();
  c.fillStyle = '#fff1c0'; c.fillRect(160, 83, 40, 4);
  c.fillStyle = '#00000040'; c.beginPath(); c.ellipse(VIEW_W / 2, 326, 112, 13, 0, 0, 7); c.fill();
  c.fillStyle = '#6d7890'; c.fillRect(92, 300, 10, 26); c.fillRect(258, 300, 10, 26);
  c.fillStyle = '#aeb8ca'; rr(c, 80, 286, 200, 16, 4); c.fill(); hazard(c, 86, 296, 188, 6);
  // hero
  const trial: Hero = sel ? { ...s.hero, slots: { ...s.hero.slots, right: sel } } : s.hero;
  if (sel) { c.fillStyle = '#fff1c033'; c.beginPath(); c.ellipse(VIEW_W / 2, 290, 92, 12, 0, 0, 7); c.fill(); }
  drawHero(c, trial, [], VIEW_W / 2, 218, 158, s.tick, sel ? 'front' : 'off');
  hologram(c, 90, 138, 26, s.tick);
  // parts to choose from
  for (const [i, sp] of STARTER_SPOTS.entries()) {
    const on = sp.id === sel, bob = on ? 0 : Math.sin(s.tick / 20 + i * 2) * 2;
    c.fillStyle = on ? '#ffd34d' : '#00000033'; c.beginPath(); c.ellipse(sp.x, sp.y + 28, 40, 11, 0, 0, 7); c.fill();
    partIcon(c, sp.id, sp.x, sp.y - 2 + bob, 26, s.tick);
    text(c, PARTS[sp.id].name, sp.x, sp.y + 50, 14, '#fff8ea');
    text(c, on ? 'Tap again to fit' : `${WEAPON_LABEL[PARTS[sp.id].weapon]} class`, sp.x, sp.y + 67, on ? 13 : 12, on ? '#ffd34d' : '#d3dbea');
  }
  floorTag(c, s);
}

/** Ohm as a small floating hologram: a ring with an ohm sign and a talking waveform. */
function hologram(c: Ctx, x: number, y: number, r: number, tick: number) {
  const bob = Math.sin(tick / 22) * 4;
  c.save(); c.translate(x, y + bob);
  c.fillStyle = NARRATOR.color + '33'; c.beginPath(); c.arc(0, 0, r * 1.35, 0, 7); c.fill();
  c.fillStyle = '#14324a'; c.strokeStyle = NARRATOR.color; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
  text(c, NARRATOR.icon, 0, -3, r, NARRATOR.color);
  c.fillStyle = NARRATOR.color;
  for (let i = -3; i <= 3; i++) { const h = 2 + Math.abs(Math.sin(tick / 7 + i * 1.3)) * 6; c.fillRect(i * 4 - 1, r * 0.62 - h / 2, 2, h); }
  c.restore();
}

/** Map layout: one row per floor, B11 at the bottom to G at the top, TOWER.lanes columns. Shared with tap hit-testing in main.ts. */
const MAP_TOP = 62, MAP_BOTTOM = VIEW_H - 22, MAP_X0 = 112, MAP_DX = 84;
/** Reach of a tap on a stop. Neighbours are 84 apart and only one row is open at a time, so this can be generous. */
export const MAP_HIT_R = 42;
export function roomPos(rm: Room): { x: number; y: number } {
  const dy = (MAP_BOTTOM - MAP_TOP) / (TOWER.floors - 1);
  return { x: MAP_X0 + rm.lane * MAP_DX, y: MAP_BOTTOM - rm.floor * dy };
}

const ROOM_COLOR: Record<Room['kind'], string> = {
  pick: '#8a93a8', battle: '#d0574a', treasure: '#d9a23a', shop: '#4f8fd0', rest: '#3fae86', boss: '#8a4fd0',
};

export function drawMap(c: Ctx, s: RunState) {
  // cut through the ground: sky above, then soil that gets darker the deeper you are
  const rowY = (f: number) => roomPos({ floor: f, lane: 0 } as Room).y;
  const ground = (rowY(TOWER.floors - 1) + rowY(TOWER.floors - 2)) / 2;
  const sky = c.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#5fa8d8'); sky.addColorStop(1, '#ffdf9e'); c.fillStyle = sky; c.fillRect(0, 0, VIEW_W, ground);
  c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(284, ground - 6, 17, 0, 7); c.fill();
  const soil = c.createLinearGradient(0, ground, 0, VIEW_H);
  soil.addColorStop(0, '#7a5a44'); soil.addColorStop(0.35, '#4a3b46'); soil.addColorStop(1, '#191a2b');
  c.fillStyle = soil; c.fillRect(0, ground, VIEW_W, VIEW_H - ground);
  for (let i = 0; i < 34; i++) { c.fillStyle = i % 2 ? '#ffffff12' : '#00000022'; c.beginPath(); c.ellipse((i * 97) % VIEW_W, ground + 14 + ((i * 53) % (VIEW_H - ground - 20)), 7 + (i % 4) * 2, 4, 0, 0, 7); c.fill(); }
  // the lab: one steel-walled storey per basement floor
  const left = MAP_X0 - 34, right = MAP_X0 + (TOWER.lanes - 1) * MAP_DX + 34, step = rowY(0) - rowY(1);
  c.fillStyle = '#1a2236cc'; c.fillRect(left, ground, right - left, VIEW_H - ground);
  c.fillStyle = '#5b678480'; for (let f = 0; f < TOWER.floors - 2; f++) c.fillRect(left, rowY(f) - step / 2 - 1, right - left, 2);
  c.fillStyle = '#8b98ae'; c.fillRect(left - 4, ground, 4, VIEW_H - ground); c.fillRect(right, ground, 4, VIEW_H - ground);
  c.fillStyle = '#5c9a4a'; c.fillRect(0, ground - 4, left - 4, 7); c.fillRect(right + 4, ground - 4, VIEW_W, 7);
  hazard(c, left - 4, ground - 4, right - left + 8, 7);
  const here = currentRoom(s), next = s.phase === 'map' ? new Set(here.next) : new Set<number>();
  for (const rm of s.map) for (const n of rm.next) {
    const a = roomPos(rm), b = roomPos(s.map[n]);
    const live = rm.id === here.id && next.has(n);
    c.strokeStyle = live ? '#ffd34d' : rm.floor < here.floor ? '#ffffff22' : '#ffffff55';
    c.lineWidth = live ? 4 : 2;
    c.setLineDash(live ? [] : [4, 4]);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
  c.setLineDash([]);
  for (let f = 0; f < TOWER.floors; f++) {
    const y = roomPos({ floor: f, lane: 0 } as Room).y;
    text(c, floorLabel(f), 40, y, f === TOWER.floors - 1 ? 14 : 12, f === s.floor ? '#ffd34d' : f === TOWER.floors - 1 ? '#24334d' : '#d3dbea', 'center', f === s.floor || f === TOWER.floors - 1);
  }
  const pulse = 1 + Math.sin(s.tick / 9) * 0.12;
  for (const rm of s.map) {
    const { x, y } = roomPos(rm);
    const isNext = next.has(rm.id), isHere = rm.id === here.id, past = rm.floor < here.floor;
    const r = (rm.kind === 'boss' ? 17 : 13) * (isNext ? pulse : 1);
    if (isNext) { c.fillStyle = '#ffd34d55'; c.beginPath(); c.arc(x, y, r + 7, 0, 7); c.fill(); }
    c.fillStyle = past && !isHere ? '#5b6582' : ROOM_COLOR[rm.kind];
    c.strokeStyle = isHere ? '#ffffff' : isNext ? '#ffd34d' : '#1d2433';
    c.lineWidth = isHere || isNext ? 3 : 2;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
    text(c, ROOM_ICON[rm.kind], x, y + 1, rm.kind === 'boss' ? 16 : 13, '#fff8ea');
  }
  const at = roomPos(here);
  drawHero(c, s.hero, s.gear, at.x + 31, at.y - 6, 40, s.tick, 'front');
  hazard(c, 0, VIEW_H - 6, VIEW_W, 6);
  floorTag(c, s);
}

/** Test chamber: tanks, pipes and a steel floor with two start marks. The boss waits at the exit gate, daylight leaking in around it. */
function chamber(c: Ctx, boss: boolean, tick: number) {
  const wallY = VIEW_H * 0.27, floorY = VIEW_H * 0.33;
  c.fillStyle = boss ? '#4a3a44' : '#263149'; c.fillRect(0, 0, VIEW_W, wallY);
  if (boss) {
    c.fillStyle = `rgba(255, 226, 150, ${0.75 + 0.15 * Math.sin(tick / 40)})`; c.fillRect(196, 26, 152, wallY - 26);
    c.fillStyle = '#6e7589'; c.fillRect(201, 31, 69, wallY - 31); c.fillRect(274, 31, 69, wallY - 31);
    c.fillStyle = '#565d72'; for (let y = 48; y < wallY; y += 18) { c.fillRect(201, y, 69, 3); c.fillRect(274, y, 69, 3); }
  } else {
    c.fillStyle = '#1f293f'; for (let x = 0; x <= VIEW_W; x += 60) c.fillRect(x, 0, 2, wallY);
    for (let i = 0; i < 4; i++) tank(c, 212 + i * 37, 58, 26, wallY - 70, tick + i * 50, i === 2);
  }
  pipes(c, 6, boss ? '#6b5a66' : '#46536f', boss ? '#4d3f4a' : '#2f3a55');
  // alarm lamp: the lab knows you are loose
  const on = 0.5 + 0.5 * Math.sin(tick / 12);
  c.fillStyle = `rgba(255, 90, 70, ${0.12 + 0.22 * on})`; c.beginPath(); c.arc(222, 32, 18, 0, 7); c.fill();
  c.fillStyle = on > 0.5 ? '#ff6a54' : '#a83c34'; c.beginPath(); c.arc(222, 32, 6, 0, 7); c.fill();
  c.fillStyle = boss ? '#7d6a5c' : '#6c7993'; c.fillRect(0, wallY, VIEW_W, floorY - wallY);
  hazard(c, 0, wallY, VIEW_W, 8);
  const g = c.createLinearGradient(0, floorY, 0, VIEW_H);
  g.addColorStop(0, boss ? '#c79a7c' : '#a3adbd'); g.addColorStop(1, boss ? '#e4c3a0' : '#cdd4df');
  c.fillStyle = g; c.fillRect(0, floorY, VIEW_W, VIEW_H - floorY);
  c.strokeStyle = boss ? '#a87c62' : '#8f9aac'; c.lineWidth = 1.5;
  for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(VIEW_W / 2 + i * 40, floorY); c.lineTo(VIEW_W / 2 + i * 110, VIEW_H); c.stroke(); }
  for (const k of [0.1, 0.27, 0.52, 0.84]) { const y = floorY + (VIEW_H - floorY) * k; c.beginPath(); c.moveTo(0, y); c.lineTo(VIEW_W, y); c.stroke(); }
  // light pools and start marks
  for (const [x, y, rx, ry, col] of [[0.7, 0.44, 100, 24, '#e8643c'], [0.27, 0.8, 92, 26, '#3f8fe0']] as const) {
    c.fillStyle = '#ffffff55'; c.beginPath(); c.ellipse(VIEW_W * x, VIEW_H * y, rx, ry, 0, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(VIEW_W * x, VIEW_H * y, rx - 8, ry - 4, 0, 0, 7); c.stroke();
  }
}

export function drawBattle(c: Ctx, s: RunState) {
  const b = s.battle!, p = s.hero, e = ENEMIES[b.enemy];
  const boss = currentRoom(s).kind === 'boss';
  chamber(c, boss, s.tick);
  const fx = VIEW_W * 0.7, fy = VIEW_H * 0.44;
  drawFoe(c, b.enemy, fx, fy, 100 * e.size, e.color, b.over === 'win', s.tick, b.enraged && Math.floor(s.tick / 20) % 6 === 0);
  if (!b.over) {
    const mv = ENEMY_MOVES[b.intent];
    intentBubble(c, mv.intent, mv.power >= 12 || mv.kind === 'wind', fx - 10, fy - 100 * e.size * 1.25 - 34, s.tick);
  }
  if (p.hp > 0 || b.over !== 'lose') {
    if (b.guarding) { c.strokeStyle = '#5a7ce8aa'; c.lineWidth = 4; c.beginPath(); c.arc(VIEW_W * 0.27, VIEW_H * 0.8 - 62, 84, 0, 7); c.stroke(); }
    drawHero(c, p, s.gear, VIEW_W * 0.27, VIEW_H * 0.8 - 68, 144, s.tick + 20, 'back');
  }
  card(c, 10, 44, 190, 54);
  const el = e.weapon ? WEAPON_LABEL[e.weapon] : '';
  text(c, e.name, 20, 58, 15, '#24283a', 'left');
  if (el) text(c, el, 26 + c.measureText(e.name).width, 59, 11, '#5a6178', 'left', false);
  bar(c, 20, 82, 170, b.foeHp, b.foeMaxHp, b.foeHp ? '#3fb36a' : '#dd5a4a', 'HP');
  buffTags(c, b.foeBuffs, 14, 104);
  // Your own HP and battery are in the status line above the canvas.
  buffTags(c, b.myBuffs, 190, 350);
  floorTag(c, s);
}

/** Tiles that move the run forward are green. */
const GO = new Set<string>(['continue', 'rest', 'restart']);
const tileColor = (s: RunState, { act }: Tile) => (act.kind === 'part' ? partColor(act.id) : act.kind === 'item' ? '#3a4a72' : GO.has(act.kind) || (act.kind === 'leaveRest' && s.rested) ? '#2f8f6a' : '#6b6f80');

/** The action tiles under the scene. Tapping one plays it (see main.ts). */
export function drawDeck(c: Ctx, s: RunState) {
  const tiles = deckTiles(s), rects = deckRects(tiles.length, s.phase);
  if (!tiles.length) return;
  const top = rects[0].y - 6;
  c.fillStyle = '#1d2433'; c.fillRect(0, top, VIEW_W, viewH(s.phase) - top);
  tiles.forEach((t, i) => {
    const { x, y, w, h } = rects[i], cx = x + w / 2, cy = y + h / 2;
    c.globalAlpha = t.off ? 0.4 : 1;
    c.fillStyle = tileColor(s, t); rr(c, x, y, w, h, 10); c.fill();
    c.fillStyle = '#ffffff26'; rr(c, x, y, w, 3, 1.5); c.fill();
    // Names break at the space on narrow tiles, so the longest part name stays readable with every slot full.
    const big = !t.sub && t.act.kind !== 'bag';
    const lines = w < 105 ? t.label.split(' ') : [t.label];
    const top = cy - (t.sub ? 9 : 0) - (lines.length - 1) * 7;
    lines.forEach((l, k) => text(c, l, cx, top + k * 14, big ? 17 : 13.5, '#fff'));
    if (t.sub) {
      const icon = t.act.kind === 'part' ? t.act.id : null, sy = y + h - 12;
      if (icon) partIcon(c, icon, cx - 15, sy, 8, 0);
      text(c, t.sub, cx + (icon ? 10 : 0), sy, 12, '#ffffffdd');
    }
  });
  c.globalAlpha = 1;
}

/** Splits text into lines no wider than w, in the current font. */
function wrap(c: Ctx, s: string, w: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > w) { out.push(line); line = word; } else line = next;
  }
  return [...out, line];
}

/** Description card shown while a skill or item is held. Sits above the finger where there is room, else below. */
export function drawInfo(c: Ctx, info: Info, r: Rect, height: number) {
  const w = 300, x = Math.max(8, Math.min(VIEW_W - w - 8, r.x + r.w / 2 - w / 2)), LH = 20;
  c.font = '15px -apple-system, sans-serif';
  const lines = info.lines.flatMap((l) => wrap(c, l, w - 32)), h = 48 + lines.length * LH;
  const y = r.y - h - 12 >= 8 ? r.y - h - 12 : Math.min(height - h - 8, r.y + r.h + 12);
  c.strokeStyle = '#ffd34d'; c.lineWidth = 3; rr(c, r.x, r.y, r.w, r.h, 10); c.stroke();
  c.fillStyle = '#f7f3ea'; c.strokeStyle = '#3a4560'; rr(c, x, y, w, h, 12); c.fill(); c.stroke();
  text(c, info.title, x + 16, y + 21, 17, '#24283a', 'left');
  lines.forEach((l, i) => text(c, l, x + 16, y + 46 + i * LH, 15, '#46506a', 'left', false));
}

/** Body slot and what is in it: amber when the part would push another one out, green when the slot is free. */
function drawSlotTag(c: Ctx, s: RunState, id: PartId, cx: number, y: number, w: number, tall = false) {
  const t = slotTag(s, id), lines = tall && t.swap ? [t.note.slice(0, 8), t.note.slice(9)] : [t.note]; // "replaces" + name
  c.fillStyle = '#141a2bd9'; rr(c, cx - w / 2, y, w, tall ? 48 : 32, 7); c.fill();
  text(c, t.slot, cx, y + 10, 11.5, '#ffffff', 'center', true, w - 6);
  lines.forEach((l, i) => text(c, l, cx, y + 24 + i * 14, tall ? 12 : 11, t.swap ? '#ffc35a' : '#7fe3a8', 'center', true, w - 6));
}

/** Old and new part side by side, over the dimmed scene, with Keep and Swap. price is set in the shop. */
export function drawSwap(c: Ctx, p: SwapPreview, height: number, tick: number, price: number | null) {
  c.fillStyle = '#0b0f1ab8'; c.fillRect(0, 0, VIEW_W, height);
  const { x, y, w, h } = SWAP_CARD, lx = SWAP_KEEP.x + SWAP_KEEP.w / 2, rx = SWAP_GO.x + SWAP_GO.w / 2, mid = VIEW_W / 2;
  card(c, x, y, w, h);
  // green = better, red = worse; the arrow is the way the number moves
  text(c, `${p.slot}: swap parts?`, mid, y + 21, 18, '#24283a');
  for (const [cx, id, tag, fill] of [[lx, p.old, 'Now', '#e4e0d6'], [rx, p.next, 'New', '#fff0c2']] as const) {
    c.fillStyle = fill; rr(c, cx - 76, y + 40, 152, 84, 10); c.fill();
    text(c, tag, cx - 66, y + 53, 12, '#5a6178', 'left');
    partIcon(c, id, cx, y + 73, 23, tick);
    text(c, PARTS[id].name, cx, y + 111, 15, '#24283a', 'center', true, 144);
  }
  c.fillStyle = '#24283a'; c.beginPath(); c.moveTo(mid - 8, y + 64); c.lineTo(mid + 9, y + 75); c.lineTo(mid - 8, y + 86); c.fill();
  p.rows.forEach((r, i) => {
    const ry = y + 143 + i * 24;
    if (i % 2 === 0) { c.fillStyle = '#00000009'; c.fillRect(x + 8, ry - 12, w - 16, 24); }
    text(c, r.old, lx - 24, ry, 15, '#46506a', 'center', true, 100);
    text(c, r.label, mid, ry, 13, '#5a6178', 'center', false);
    text(c, `${r.dir > 0 ? '▲ ' : r.dir < 0 ? '▼ ' : ''}${r.next}`, rx + 24, ry, 15, r.better > 0 ? '#1d7a48' : r.better < 0 ? '#b83228' : '#46506a', 'center', true, 100);
  });
  text(c, `Your ${PARTS[p.old].name} will be thrown away.`, mid, SWAP_KEEP.y - 16, 13, '#5a6178', 'center', false);
  for (const [r, label, fill] of [[SWAP_KEEP, 'Keep', '#6b6f80'], [SWAP_GO, price === null ? 'Swap' : `Swap  ${SCRAP} ${price}`, '#2f8f6a']] as const) {
    c.fillStyle = fill; rr(c, r.x, r.y, r.w, r.h, 10); c.fill();
    text(c, label, r.x + r.w / 2, r.y + r.h / 2, 18, '#fff');
  }
}

/** Brief highlight on whatever was just tapped. */
export function drawTapped(c: Ctx, r: Rect) {
  c.fillStyle = '#ffffff55'; rr(c, r.x, r.y, r.w, r.h, 10); c.fill();
}

function product(c: Ctx, kind: 'item' | 'part', id: string, cx: number, cy: number, tick: number) {
  if (kind === 'part') { partIcon(c, id as PartId, cx, cy, 22, tick); return; }
  c.save(); c.translate(cx, cy); itemIcon(c, id as ItemId); c.restore();
}

/** Each shelf shows the item, its name and its price; tapping it buys it. */
export function drawShop(c: Ctx, s: RunState) {
  garage(c, '#4b5675', '#3e4862', '#b7b4c4', '#a8a5b6');
  // steel shelving unit with an awning
  const mx = 42, my = 44, mw = 276, mh = 342;
  c.fillStyle = '#00000033'; rr(c, mx + 6, my + 10, mw, mh, 8); c.fill();
  c.fillStyle = '#3f6f8f'; rr(c, mx, my, mw, mh, 8); c.fill();
  c.fillStyle = '#1e2a3a'; rr(c, mx + 10, my + 56, mw - 20, 234, 6); c.fill();
  for (let i = 0; i < 11; i++) { c.fillStyle = i % 2 ? '#f7f3ea' : '#e8643c'; c.beginPath(); c.roundRect(mx - 10.5 + i * 27, my - 4, 27, 48, [0, 0, 13, 13]); c.fill(); }
  c.fillStyle = '#1d2433'; rr(c, mx + 62, my + 4, mw - 124, 26, 6); c.fill();
  text(c, 'PARTS SHOP', mx + mw / 2, my + 17, 15, '#ffd34d');
  c.fillStyle = '#8b98ae'; for (const y of [213, 327]) c.fillRect(mx + 10, y, mw - 20, 5);
  s.shop?.forEach((slot, i) => {
    const r = SHOP_SLOTS[i];
    const cx = r.x + r.w / 2, poor = !slot.sold && slot.price > s.scrap;
    c.fillStyle = slot.sold ? '#ffffff08' : '#ffffff1c'; rr(c, r.x, r.y, r.w, r.h, 8); c.fill();
    if (slot.sold) { text(c, 'SOLD', cx, r.y + r.h / 2, 13, '#8f9ab5'); return; }
    c.globalAlpha = poor ? 0.45 : 1;
    product(c, slot.kind, slot.id, r.x + 24, r.y + 25, s.tick);
    // name to the right of the picture, one word per line
    slotLabel(slot).split(' ').forEach((word, k) => text(c, word, r.x + 50, r.y + 18 + k * 16, 13, '#f3efe6', 'left', true, 68));
    if (slot.kind === 'part') drawSlotTag(c, s, slot.id as PartId, cx, r.y + 48, r.w - 6);
    else text(c, ITEMS[slot.id as ItemId].kind === 'gear' ? 'Upgrade, needs no slot' : 'Goes in your toolbox', cx, r.y + 64, 11, '#c5cee0', 'center', false, r.w - 8);
    c.fillStyle = poor ? '#c9cfdb' : '#ffd34d'; rr(c, r.x + 20, r.y + r.h - 23, r.w - 40, 19, 9.5); c.fill();
    text(c, `${SCRAP} ${slot.price}`, cx, r.y + r.h - 13, 13, '#24283a');
    c.globalAlpha = 1;
  });
  hazard(c, mx + 14, my + mh - 40, mw - 28, 12);
  drawHelper(c, 'scooplet', 50, VIEW_H - 34, 74, s.tick);
  drawHero(c, s.hero, s.gear, VIEW_W - 42, VIEW_H - 68, 82, s.tick, 'front');
  floorTag(c, s);
}

export function drawRest(c: Ctx, s: RunState) {
  garage(c, '#35415e', '#2b3650', '#59657f', '#4d5872');
  const cx = VIEW_W / 2, cy = VIEW_H * 0.66;
  // strip lights
  for (const x of [70, 220]) { c.fillStyle = '#fff6d0'; rr(c, x, 46, 70, 8, 4); c.fill(); c.fillStyle = '#fff6d018'; c.beginPath(); c.moveTo(x, 54); c.lineTo(x + 70, 54); c.lineTo(x + 120, cy); c.lineTo(x - 50, cy); c.fill(); }
  // charger: battery gauge fills once repaired
  const full = s.hero.energy / s.hero.maxEnergy;
  c.fillStyle = '#1e2a3a'; rr(c, 24, 150, 62, 128, 8); c.fill();
  c.fillStyle = '#8b98ae'; c.fillRect(44, 143, 22, 7);
  const cells = Math.round(full * 5);
  for (let i = 0; i < 5; i++) { c.fillStyle = i < cells ? (s.rested ? '#6fe0a0' : '#e0a52a') : '#33405a'; rr(c, 33, 252 - i * 23, 44, 17, 3); c.fill(); }
  c.strokeStyle = '#1e2a3a'; c.lineWidth = 6; c.beginPath(); c.moveTo(80, 262); c.bezierCurveTo(120, 330, 90, cy + 10, cx - 60, cy + 4); c.stroke();
  // lift
  c.fillStyle = '#00000044'; c.beginPath(); c.ellipse(cx, cy + 66, 128, 18, 0, 0, 7); c.fill();
  c.strokeStyle = '#8b98ae'; c.lineWidth = 9;
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(cx - d * 74, cy + 58); c.lineTo(cx + d * 74, cy + 16); c.stroke(); }
  c.fillStyle = '#aeb8ca'; rr(c, cx - 112, cy, 224, 18, 5); c.fill();
  hazard(c, cx - 106, cy + 5, 212, 8);
  drawHero(c, s.hero, s.gear, cx, cy - 66, 136, s.tick, s.rested ? 'front' : 'off');
  drawHelper(c, 'bonkbox', 50, VIEW_H - 26, 82, s.tick);
  // welding arm, sparking until the bot is fixed
  const ax = cx + 66, ay = cy - 74 + Math.sin(s.tick / 25) * 4;
  c.strokeStyle = '#e8643c'; c.lineWidth = 11; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(VIEW_W - 22, cy + 40); c.lineTo(VIEW_W - 26, cy - 110); c.lineTo(ax + 14, ay - 26); c.lineTo(ax, ay); c.stroke();
  c.fillStyle = '#ffd34d'; for (const [x, y] of [[VIEW_W - 26, cy - 110], [ax + 14, ay - 26]]) { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
  if (!s.rested) for (let i = 0; i < 9; i++) {
    const t = ((s.tick / 26 + i / 9) % 1), a = i * 2.4;
    c.fillStyle = i % 2 ? '#fff3b0' : '#ffae42'; c.globalAlpha = 1 - t;
    c.fillRect(ax + Math.cos(a) * t * 34, ay + Math.sin(a) * t * 20 + t * t * 30, 3, 3); c.globalAlpha = 1;
  }
  text(c, s.rested ? 'READY TO FIGHT' : 'IN FOR REPAIRS', cx, 104, 16, s.rested ? '#6fe0a0' : '#ffd34d');
  floorTag(c, s);
}

export function drawEnd(c: Ctx, s: RunState) {
  const win = s.phase === 'victory', cx = VIEW_W / 2, by = VIEW_H * 0.7;
  const g = c.createLinearGradient(0, 0, 0, win ? by : VIEW_H);
  g.addColorStop(0, win ? '#5fa8d8' : '#232a3d'); g.addColorStop(1, win ? '#ffe2a6' : '#12151f');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  if (win) {
    // sunrise over hills, and the lab's exit hatch behind you
    const sy = by - 96;
    c.fillStyle = '#fff3c455'; c.beginPath(); c.arc(cx, sy, 96 + Math.sin(s.tick / 40) * 5, 0, 7); c.fill();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(cx, sy, 70, 0, 7); c.fill();
    for (const [x, y, rx, col] of [[50, by + 6, 150, '#8fb886'], [310, by + 10, 170, '#7aa874']] as const) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, 58, 0, 0, 7); c.fill(); }
    c.fillStyle = '#5c9a4a'; c.fillRect(0, by - 6, VIEW_W, VIEW_H - by + 6);
    c.fillStyle = '#4d8640'; for (let i = 0; i < 26; i++) c.fillRect((i * 71) % VIEW_W, by + 4 + ((i * 43) % 118), 3, 8);
    c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, by + 34, 118, 26, 0, 0, 7); c.fill();
    c.fillStyle = '#6d7890'; c.beginPath(); c.ellipse(cx, by + 28, 110, 24, 0, 0, 7); c.fill();
    c.fillStyle = '#aeb8ca'; c.beginPath(); c.ellipse(cx, by + 20, 110, 24, 0, 0, 7); c.fill();
    hazard(c, cx - 62, by + 26, 124, 9);
  } else {
    c.fillStyle = '#1a2030'; for (let x = 0; x <= VIEW_W; x += 60) c.fillRect(x, 0, 2, by - 20);
    c.fillStyle = '#2a3144'; c.fillRect(0, by - 20, VIEW_W, VIEW_H - by + 20);
    for (const [x, y, r] of [[-104, 10, 13], [96, 16, 17], [62, 34, 9], [-66, 36, 8]]) cog(c, cx + x, by + y, r, x);
  }
  const below = TOWER.floors - 1 - s.floor;
  text(c, win ? 'YOU ESCAPED!' : 'LIGHTS OUT', cx, 80, 26, win ? '#1f3350' : '#d8deea');
  text(c, `${win ? 'Out at ground level' : below ? `Reached ${floorLabel(s.floor)}, ${below} ${below === 1 ? 'floor' : 'floors'} below ground` : 'Fell at the exit gate'} · Lv ${s.level}`, cx, 112, 15, win ? '#1f3350' : '#b9c2d8', 'center', false);
  drawHero(c, s.hero, s.gear, cx, by - 80, 160, s.tick, win ? 'front' : 'off');
}

/** After a win (a crate of salvaged parts) and in storage rooms: the picks float above it. */
export function drawReward(c: Ctx, s: RunState) {
  garage(c, '#5f7486', '#516576', '#b9b3a6', '#aaa497');
  const cx = VIEW_W / 2, cy = VIEW_H * 0.66;
  const g = c.createRadialGradient(cx, cy - 60, 10, cx, cy - 60, 170);
  g.addColorStop(0, '#fff6c8cc'); g.addColorStop(1, '#fff6c800');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, cy + 58, 118, 15, 0, 0, 7); c.fill();
  // heap of junk
  const junk = ['#8b98ae', '#6d7890', '#b98a58', '#a3564c', '#5f8aa8'];
  for (const [i, [x, y, w, h, a]] of [[-70, 34, 56, 30, 0.3], [66, 32, 62, 32, -0.25], [-24, 14, 62, 34, -0.2], [32, 6, 54, 30, 0.35], [2, -16, 46, 26, 0.1]].entries()) {
    c.save(); c.translate(cx + x, cy + y); c.rotate(a); c.fillStyle = junk[i]; c.strokeStyle = '#2b3043'; c.lineWidth = 2.5; rr(c, -w / 2, -h / 2, w, h, 4); c.fill(); c.stroke();
    c.fillStyle = '#ffffff55'; c.fillRect(-w / 2 + 5, -h / 2 + 5, w - 10, 3); c.restore();
  }
  cog(c, cx - 50, cy + 6, 17, 0.2); cog(c, cx + 58, cy + 2, 14, 0.5); cog(c, cx + 2, cy + 34, 19, 0.1); cog(c, cx - 98, cy + 44, 11, 0.4); cog(c, cx + 104, cy + 46, 12, 0);
  // the picks: offered parts (after a battle), or part / upgrade / scrap (storage room)
  const picks: [string, () => void, PartId?][] = [];
  if (s.loot) {
    const l = s.loot;
    if (l.part) { const id = l.part; picks.push([PARTS[id].name, () => partIcon(c, id, 0, 0, 27, s.tick), id]); }
    picks.push([ITEMS[l.gear].name, () => { c.scale(1.2, 1.2); itemIcon(c, l.gear); }]);
    picks.push([`${l.scrap} scrap`, () => cog(c, 0, 0, 24, s.tick / 60)]);
  } else if (s.reward) {
    for (const id of s.reward.offers) picks.push([PARTS[id].name, () => partIcon(c, id, 0, 0, 27, s.tick), id]);
    picks.push([`${s.reward.skipScrap} scrap`, () => cog(c, 0, 0, 24, s.tick / 60)]);
  }
  const rects = pickRects(picks.length);
  picks.forEach(([label, art, part], i) => {
    const r = rects[i], x = r.x + r.w / 2, y = r.y + 40 + Math.sin(s.tick / 20 + i) * 3;
    // a plate behind each find marks it as tappable
    c.fillStyle = '#1d243366'; c.strokeStyle = '#ffd34d'; c.lineWidth = 2; rr(c, r.x, r.y, r.w, r.h, 12); c.fill(); c.stroke();
    c.save(); c.translate(x, y); art(); c.restore();
    c.font = 'bold 12px -apple-system, sans-serif';
    const w = Math.min(r.w - 6, c.measureText(label).width + 16);
    c.fillStyle = '#f7f3eaee'; rr(c, x - w / 2, r.y + 82, w, 20, 10); c.fill();
    text(c, label, x, r.y + 92, 12, '#24283a', 'center', true, w - 8);
    if (part) drawSlotTag(c, s, part, x, r.y + 111, r.w - 8, true);
    else if (s.loot && i === picks.length - 2) text(c, 'needs no slot', x, r.y + 126, 11.5, '#ffffff', 'center', true, r.w - 8);
  });
  if (s.loot) drawHelper(c, 'whizzle', 44, VIEW_H - 22, 70, s.tick);
  drawHero(c, s.hero, s.gear, VIEW_W - 44, VIEW_H - 62, 88, s.tick, 'front');
  floorTag(c, s);
}
