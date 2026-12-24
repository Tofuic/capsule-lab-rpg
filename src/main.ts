import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { SLOTS, SLOT_LABEL, WEAPON_LABEL } from './data/hero';
import { ITEMS, type ItemId } from './data/items';
import { PARTS, type PartId, type StarterId } from './data/parts';
import { LEVELS, changeCues, musicFor, snap, turnCues, type AudioPrefs, type Level } from './logic/audio';
import { classOf, partsOf, type TurnEvent } from './logic/battle';
import { ROOM_ICON, ROOM_LABEL } from './data/tower';
import {
  TICK_HZ, buy, guard, canBuy, currentRoom, endBattle, goTo, itemCount, leaveRest, leaveShop,
  newRun, nextRooms, replaces, rest, roomTitle, slotLabel, finalPit, takeScrap, takeLoot, takePart, takeStarter, lootPicks, toggleBag, update, useItem,
  usePart, type Phase, type RunState,
} from './logic/run';
import { battleTiles, deckRects, hitNearest, hitRect, pickRects, SHOP_SLOTS, VIEW_W, itemInfo, partInfo, tileInfo, viewH, type Info, type Rect, type TileAct } from './logic/deck';
import { NARRATOR } from './data/narrator';
import { narrate } from './logic/narrator';
import { load, store } from './logic/save';
import { STARTER_SPOTS, SCRAP, MAP_HIT_R, roomPos, drawBattle, drawInfo, drawTapped, drawEnd, drawMap, drawPick, drawRest, drawReward, drawShop } from './ui/draw';
import { getPrefs, initAudio, playCues, setMusic, setPrefs } from './ui/audio';
import { loadSprites } from './ui/sprites';

registerSW({ immediate: true });

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const panel = document.getElementById('panel')!;
const stage = document.getElementById('stage')!;
const game = document.getElementById('game')!;
const status = document.getElementById('status')!;
const seed = () => (Date.now() * 2654435761) | 0;
let state: RunState = load() ?? newRun(seed());

/** Runs one player action and plays the matching sounds: battle events first, else whatever changed, else a plain tap. */
function perform(act: () => TurnEvent[] | void) {
  const before = snap(state), scene = sceneKey();
  const turn = act();
  if (sceneKey() !== scene) { shopNote = null; lockUntil = performance.now() + TAP_LOCK_MS; }
  const cues = turn?.length ? turnCues(turn) : changeCues(before, snap(state));
  playCues(cues.length ? cues : [{ id: 'tap', at: 0 }]);
}

// UI-only selection state (not saved)
let pickSel: StarterId | null = null;
let shopNote: string | null = null;
/** One tap buys or takes things, so a double tap must not carry over into the scene that just opened. */
const TAP_LOCK_MS = 350;
let lockUntil = 0;
const sceneKey = () => `${state.phase}${state.battle?.over ?? ''}`;

let scale = 1;
/** Px kept free below the canvas for the text panel. Scenes whose choices are all on the canvas need less. */
const PANEL_MIN: Partial<Record<Phase, number>> = { battle: 200, map: 236, shop: 236 };
const PANEL_MIN_DEFAULT = 210;
let sizedFor: Phase | null = null;
function resize() {
  const phase = state.phase, VIEW_H = viewH(phase);
  sizedFor = phase;
  // Width comes from the letterboxed column (#stage), not the window, so desktop doesn't stretch.
  const pad = getComputedStyle(game);
  const vw = stage.clientWidth || window.innerWidth;
  const vh = game.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom) - status.offsetHeight - 8;
  scale = Math.max(0.4, Math.min((vw - 16) / VIEW_W, (vh - (PANEL_MIN[phase] ?? PANEL_MIN_DEFAULT)) / VIEW_H));
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  canvas.width = Math.round(VIEW_W * scale * dpr);
  canvas.height = Math.round(VIEW_H * scale * dpr);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- touch on the canvas: tap = do it, hold = explain it ----
/** Something on the canvas that reacts to a finger. */
interface Hot { r: Rect; info: Info | null; act: (() => TurnEvent[] | void) | null }
const HOLD_MS = 350;
let press: { id: number; hot: Hot; scene: string; since: number } | null = null;
const held = () => !!press?.hot.info && performance.now() - press.since >= HOLD_MS;

