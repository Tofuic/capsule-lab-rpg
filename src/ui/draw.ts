import { CREATURES, type CreatureId } from '../data/creatures';
import { ROOM, tileAt } from '../data/room';
import { playerDrawPos, type Dir, type GameState } from '../logic/game';
import type { BattleState } from '../logic/battle';

type Ctx = CanvasRenderingContext2D;

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function drawTile(c: Ctx, ch: string, x: number, y: number, t: number) {
  const px = x * t, py = y * t;
  // floor everywhere first
  c.fillStyle = (x + y) % 2 ? '#e9dfc9' : '#e2d6bc';
  c.fillRect(px, py, t, t);
  if (ch === '#') {
    c.fillStyle = y === 0 ? '#5d6b85' : '#4a5670';
    c.fillRect(px, py, t, t);
    if (y === 0) { c.fillStyle = '#6f7e9a'; c.fillRect(px, py + t * 0.7, t, t * 0.3); }
  } else if (ch === 'S') {
    c.fillStyle = '#8a5a3b'; c.fillRect(px + 2, py + 2, t - 4, t - 4);
    const books = ['#d0574b', '#4f8fd0', '#e0b13c', '#5aa86a', '#9a6bc7'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
      c.fillStyle = books[(i + r * 2 + x) % 5];
      c.fillRect(px + 5 + i * (t - 10) / 5, py + 5 + r * (t - 8) / 2, (t - 10) / 5 - 1, (t - 8) / 2 - 4);
    }
  } else if (ch === 'M') {
    c.fillStyle = '#9aa3b5'; rr(c, px + 3, py + 3, t - 6, t - 6, 6); c.fill();
    c.fillStyle = '#1e2a3a'; c.fillRect(px + t * 0.2, py + t * 0.2, t * 0.6, t * 0.35);
    c.fillStyle = `hsl(${150 + 30 * Math.sin(x)}, 70%, 60%)`; c.fillRect(px + t * 0.25, py + t * 0.28, t * 0.3, t * 0.06);
    c.fillStyle = '#e05a4a'; c.beginPath(); c.arc(px + t * 0.35, py + t * 0.75, t * 0.06, 0, 7); c.fill();
    c.fillStyle = '#5ac06a'; c.beginPath(); c.arc(px + t * 0.6, py + t * 0.75, t * 0.06, 0, 7); c.fill();
  } else if (ch === 'P') {
    c.fillStyle = '#b06a42'; rr(c, px + t * 0.3, py + t * 0.55, t * 0.4, t * 0.35, 4); c.fill();
    c.fillStyle = '#4f9c55';
    for (const [dx, dy, r] of [[0.5, 0.35, 0.22], [0.32, 0.45, 0.16], [0.68, 0.45, 0.16]]) {
      c.beginPath(); c.arc(px + t * dx, py + t * dy, t * r, 0, 7); c.fill();
    }
  } else if (ch === 'D') {
    c.fillStyle = '#7d5638'; c.fillRect(px + 4, py, t - 8, t);
    c.fillStyle = '#c8a46a'; c.fillRect(px + 8, py + t * 0.15, t - 16, t * 0.12);
  }
}

function drawTable(c: Ctx, t: number) {
  const xs = ROOM.tiles[4].indexOf('T'), xe = ROOM.tiles[4].lastIndexOf('T');
  const x = xs * t + 2, y = 4 * t + t * 0.1, w = (xe - xs + 1) * t - 4, h = t * 0.85;
  c.fillStyle = '#00000022'; rr(c, x + 3, y + 6, w, h, 8); c.fill();
  c.fillStyle = '#8b5a3c'; rr(c, x, y, w, h, 8); c.fill();
  c.fillStyle = '#b07a52'; rr(c, x, y, w, h * 0.78, 8); c.fill();
}

