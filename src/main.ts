import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { CREATURES, MOVES } from './data/creatures';
import { ROOM } from './data/room';
import {
  TICK_HZ, advanceDialog, awaitingChoice, choose, createGame, endBattle, progressOf, resetProgress, tapTile, update,
} from './logic/game';
import { playerTurn, runAway } from './logic/battle';
import { load, store } from './logic/save';
import { drawBattle, drawRoom } from './ui/draw';

registerSW({ immediate: true });

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const panel = document.getElementById('panel')!;
const state = createGame(load() ?? undefined);

let tile = 40;
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  tile = Math.floor(Math.min((vw - 16) / ROOM.cols, (vh * 0.66) / ROOM.rows));
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${tile * ROOM.cols}px`;
  canvas.style.height = `${tile * ROOM.rows}px`;
  canvas.width = Math.round(tile * ROOM.cols * dpr);
  canvas.height = Math.round(tile * ROOM.rows * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.battle) return;
  if (state.dialog) { advanceDialog(state); return; }
  const r = canvas.getBoundingClientRect();
  tapTile(state, Math.floor((e.clientX - r.left) / tile), Math.floor((e.clientY - r.top) / tile));
});

// ---- panel (DOM) ----
type Btn = { label: string; cls?: string; act: () => void };
let panelKey = '';
function setPanel(key: string, html: string, buttons: Btn[] = [], onBoxTap?: () => void) {
  if (key === panelKey) return;
  panelKey = key;
  panel.innerHTML = html;
  const box = panel.querySelector('.box');
  if (box && onBoxTap) box.addEventListener('pointerdown', (e) => { e.preventDefault(); onBoxTap(); });
  if (buttons.length) {
    const row = document.createElement('div');
    row.className = 'row';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.cls) el.className = b.cls;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); b.act(); });
      row.appendChild(el);
    }
    panel.appendChild(row);
  }
  panel.querySelector('[data-reset]')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (confirm('Start over and pick a new partner?')) resetProgress(state);
  });
}

const esc = (s: string) => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);

function syncPanel() {
  const s = state;
  if (s.battle) {
    const b = s.battle;
    const log = `<div class="box">${b.log.map(esc).join('<br>')}</div>`;
    if (b.over) {
      setPanel(`b-over-${b.turn}-${b.over}`, log, [{ label: 'Continue', act: () => endBattle(s) }]);
    } else {
      const moves = CREATURES[b.player.id].moves.map((m): Btn => ({
        label: MOVES[m].name, cls: MOVES[m].element ?? '', act: () => playerTurn(b, m),
      }));
      setPanel(`b-${b.turn}`, log, [...moves, { label: 'Run', cls: 'no', act: () => runAway(b) }]);
    }
    return;
  }
  const d = s.dialog;
  if (d) {
    const line = esc(d.lines[d.index]);
    if (awaitingChoice(d)) {
      setPanel(`d-${line}-c`, `<div class="box">${line}</div>`,
        [{ label: 'Yes', cls: 'yes', act: () => choose(s, true) }, { label: 'No', cls: 'no', act: () => choose(s, false) }]);
    } else {
      setPanel(`d-${line}`, `<div class="box">${line}<span class="more">tap ▼</span></div>`, [], () => advanceDialog(s));
    }
    return;
  }
  const hint = s.starter
    ? `Your partner is <b>${CREATURES[s.starter].name}</b>. Tap Rook to battle.`
    : 'Tap the floor to walk. Tap a capsule on the table to look inside.';
  const record = s.starter ? `Record: ${s.wins}W / ${s.losses}L` : 'Capsule Lab';
  setPanel(`idle-${s.starter}-${s.wins}-${s.losses}`,
    `<div class="hint">${hint}</div><div class="status"><span>${record}</span>${s.starter ? '<button class="small" data-reset>Start over</button>' : ''}</div>`);
}

// ---- fixed-timestep loop ----
const STEP_MS = 1000 / TICK_HZ;
let acc = 0, last = performance.now(), savedKey = JSON.stringify(progressOf(state));
function frame(now: number) {
  acc += Math.min(250, now - last);
  last = now;
  while (acc >= STEP_MS) { update(state); acc -= STEP_MS; }
  const w = tile * ROOM.cols, h = tile * ROOM.rows;
  if (state.battle) drawBattle(ctx, state.battle, w, h, state.tick);
  else drawRoom(ctx, state, tile);
  syncPanel();
  const key = JSON.stringify(progressOf(state));
  if (key !== savedKey) { savedKey = key; store(progressOf(state)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