/** Everything touchable in the current scene. The map is handled in hotAt, by distance. */
function hotspots(): Hot[] {
  const s = state;
  switch (s.phase) {
    case 'pick': return STARTER_SPOTS.map((p) => ({ r: { x: p.x - 54, y: p.y - 34, w: 108, h: 110 }, info: partInfo(s, p.id), act: () => { pickSel = p.id; } }));
    case 'battle': {
      const tiles = battleTiles(s), rects = deckRects(tiles.length);
      return tiles.map((t, i) => ({ r: rects[i], info: tileInfo(s, t), act: t.off ? null : () => play(t.act) }));
    }
    case 'shop': return s.shop!.flatMap((slot, i): Hot[] => (slot.sold ? [] : [{
      r: SHOP_SLOTS[i],
      info: slot.kind === 'part' ? partInfo(s, slot.id as PartId) : itemInfo(slot.id as ItemId),
      act: () => {
        shopNote = canBuy(s, i) ? null : `${slotLabel(slot)} costs ${SCRAP} ${slot.price}. You need ${slot.price - s.scrap} more.`;
        buy(s, i);
      },
    }]));
    case 'reward': {
      const { offers } = s.reward!, rects = pickRects(offers.length + 1);
      return [
        ...offers.map((id, i): Hot => ({ r: rects[i], info: partInfo(s, id), act: () => takePart(s, id) })),
        { r: rects[offers.length], info: SCRAP_INFO, act: () => takeScrap(s) },
      ];
    }
    case 'treasure': {
      const l = s.loot!, picks = lootPicks(s), rects = pickRects(picks.length);
      return picks.map((k, i) => ({ r: rects[i], info: k === 'part' ? partInfo(s, l.part!) : k === 'gear' ? itemInfo(l.gear) : SCRAP_INFO, act: () => takeLoot(s, k) }));
    }
    default: return [];
  }
}
const SCRAP_INFO: Info = { title: 'Scrap', lines: ['Money for the parts shops.'] };

function play(a: TileAct): TurnEvent[] | void {
  switch (a.kind) {
    case 'part': return usePart(state, a.id);
    case 'item': return useItem(state, a.id);
    case 'guard': return guard(state);
    case 'bag': return toggleBag(state);
    case 'continue': return endBattle(state);
  }
}

function hotAt(e: PointerEvent): Hot | null {
  const box = canvas.getBoundingClientRect();
  // Map from displayed CSS box to logical view pixels (independent of rounding/DPR).
  const x = ((e.clientX - box.left) * VIEW_W) / box.width, y = ((e.clientY - box.top) * viewH(state.phase)) / box.height;
  if (state.phase === 'map') {
    const opts = nextRooms(state), rm = opts[hitNearest(opts.map(roomPos), x, y, MAP_HIT_R)];
    if (!rm) return null;
    const p = roomPos(rm);
    return { r: { x: p.x - 20, y: p.y - 20, w: 40, h: 40 }, info: null, act: () => goTo(state, rm.id) };
  }
  const hots = hotspots();
  return hots[hitRect(hots.map((h) => h.r), x, y)] ?? null;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (press || performance.now() < lockUntil) return;
  const hot = hotAt(e);
  if (hot) press = { id: e.pointerId, hot, scene: sceneKey(), since: performance.now() };
});
canvas.addEventListener('pointerup', (e) => {
  if (press?.id !== e.pointerId) return;
  const { hot, scene } = press, wasHeld = held();
  press = null;
  // Lifting after a hold only closes the card; sliding off first cancels the tap.
  const end = hotAt(e);
  if (wasHeld || !hot.act || scene !== sceneKey() || !end || end.r.x !== hot.r.x || end.r.y !== hot.r.y) return;
  perform(hot.act);
});
canvas.addEventListener('pointercancel', (e) => { if (press?.id === e.pointerId) press = null; });
// iOS starts its own long-press (magnifier, selection, callout) from the touch event, not the pointer event.
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- status line (HP, battery, scrap; always visible) ----
const [hpBar, batteryBar] = status.querySelectorAll<HTMLElement>('.meter'), scrapEl = status.querySelector<HTMLElement>('.scrap')!;
let statusKey = '';
function syncStatus() {
  const { hp, maxHp, energy, maxEnergy } = state.hero, key = [hp, maxHp, energy, maxEnergy, state.scrap].join();
  if (key === statusKey) return;
  statusKey = key;
  for (const [el, icon, v, max] of [[hpBar, '♥\uFE0E', hp, maxHp], [batteryBar, '⚡\uFE0E', energy, maxEnergy]] as const) {
    el.querySelector('i')!.style.width = `${(100 * v) / max}%`;
    el.querySelector('span')!.textContent = `${icon} ${v}/${max}`;
    el.setAttribute('aria-valuenow', String(v));
    el.setAttribute('aria-valuemax', String(max));
  }
  hpBar.classList.toggle('mid', hp <= maxHp * 0.5 && hp > maxHp * 0.2);
  hpBar.classList.toggle('low', hp <= maxHp * 0.2);
  scrapEl.textContent = `${SCRAP} ${state.scrap}`;
}