/** Original capsule design: a glass vial with a metal cap and element-colored liquid. */
export function drawCapsule(c: Ctx, cx: number, cy: number, t: number, color: string, full: boolean) {
  const w = t * 0.32, h = t * 0.56, x = cx - w / 2, y = cy - h / 2;
  c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(cx, cy + h / 2, w * 0.7, t * 0.06, 0, 0, 7); c.fill();
  c.fillStyle = '#ffffffaa'; rr(c, x, y, w, h, w / 2); c.fill();
  if (full) { c.fillStyle = color; rr(c, x + 2, y + h * 0.35, w - 4, h * 0.65 - 2, w / 2 - 2); c.fill(); }
  c.strokeStyle = '#3a4560'; c.lineWidth = 2; rr(c, x, y, w, h, w / 2); c.stroke();
  c.fillStyle = '#6b7488'; rr(c, x - 2, y - t * 0.06, w + 4, t * 0.11, 3); c.fill();
  c.fillStyle = '#ffffffcc'; c.fillRect(x + w * 0.22, y + h * 0.18, w * 0.14, h * 0.45);
}

function drawPerson(c: Ctx, cx: number, cy: number, t: number, facing: Dir, jacket: string, hair: string, spiky: boolean, step: number) {
  const bob = Math.abs(Math.sin(step * Math.PI)) * t * 0.04;
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, cy + t * 0.38, t * 0.26, t * 0.08, 0, 0, 7); c.fill();
  // legs
  c.fillStyle = '#33384a';
  const sw = Math.sin(step * Math.PI * 2) * t * 0.05;
  c.fillRect(cx - t * 0.13, cy + t * 0.18 - bob, t * 0.1, t * 0.2 + sw);
  c.fillRect(cx + t * 0.03, cy + t * 0.18 - bob, t * 0.1, t * 0.2 - sw);
  // body
  c.fillStyle = jacket; rr(c, cx - t * 0.2, cy - t * 0.08 - bob, t * 0.4, t * 0.32, 8); c.fill();
  // head
  const hy = cy - t * 0.22 - bob;
  c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(cx, hy, t * 0.17, 0, 7); c.fill();
  c.fillStyle = hair;
  if (spiky) {
    c.beginPath(); c.moveTo(cx - t * 0.19, hy - t * 0.02);
    for (let i = 0; i <= 4; i++) c.lineTo(cx - t * 0.19 + i * t * 0.095, hy - t * (i % 2 ? 0.32 : 0.16));
    c.lineTo(cx + t * 0.19, hy - t * 0.02); c.closePath(); c.fill();
  } else {
    c.beginPath(); c.arc(cx, hy - t * 0.03, t * 0.18, Math.PI, 0); c.fill();
    c.fillRect(cx - t * 0.18, hy - t * 0.06, t * 0.36, t * 0.06);
  }
  if (facing === 'up') { c.beginPath(); c.arc(cx, hy, t * 0.17, 0, 7); c.fill(); return; }
  c.fillStyle = '#2a2a35';
  const ex = facing === 'left' ? -t * 0.06 : facing === 'right' ? t * 0.06 : 0;
  if (facing !== 'right') c.fillRect(cx - t * 0.08 + ex, hy + t * 0.01, t * 0.04, t * 0.06);
  if (facing !== 'left') c.fillRect(cx + t * 0.04 + ex, hy + t * 0.01, t * 0.04, t * 0.06);
}

