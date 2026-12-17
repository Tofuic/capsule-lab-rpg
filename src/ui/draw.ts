import { CREATURES, CREATURE_IDS, ELEMENT_LABEL, type CreatureId } from '../data/creatures';
import { ENEMIES } from '../data/enemies';
import { ITEMS, type ItemId } from '../data/items';
import { SKILLS, type SkillId } from '../data/skills';
import { ROOM_ICON, ROOM_NAME, TOWER } from '../data/tower';
import type { Room } from '../logic/map';
import { currentRoom, type RunState } from '../logic/run';
import { ENEMY_MOVES, type EnemyId } from '../data/enemies';
import type { Buffs } from '../logic/battle';
import { drawSprite } from './sprites';

type Ctx = CanvasRenderingContext2D;

/** Logical canvas size; scaled to fit the phone in main.ts. */
export const VIEW_W = 360, VIEW_H = 460;

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function text(c: Ctx, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', bold = true) {
  c.fillStyle = color; c.font = `${bold ? 'bold ' : ''}${size}px -apple-system, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}

function room(c: Ctx, wall: string, wallLow: string, floorA: string, floorB: string) {
  c.fillStyle = wall; c.fillRect(0, 0, VIEW_W, VIEW_H * 0.42);
  c.fillStyle = wallLow; c.fillRect(0, VIEW_H * 0.36, VIEW_W, VIEW_H * 0.06);
  const t = 40;
  for (let y = VIEW_H * 0.42, r = 0; y < VIEW_H; y += t, r++) for (let x = 0, k = 0; x < VIEW_W; x += t, k++) {
    c.fillStyle = (r + k) % 2 ? floorA : floorB; c.fillRect(x, y, t, t);
  }
}

function floorTag(c: Ctx, s: RunState) {
  const label = `F${s.floor + 1} · ${ROOM_NAME[currentRoom(s).kind]}${s.partner ? ` · Lv ${s.level}` : ''}`;
  c.font = 'bold 13px -apple-system, sans-serif';
  rr(c, 8, 8, Math.max(150, c.measureText(label).width + 22), 26, 13); c.fillStyle = '#1d2433cc'; c.fill();
  text(c, label, 18, 21, 13, '#f3efe6', 'left');
}

/** Original capsule design: a glass vial with a metal cap and element-colored liquid. */
export function drawCapsule(c: Ctx, cx: number, cy: number, t: number, color: string, full: boolean, glow: boolean) {
  const w = t * 0.32, h = t * 0.56, x = cx - w / 2, y = cy - h / 2;
  if (glow) { c.fillStyle = color + '55'; c.beginPath(); c.arc(cx, cy, t * 0.45, 0, 7); c.fill(); }
  c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(cx, cy + h / 2, w * 0.7, t * 0.06, 0, 0, 7); c.fill();
  c.fillStyle = '#ffffffaa'; rr(c, x, y, w, h, w / 2); c.fill();
  if (full) { c.fillStyle = color; rr(c, x + 2, y + h * 0.35, w - 4, h * 0.65 - 2, w / 2 - 2); c.fill(); }
  c.strokeStyle = '#3a4560'; c.lineWidth = 2; rr(c, x, y, w, h, w / 2); c.stroke();
  c.fillStyle = '#6b7488'; rr(c, x - 2, y - t * 0.06, w + 4, t * 0.11, 3); c.fill();
  c.fillStyle = '#ffffffcc'; c.fillRect(x + w * 0.22, y + h * 0.18, w * 0.14, h * 0.45);
}

export function drawCreature(c: Ctx, id: CreatureId, cx: number, cy: number, size: number, tick: number, back: boolean, asleep = false) {
  const col = CREATURES[id].color;
  const breathe = Math.sin(tick / (asleep ? 40 : 15)) * size * 0.02;
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, cy + size * 0.45, size * 0.4, size * 0.1, 0, 0, 7); c.fill();
  // 2.5D pre-rendered sprite (falls back to the vector shapes below until the sheet has loaded).
  const pose = back ? 'back' : asleep ? 'asleep' : 'front';
  if (drawSprite(c, id, pose, tick / (asleep ? 24 : 12), cx, cy + size * 0.45, size * 0.95)) return;
  c.fillStyle = col; c.strokeStyle = '#2b3043'; c.lineWidth = 3;
  if (id === 'mossling') {
    c.beginPath(); c.ellipse(cx, cy + size * 0.1, size * 0.4, size * 0.33 + breathe, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#3f8f4c';
    for (const [dx, dy] of [[-0.2, 0.2], [0.15, 0.25], [0.05, 0.02]]) { c.beginPath(); c.arc(cx + dx * size, cy + dy * size, size * 0.05, 0, 7); c.fill(); }
    c.fillStyle = '#8fd86a'; c.beginPath();
    c.moveTo(cx, cy - size * 0.2); c.quadraticCurveTo(cx + size * 0.3, cy - size * 0.45, cx + size * 0.05, cy - size * 0.5);
    c.quadraticCurveTo(cx - size * 0.1, cy - size * 0.35, cx, cy - size * 0.2); c.fill(); c.stroke();
  } else if (id === 'emberpup') {
    c.fillStyle = '#ffd25a';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(cx + s * size * 0.12, cy - size * 0.18);
      c.lineTo(cx + s * size * 0.32, cy - size * (0.5 + 0.04 * Math.sin(tick / 4 + s))); c.lineTo(cx + s * size * 0.36, cy - size * 0.08); c.closePath(); c.fill(); c.stroke();
    }
    c.fillStyle = col; c.beginPath(); c.arc(cx, cy + size * 0.08, size * 0.35 + breathe, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#ffe2b8'; c.beginPath(); c.ellipse(cx, cy + size * 0.2, size * 0.18, size * 0.12, 0, 0, 7); c.fill();
  } else {
    c.beginPath(); c.moveTo(cx, cy - size * 0.48);
    c.bezierCurveTo(cx + size * 0.15, cy - size * 0.25, cx + size * 0.42, cy, cx + size * 0.38, cy + size * 0.2);
    c.arc(cx, cy + size * 0.2, size * 0.38 + breathe, 0, Math.PI);
    c.bezierCurveTo(cx - size * 0.42, cy, cx - size * 0.15, cy - size * 0.25, cx, cy - size * 0.48); c.fill(); c.stroke();
    c.fillStyle = '#ffffff88'; c.beginPath(); c.ellipse(cx - size * 0.15, cy - size * 0.02, size * 0.06, size * 0.12, -0.4, 0, 7); c.fill();
  }
  if (back) return;
  c.fillStyle = '#2b3043'; c.strokeStyle = '#2b3043'; c.lineWidth = 2;
  for (const s of [-1, 1]) {
    if (asleep) { c.beginPath(); c.arc(cx + s * size * 0.12, cy + size * 0.04, size * 0.04, 0.2, Math.PI - 0.2); c.stroke(); continue; }
    c.beginPath(); c.arc(cx + s * size * 0.12, cy + size * 0.05, size * 0.045, 0, 7); c.fill();
  }
  if (asleep) return;
  c.fillStyle = '#ffffff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * size * 0.12 + size * 0.015, cy + size * 0.035, size * 0.015, 0, 7); c.fill(); }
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
export const CAPSULE_SPOTS = CREATURE_IDS.map((id, i) => ({ id, x: VIEW_W * (0.28 + i * 0.22), y: VIEW_H * 0.6 }));

export function drawPick(c: Ctx, s: RunState, sel: CreatureId | null) {
  room(c, '#5d6b85', '#6f7e9a', '#e9dfc9', '#e2d6bc');
  // shelves on the back wall
  for (const x of [20, 280]) {
    c.fillStyle = '#8a5a3b'; c.fillRect(x, 50, 60, 90);
    const books = ['#d0574b', '#4f8fd0', '#e0b13c', '#5aa86a', '#9a6bc7'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { c.fillStyle = books[(i + r * 2) % 5]; c.fillRect(x + 5 + i * 10, 56 + r * 42, 8, 34); }
  }
  // stairs up, top-center
  c.fillStyle = '#3e4a63'; c.fillRect(140, 60, 80, 100);
  for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#8792a8' : '#9aa5bb'; c.fillRect(140 + i * 4, 140 - i * 18, 80 - i * 8, 18); }
  text(c, '▲ up', 180, 50, 12, '#d8deea');
  // table
  const tx = 50, ty = VIEW_H * 0.56, tw = VIEW_W - 100;
  c.fillStyle = '#00000022'; rr(c, tx + 3, ty + 8, tw, 50, 10); c.fill();
  c.fillStyle = '#8b5a3c'; rr(c, tx, ty, tw, 50, 10); c.fill();
  c.fillStyle = '#b07a52'; rr(c, tx, ty, tw, 40, 10); c.fill();
  for (const [i, sp] of CAPSULE_SPOTS.entries()) {
    const on = sp.id === sel;
    const bob = on ? 0 : Math.sin(s.tick / 20 + i * 2) * 1.5;
    drawCapsule(c, sp.x, sp.y + bob, 60, CREATURES[sp.id].color, true, on);
  }
  if (sel) {
    card(c, 60, VIEW_H * 0.72, VIEW_W - 120, VIEW_H * 0.26);
    drawCreature(c, sel, VIEW_W / 2, VIEW_H * 0.84, 80, s.tick, false);
  } else {
    text(c, 'Tap a capsule', VIEW_W / 2, VIEW_H * 0.82, 18, '#5d6b85');
  }
  floorTag(c, s);
}

/** Map layout: floor rows bottom (F1) to top, TOWER.lanes columns. Shared with tap hit-testing in main.ts. */
const MAP_TOP = 62, MAP_BOTTOM = VIEW_H - 22, MAP_X0 = 112, MAP_DX = 84;
export const MAP_HIT_R = 22;
export function roomPos(rm: Room): { x: number; y: number } {
  const dy = (MAP_BOTTOM - MAP_TOP) / (TOWER.floors - 1);
  return { x: MAP_X0 + rm.lane * MAP_DX, y: MAP_BOTTOM - rm.floor * dy };
}

const ROOM_COLOR: Record<Room['kind'], string> = {
  pick: '#8a93a8', battle: '#d0574a', treasure: '#d9a23a', shop: '#4f8fd0', rest: '#3fae86', boss: '#8a4fd0',
};

export function drawMap(c: Ctx, s: RunState) {
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#222b45'); g.addColorStop(1, '#46557a'); c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 30; i++) { c.fillStyle = '#ffffff40'; c.fillRect((i * 97) % VIEW_W, (i * 53) % (VIEW_H * 0.6), 2, 2); }
  // tower body behind the rooms
  const left = MAP_X0 - 34, right = MAP_X0 + (TOWER.lanes - 1) * MAP_DX + 34;
  c.fillStyle = '#ffffff10'; rr(c, left, MAP_TOP - 22, right - left, MAP_BOTTOM - MAP_TOP + 40, 14); c.fill();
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
    text(c, `F${f + 1}`, 40, y, 12, f === s.floor ? '#ffd34d' : '#b9c2d8', 'center', f === s.floor);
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
  if (s.partner) {
    const p = roomPos(here);
    drawCreature(c, s.partner.id, p.x + 30, p.y - 4, 30, s.tick, false);
  }
  floorTag(c, s);
}

export function drawBattle(c: Ctx, s: RunState) {
  const b = s.battle!, p = s.partner!, e = ENEMIES[b.enemy];
  const boss = currentRoom(s).kind === 'boss';
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  if (boss) { g.addColorStop(0, '#f2a96b'); g.addColorStop(0.55, '#f6d6a8'); g.addColorStop(1, '#c9b99a'); }
  else { g.addColorStop(0, '#bfe3f2'); g.addColorStop(0.55, '#e8f2d8'); g.addColorStop(1, '#cfe2b0'); }
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.fillStyle = boss ? '#b89f7a' : '#a9c98a';
  c.beginPath(); c.ellipse(VIEW_W * 0.7, VIEW_H * 0.44, 100, 24, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(VIEW_W * 0.3, VIEW_H * 0.84, 110, 26, 0, 0, 7); c.fill();
  const fx = VIEW_W * 0.7, fy = VIEW_H * 0.44;
  drawFoe(c, b.enemy, fx, fy, 100 * e.size, e.color, b.over === 'win', s.tick, b.enraged && Math.floor(s.tick / 20) % 6 === 0);
  if (!b.over) {
    const mv = ENEMY_MOVES[b.intent];
    intentBubble(c, mv.intent, mv.power >= 12 || mv.kind === 'wind', fx - 10, fy - 100 * e.size * 1.25 - 34, s.tick);
  }
  if (p.hp > 0 || b.over !== 'lose') {
    if (b.guarding) { c.strokeStyle = '#5a7ce8aa'; c.lineWidth = 4; c.beginPath(); c.arc(VIEW_W * 0.3, VIEW_H * 0.84 - 52, 70, 0, 7); c.stroke(); }
    drawCreature(c, p.id, VIEW_W * 0.3, VIEW_H * 0.84 - 52, 120, s.tick + 20, true);
  }
  card(c, 10, 44, 190, 54);
  const el = e.element ? ELEMENT_LABEL[e.element] : '';
  text(c, e.name, 20, 58, 15, '#24283a', 'left');
  if (el) text(c, el, 26 + c.measureText(e.name).width, 59, 11, '#5a6178', 'left', false);
  bar(c, 20, 82, 170, b.foeHp, b.foeMaxHp, b.foeHp ? '#3fb36a' : '#dd5a4a', 'HP');
  buffTags(c, b.foeBuffs, 14, 104);
  buffTags(c, b.myBuffs, VIEW_W - 196, VIEW_H * 0.5 - 20);
  card(c, VIEW_W - 200, VIEW_H * 0.5, 190, 72);
  text(c, CREATURES[p.id].name, VIEW_W - 190, VIEW_H * 0.5 + 14, 15, '#24283a', 'left');
  const f = p.hp / p.maxHp;
  bar(c, VIEW_W - 190, VIEW_H * 0.5 + 34, 170, p.hp, p.maxHp, f > 0.5 ? '#3fb36a' : f > 0.2 ? '#e3b23c' : '#dd5a4a', 'HP');
  bar(c, VIEW_W - 190, VIEW_H * 0.5 + 56, 170, p.mp, p.maxMp, '#5a7ce8', 'MP');
  floorTag(c, s);
}

export const SHOP_SLOTS = [0, 1, 2, 3].map((i) => ({ x: 104 + (i % 2) * 80, y: 120 + Math.floor(i / 2) * 104, w: 70, h: 92 }));

function product(c: Ctx, kind: 'item' | 'skill', id: string, cx: number, cy: number) {
  if (kind === 'skill') {
    const el = SKILLS[id as SkillId].element;
    const col = el ? { leaf: '#3f9a52', ember: '#d0662b', tide: '#2f78c4' }[el] : '#7a6bd0';
    c.fillStyle = col; c.beginPath(); c.arc(cx, cy, 20, 0, 7); c.fill();
    c.fillStyle = '#f7f3ea'; c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill();
    c.strokeStyle = '#ffffff88'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 14, -1, 0.2); c.stroke();
    return;
  }
  const it = ITEMS[id as ItemId];
  c.fillStyle = it.color; c.strokeStyle = '#2b3043'; c.lineWidth = 2;
  if (it.kind === 'gear') { c.beginPath(); c.arc(cx, cy, 17, 0, 7); c.lineWidth = 7; c.strokeStyle = it.color; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#2b3043'; c.beginPath(); c.arc(cx, cy, 21, 0, 7); c.stroke(); return; }
  rr(c, cx - 12, cy - 16, 24, 34, 6); c.fill(); c.stroke();
  c.fillStyle = '#f7f3ea'; c.fillRect(cx - 9, cy - 2, 18, 9);
  c.fillStyle = '#6b7488'; c.fillRect(cx - 7, cy - 22, 14, 7);
}

export function drawShop(c: Ctx, s: RunState, sel: number | null) {
  room(c, '#4b5675', '#5c6886', '#d8d3e3', '#cfc9dc');
  // machine body
  const mx = 80, my = 50, mw = 200, mh = 340;
  c.fillStyle = '#00000033'; rr(c, mx + 6, my + 10, mw, mh, 16); c.fill();
  c.fillStyle = '#d0453f'; rr(c, mx, my, mw, mh, 16); c.fill();
  c.fillStyle = '#a3302c'; c.fillRect(mx, my + mh - 50, mw, 8);
  text(c, 'VEND-O-TRON', mx + mw / 2, my + 28, 16, '#fff6dc');
  c.fillStyle = '#1e2a3a'; rr(c, mx + 16, my + 58, mw - 32, 222, 10); c.fill();
  c.fillStyle = '#9fd6ff22'; rr(c, mx + 16, my + 58, mw - 32, 222, 10); c.fill();
  s.shop?.forEach((slot, i) => {
    const r = SHOP_SLOTS[i];
    c.fillStyle = i === sel ? '#ffd34d44' : '#ffffff10'; rr(c, r.x, r.y, r.w, r.h, 8); c.fill();
    if (i === sel) { c.strokeStyle = '#ffd34d'; c.lineWidth = 2; rr(c, r.x, r.y, r.w, r.h, 8); c.stroke(); }
    if (!slot.sold) product(c, slot.kind, slot.id, r.x + r.w / 2, r.y + 38 + Math.sin(s.tick / 30 + i) * 1.5);
    else text(c, 'SOLD', r.x + r.w / 2, r.y + 38, 13, '#8f9ab5');
    c.fillStyle = '#f7f3ea'; rr(c, r.x + 10, r.y + r.h - 24, r.w - 20, 18, 9); c.fill();
    text(c, `◆ ${slot.price}`, r.x + r.w / 2, r.y + r.h - 15, 12, '#24283a');
  });
  c.fillStyle = '#1e2a3a'; rr(c, mx + 40, my + mh - 36, mw - 80, 22, 6); c.fill();
  if (s.partner) drawCreature(c, s.partner.id, VIEW_W - 40, VIEW_H - 50, 48, s.tick, false);
  floorTag(c, s);
}

export function drawRest(c: Ctx, s: RunState) {
  room(c, '#2c3654', '#3a4566', '#3d4766', '#36405e');
  c.fillStyle = '#ffffff22'; c.beginPath(); c.arc(70, 80, 24, 0, 7); c.fill();
  c.fillStyle = '#2c3654'; c.beginPath(); c.arc(80, 74, 22, 0, 7); c.fill();
  // pod
  const cx = VIEW_W / 2, cy = VIEW_H * 0.6;
  c.fillStyle = '#00000044'; c.beginPath(); c.ellipse(cx, cy + 70, 130, 18, 0, 0, 7); c.fill();
  c.fillStyle = '#cfd6e6'; rr(c, cx - 130, cy, 260, 64, 30); c.fill();
  c.fillStyle = '#9aa6c0'; c.fillRect(cx - 110, cy + 44, 220, 6);
  const glow = s.rested ? 0.5 + 0.2 * Math.sin(s.tick / 20) : 0.18;
  c.fillStyle = `rgba(120, 230, 210, ${glow})`; c.beginPath(); c.ellipse(cx, cy + 4, 118, 62, 0, Math.PI, 0); c.fill();
  c.strokeStyle = '#e8f6ff'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy + 4, 118, 62, 0, Math.PI, 0); c.stroke();
  if (s.partner) {
    if (s.rested) {
      drawCreature(c, s.partner.id, cx, cy - 12, 70, s.tick, false, true);
      const z = (s.tick / 40) % 1;
      text(c, 'z', cx + 40 + z * 20, cy - 40 - z * 30, 16 + z * 6, `rgba(255,255,255,${1 - z})`);
    } else {
      drawCreature(c, s.partner.id, cx + 150 - 40, cy + 90, 56, s.tick, false);
    }
  }
  c.fillStyle = s.rested ? '#5ac06a' : '#e3b23c'; c.beginPath(); c.arc(cx + 100, cy + 30, 6, 0, 7); c.fill();
  floorTag(c, s);
}

export function drawEnd(c: Ctx, s: RunState) {
  const win = s.phase === 'victory';
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, win ? '#f6c56b' : '#3b3f52'); g.addColorStop(1, win ? '#f08a6c' : '#232737');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  if (win) for (let i = 0; i < 24; i++) {
    const t = (s.tick / 90 + i / 24) % 1;
    c.fillStyle = ['#ffffff', '#ffe27a', '#7ad0ff', '#9be38a'][i % 4];
    c.fillRect((i * 67) % VIEW_W, t * VIEW_H, 6, 10);
  }
  text(c, win ? 'TOP OF THE TOWER!' : 'CLIMB OVER', VIEW_W / 2, 80, 26, win ? '#3a2410' : '#d8deea');
  text(c, `Reached floor ${s.floor + 1} of ${TOWER.floors} · Lv ${s.level}`, VIEW_W / 2, 116, 15, win ? '#3a2410' : '#b9c2d8', 'center', false);
  if (s.partner) drawCreature(c, s.partner.id, VIEW_W / 2, VIEW_H * 0.56, 130, s.tick, false, !win);
}

const EL_COLOR = { leaf: '#3f9a52', ember: '#d0662b', tide: '#2f78c4' } as const;

function disc(c: Ctx, id: SkillId, x: number, y: number) {
  const el = SKILLS[id].element;
  c.fillStyle = el ? EL_COLOR[el] : SKILLS[id].kind === 'heal' ? '#b5487a' : '#7a6bd0';
  c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill();
  c.fillStyle = '#f7f3ea'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill();
}
function gearRing(c: Ctx, color: string) {
  c.lineWidth = 8; c.strokeStyle = color; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.stroke();
  c.lineWidth = 2; c.strokeStyle = '#2b3043'; c.beginPath(); c.arc(0, 0, 23, 0, 7); c.stroke();
}

export function drawReward(c: Ctx, s: RunState) {
  room(c, '#6b8a6a', '#7d9c7b', '#e8f2d8', '#dfeacb');
  const cx = VIEW_W / 2, cy = VIEW_H * 0.66;
  // glow
  const g = c.createRadialGradient(cx, cy - 40, 10, cx, cy - 40, 150);
  g.addColorStop(0, '#fff6c8cc'); g.addColorStop(1, '#fff6c800');
  c.fillStyle = g; c.fillRect(0, 0, VIEW_W, VIEW_H);
  // chest
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, cy + 58, 90, 14, 0, 0, 7); c.fill();
  c.fillStyle = '#8b5a3c'; rr(c, cx - 80, cy - 10, 160, 66, 8); c.fill();
  c.fillStyle = '#6e4329'; rr(c, cx - 86, cy - 62, 172, 30, 10); c.fill();
  c.fillStyle = '#e0b13c'; c.fillRect(cx - 80, cy + 4, 160, 8); c.fillRect(cx - 10, cy - 10, 20, 30);
  c.fillStyle = '#2a1c12'; rr(c, cx - 74, cy - 18, 148, 14, 4); c.fill();
  // offered skill discs float up (battle reward), or the crate's three picks (treasure)
  if (s.loot) {
    const l = s.loot, picks: [string, () => void][] = [];
    if (l.skill) { const sk = l.skill; picks.push([SKILLS[sk].name, () => disc(c, sk, 0, 0)]); }
    picks.push([ITEMS[l.gear].name, () => gearRing(c, ITEMS[l.gear].color)]);
    picks.push([`${l.chips} chips`, () => { c.fillStyle = '#f0c43c'; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.fill(); text(c, '◆', 0, 1, 16, '#8a5a10'); }]);
    picks.forEach(([label, art], i) => {
      const x = cx + (i - (picks.length - 1) / 2) * 104, y = cy - 120 + Math.sin(s.tick / 20 + i) * 6;
      c.save(); c.translate(x, y); art(); c.restore();
      text(c, label, x, y + 40, 12, '#24283a');
    });
  }
  const offers = s.reward?.offers ?? [];
  offers.forEach((id, i) => {
    const el = SKILLS[id].element;
    const x = cx + (i - (offers.length - 1) / 2) * 90, y = cy - 120 + Math.sin(s.tick / 20 + i) * 6;
    c.fillStyle = el ? EL_COLOR[el] : SKILLS[id].kind === 'heal' ? '#b5487a' : '#7a6bd0';
    c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill();
    c.fillStyle = '#f7f3ea'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill();
    text(c, SKILLS[id].name, x, y + 42, 13, '#24283a');
  });
  for (let i = 0; i < 5; i++) {
    const x = cx - 50 + i * 25, y = cy - 30 - Math.abs(Math.sin(s.tick / 15 + i)) * 10;
    c.fillStyle = '#f0c43c'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
  }
  floorTag(c, s);
}