// ---- panel (DOM) ----
type Btn = { label: string; cls?: string; off?: boolean; act: () => TurnEvent[] | void };
let panelKey = '';
function setPanel(html: string, rows: Btn[][]) {
  const s = state, over = s.phase === 'victory' || s.phase === 'defeat';
  const quit = s.phase === 'pick' || over ? '' : '<button class="small" data-reset>Give up</button>';
  html = `<div class="ohm"><i>${NARRATOR.icon}</i><span><b>${NARRATOR.name}</b> ${esc(narrate(s))}</span>${quit}</div>${html}`;
  const key = html + JSON.stringify(rows.map((r) => r.map((b) => [b.label, b.cls, b.off])));
  if (key === panelKey) return;
  panelKey = key;
  panel.innerHTML = html;
  panel.classList.toggle('battle', s.phase === 'battle');
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'row';
    for (const b of r) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.cls) el.className = b.cls;
      el.disabled = !!b.off;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!b.off) perform(b.act); });
      row.appendChild(el);
    }
    panel.appendChild(row);
  }
  panel.querySelector('[data-reset]')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (confirm('Give up this run and wake up on the scrap heap again?')) perform(restart);
  });
}

function restart() {
  state = newRun(seed());
  pickSel = null;
  shopNote = null;
}

const esc = (s: string) => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);
const box = (inner: string) => `<div class="box">${inner}</div>`;
const hint = (what: string) => `<div class="hint">${what} · Hold for details</div>`;
const upgrades = () => (state.gear.length ? ` · Upgrades: ${state.gear.map((g) => ITEMS[g].name).join(', ')}` : '');

function syncPanel() {
  const s = state;
  switch (s.phase) {
    case 'pick': {
      const rows: Btn[][] = [];
      if (pickSel) { const id = pickSel; rows.push([{ label: `Fit the ${PARTS[id].name}`, cls: 'yes', act: () => { takeStarter(s, id); pickSel = null; } }]); }
      setPanel(box(esc(s.msg)) + hint('Tap a part to try it on'), rows);
      return;
    }
    case 'map': {
      const here = currentRoom(s), opts = nextRooms(s);
      const p = s.hero;
      setPanel(box(`${esc(s.msg)}<div class="stats">Lv ${s.level} · ATK ${p.atk} · DEF ${p.def} · ${WEAPON_LABEL[classOf(p)!]} class${upgrades()}<br>${SLOTS.filter((k) => p.slots[k]).map((k) => `${SLOT_LABEL[k]}: ${PARTS[p.slots[k]!].name}`).join(' · ')}<br>Tap a stop for round ${here.floor + 2}: ${opts.map((rm) => `${ROOM_ICON[rm.kind]} ${ROOM_LABEL[rm.kind]}`).join(' · ')}</div>`), []);
      return;
    }
    case 'battle': {
      // The foe's next move is the bubble on the canvas, the actions are the tiles below it.
      setPanel(box(s.battle!.log.map(esc).join('<br>')) + (s.battle!.over ? '' : hint('Tap to use')), []);
      return;
    }
    case 'reward':
    case 'treasure':
      setPanel(box(esc(s.msg)) + hint('Tap one to take it'), []);
      return;
    case 'shop': {
      const bag = (Object.keys(s.bag) as ItemId[]).map((id) => `${ITEMS[id].name} ×${itemCount(s, id)}`).join(', ');
      setPanel(box(`${esc(shopNote ?? s.msg)}${bag ? `<div class="stats">Toolbox: ${bag}</div>` : ''}`) + hint('Tap to buy'), [[{ label: 'Leave', cls: 'no', act: () => leaveShop(s) }]]);
      return;
    }
    case 'rest':
      setPanel(box(esc(s.msg)), [[
        ...(s.rested ? [] : [{ label: finalPit(s) ? 'Full repair and charge' : 'Repair +50% HP, full charge', cls: 'yes', act: () => rest(s) }]),
        { label: s.rested ? 'Onward' : 'Skip', cls: s.rested ? 'yes' : 'no', act: () => leaveRest(s) },
      ]]);
      return;
    case 'victory':
    case 'defeat': {
      const p = s.hero;
      const sum = `<div class="stats">${partsOf(p).map((k) => PARTS[k].name).join(', ')}<br>Scrap left: ${SCRAP} ${s.scrap}${upgrades()}</div>`;
      setPanel(box(esc(s.msg) + sum), [[{ label: 'Wake up again', cls: 'yes', act: restart }]]);
      return;
    }
  }
}