export function drawRoom(c: Ctx, s: GameState, t: number) {
  for (let y = 0; y < ROOM.rows; y++) for (let x = 0; x < ROOM.cols; x++) drawTile(c, tileAt(x, y), x, y, t);
  drawTable(c, t);
  ROOM.capsules.forEach((cap, i) => {
    const full = cap.id !== s.starter && cap.id !== s.rivalStarter;
    const bob = full && !s.starter ? Math.sin(s.tick / 20 + i * 2) * t * 0.03 : 0;
    drawCapsule(c, (cap.x + 0.5) * t, (cap.y + 0.42) * t + bob, t, CREATURES[cap.id].color, full);
  });
  // draw people in y order
  const pp = playerDrawPos(s.player);
  const rv = ROOM.rival, me = s.player;
  const rivalFacing: Dir = me.x === rv.x && me.y === rv.y + 1 ? 'down'
    : me.x === rv.x + 1 && me.y === rv.y ? 'right'
    : me.x === rv.x && me.y === rv.y - 1 ? 'up' : 'left';
  const people = [
    { y: ROOM.rival.y, draw: () => drawPerson(c, (ROOM.rival.x + 0.5) * t, (ROOM.rival.y + 0.45) * t, t, rivalFacing, '#7a4fb5', '#e07b3a', true, 0) },
    { y: pp.y, draw: () => drawPerson(c, (pp.x + 0.5) * t, (pp.y + 0.45) * t, t, s.player.facing, '#2f8f9d', '#5a3a2a', false, s.player.moving ? s.player.t : 0) },
  ].sort((a, b) => a.y - b.y);
  people.forEach((p) => p.draw());
  // nudge marker over rival once a starter is chosen
  if (s.starter && !s.dialog) {
    const bx = (ROOM.rival.x + 0.5) * t, by = (ROOM.rival.y - 0.35) * t + Math.sin(s.tick / 10) * 3;
    c.fillStyle = '#ffd34d'; c.strokeStyle = '#3a4560'; c.lineWidth = 2;
    rr(c, bx - t * 0.13, by - t * 0.2, t * 0.26, t * 0.28, 6); c.fill(); c.stroke();
    c.fillStyle = '#3a4560'; c.font = `bold ${t * 0.22}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('!', bx, by - t * 0.06);
  }
}

export function drawCreature(c: Ctx, id: CreatureId, cx: number, cy: number, size: number, tick: number, back: boolean) {
  const col = CREATURES[id].color;
  const breathe = Math.sin(tick / 15) * size * 0.02;
  c.fillStyle = '#00000030'; c.beginPath(); c.ellipse(cx, cy + size * 0.45, size * 0.4, size * 0.1, 0, 0, 7); c.fill();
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
  c.fillStyle = '#2b3043';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * size * 0.12, cy + size * 0.05, size * 0.045, 0, 7); c.fill(); }
  c.fillStyle = '#ffffff'; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * size * 0.12 + size * 0.015, cy + size * 0.035, size * 0.015, 0, 7); c.fill(); }
}

function hpBar(c: Ctx, x: number, y: number, w: number, label: string, hp: number, max: number) {
  c.fillStyle = '#f7f3ea'; c.strokeStyle = '#3a4560'; c.lineWidth = 3;
  rr(c, x, y, w, 52, 10); c.fill(); c.stroke();
  c.fillStyle = '#24283a'; c.font = 'bold 16px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
  c.fillText(label, x + 10, y + 7);
  c.textAlign = 'right'; c.font = '13px sans-serif'; c.fillText(`${hp}/${max}`, x + w - 10, y + 9);
  const f = hp / max;
  c.fillStyle = '#c9cfdb'; rr(c, x + 10, y + 32, w - 20, 10, 5); c.fill();
  c.fillStyle = f > 0.5 ? '#3fb36a' : f > 0.2 ? '#e3b23c' : '#dd5a4a';
  if (f > 0) { rr(c, x + 10, y + 32, (w - 20) * f, 10, 5); c.fill(); }
}

export function drawBattle(c: Ctx, b: BattleState, w: number, h: number, tick: number) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#bfe3f2'); g.addColorStop(0.55, '#e8f2d8'); g.addColorStop(1, '#cfe2b0');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const size = Math.min(w, h) * 0.34;
  c.fillStyle = '#a9c98a';
  c.beginPath(); c.ellipse(w * 0.7, h * 0.36, size * 0.75, size * 0.2, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(w * 0.3, h * 0.8, size * 0.85, size * 0.22, 0, 0, 7); c.fill();
  if (b.foe.hp > 0 || b.over !== 'win') drawCreature(c, b.foe.id, w * 0.7, h * 0.36 - size * 0.4, size * 0.9, tick, false);
  if (b.player.hp > 0 || b.over !== 'lose') drawCreature(c, b.player.id, w * 0.3, h * 0.8 - size * 0.45, size * 1.05, tick + 20, true);
  const bw = Math.min(w * 0.52, 220);
  hpBar(c, 10, 10, bw, `Rook's ${CREATURES[b.foe.id].name}`, b.foe.hp, b.foe.maxHp);
  hpBar(c, w - bw - 10, h * 0.5, bw, CREATURES[b.player.id].name, b.player.hp, b.player.maxHp);
}