function draw() {
  const s = state;
  switch (s.phase) {
    case 'pick': drawPick(ctx, s, pickSel); break;
    case 'map': drawMap(ctx, s); break;
    case 'battle': drawBattle(ctx, s); break;
    case 'shop': drawShop(ctx, s); break;
    case 'rest': drawRest(ctx, s); break;
    case 'reward':
    case 'treasure': drawReward(ctx, s); break;
    default: drawEnd(ctx, s);
  }
  if (press && held()) drawInfo(ctx, press.hot.info!, press.hot.r, viewH(s.phase));
  else if (press?.hot.act) drawTapped(ctx, press.hot.r);
}

// ---- sound settings (button over the canvas, opens a small sheet) ----
const soundBtn = document.getElementById('sound')!, sheet = document.getElementById('sound-sheet')!;
function syncSound() {
  const p = getPrefs();
  soundBtn.classList.toggle('off', !p.music && !p.sfx);
  soundBtn.setAttribute('aria-expanded', String(!sheet.hidden));
  for (const el of sheet.querySelectorAll<HTMLButtonElement>('[data-level]')) {
    const on = p[el.dataset.bus as keyof AudioPrefs] === Number(el.dataset.level);
    el.classList.toggle('sel', on);
    el.setAttribute('aria-pressed', String(on));
  }
}
for (const [bus, label] of [['music', 'Music'], ['sfx', 'Sounds']] as const) {
  const row = document.createElement('div');
  row.className = 'levels';
  row.append(Object.assign(document.createElement('span'), { textContent: label }));
  LEVELS.forEach((l, i) => {
    const el = document.createElement('button');
    el.textContent = l.label;
    el.dataset.bus = bus; el.dataset.level = String(i);
    el.setAttribute('aria-label', `${label} ${l.label}`);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setPrefs({ ...getPrefs(), [bus]: i as Level });
      playCues([{ id: 'tap', at: 0 }]);
      syncSound();
    });
    row.append(el);
  });
  sheet.append(row);
}
soundBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); sheet.hidden = !sheet.hidden; playCues([{ id: 'tap', at: 0 }]); syncSound(); });
// Tapping anywhere else closes the sheet (and still does whatever was tapped).
window.addEventListener('pointerdown', (e) => {
  if (!sheet.hidden && !(e.target as Element).closest('#sound, #sound-sheet')) { sheet.hidden = true; syncSound(); }
});
syncSound();

// ---- fixed-timestep loop ----
const STEP_MS = 1000 / TICK_HZ;
let acc = 0, last = performance.now(), savedKey = '';
function frame(now: number) {
  acc += Math.min(250, now - last);
  last = now;
  while (acc >= STEP_MS) { update(state); acc -= STEP_MS; }
  if (sizedFor !== state.phase) resize();
  draw();
  syncPanel();
  syncStatus();
  const m = musicFor(state);
  setMusic(m.track, m.rate);
  const key = JSON.stringify({ ...state, tick: 0 });
  if (key !== savedKey) { savedKey = key; store(state); }
  requestAnimationFrame(frame);
}
loadSprites();
initAudio();
requestAnimationFrame(frame);
