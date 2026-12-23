import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { CREATURES, CREATURE_IDS, ELEMENT_LABEL, type CreatureId } from './data/creatures';
import { ITEMS, type ItemId } from './data/items';
import { SKILLS, type SkillId } from './data/skills';
import { LEVELS, changeCues, musicFor, snap, turnCues, type AudioPrefs, type Level } from './logic/audio';
import { GUARD_MP, MP_REGEN, intentLabel, skillLabel, type TurnEvent } from './logic/battle';
import { ROOM_ICON, ROOM_LABEL } from './data/tower';
import {
  TICK_HZ, buy, guard, canBuy, canLearn, canTakeLoot, canUseSkill, currentRoom, endBattle, goTo, itemCount, leaveRest, leaveShop,
  newRun, nextRooms, pickPartner, rest, roomTitle, slotLabel, summitPod, takeChips, takeLoot, takeSkill, toggleBag, update, useItem,
  useSkill, type RunState,
} from './logic/run';
import { load, store } from './logic/save';
import { CAPSULE_SPOTS, MAP_HIT_R, SHOP_SLOTS, VIEW_H, VIEW_W, roomPos, drawBattle, drawEnd, drawMap, drawPick, drawRest, drawReward, drawShop } from './ui/draw';
import { getPrefs, initAudio, playCues, setMusic, setPrefs } from './ui/audio';
import { loadSprites } from './ui/sprites';

registerSW({ immediate: true });

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const panel = document.getElementById('panel')!;
const stage = document.getElementById('stage')!;
const seed = () => (Date.now() * 2654435761) | 0;
let state: RunState = load() ?? newRun(seed());

/** Runs one player action and plays the matching sounds: battle events first, else whatever changed, else a plain tap. */
function perform(act: () => TurnEvent[] | void) {
  const before = snap(state);
  const turn = act();
  const cues = turn?.length ? turnCues(turn) : changeCues(before, snap(state));
  playCues(cues.length ? cues : [{ id: 'tap', at: 0 }]);
}

// UI-only selection state (not saved)
let pickSel: CreatureId | null = null;
let shopSel: number | null = null;

let scale = 1;
const PANEL_MIN = 370;
function resize() {
  // Width comes from the letterboxed column (#stage), not the window, so desktop doesn't stretch.
  const vw = stage.clientWidth || window.innerWidth, vh = window.innerHeight;
  // Reserve PANEL_MIN px below the canvas so the battle panel (HUD, log, 3 button rows) always fits on short screens.
  scale = Math.max(0.4, Math.min((vw - 16) / VIEW_W, (vh * 0.56) / VIEW_H, (vh - PANEL_MIN) / VIEW_H));
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  canvas.width = Math.round(VIEW_W * scale * dpr);
  canvas.height = Math.round(VIEW_H * scale * dpr);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  // Map from displayed CSS box to logical VIEW_W x VIEW_H (independent of rounding/DPR).
  const x = ((e.clientX - r.left) * VIEW_W) / r.width, y = ((e.clientY - r.top) * VIEW_H) / r.height;
  if (state.phase === 'pick') {
    const hit = CAPSULE_SPOTS.find((p) => Math.abs(p.x - x) < 34 && Math.abs(p.y - y) < 44);
    if (hit) perform(() => { pickSel = hit.id; });
  } else if (state.phase === 'map') {
    const hit = nextRooms(state).find((rm) => { const p = roomPos(rm); return Math.hypot(p.x - x, p.y - y) < MAP_HIT_R; });
    if (hit) perform(() => { goTo(state, hit.id); shopSel = null; });
  } else if (state.phase === 'shop') {
    const i = SHOP_SLOTS.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (i >= 0) perform(() => { shopSel = i; });
  }
});

// ---- panel (DOM) ----
type Btn = { label: string; cls?: string; off?: boolean; act: () => TurnEvent[] | void };
let panelKey = '';
function setPanel(html: string, rows: Btn[][]) {
  const s = state, p = s.partner;
  const hud = p
    ? `<div class="hud"><span>❤ ${p.hp}/${p.maxHp}</span><span>✦ ${p.mp}/${p.maxMp} MP</span><span>◆ ${s.chips}</span>${s.phase === 'victory' || s.phase === 'defeat' ? '' : '<button class="small" data-reset>Give up</button>'}</div>`
    : `<div class="hud"><span>${roomTitle(currentRoom(s))}</span></div>`;
  const key = hud + html + JSON.stringify(rows.map((r) => r.map((b) => [b.label, b.cls, b.off])));
  if (key === panelKey) return;
  panelKey = key;
  panel.innerHTML = hud + html;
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
    if (confirm('Give up this climb and start over from the ground floor?')) perform(restart);
  });
}

function restart() {
  state = newRun(seed());
  pickSel = null;
  shopSel = null;
}

const esc = (s: string) => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);
const box = (inner: string) => `<div class="box">${inner}</div>`;
const skillCls = (id: SkillId) => SKILLS[id].element ?? (SKILLS[id].kind === 'heal' ? 'heal' : '');

function syncPanel() {
  const s = state;
  switch (s.phase) {
    case 'pick': {
      const info = pickSel
        ? (() => {
          const c = CREATURES[pickSel];
          return `<b>${c.name}</b> · ${ELEMENT_LABEL[c.element]}<br>${esc(c.blurb)}<div class="stats">HP ${c.hp} · MP ${c.mp} · ATK ${c.atk} · DEF ${c.def}<br>Skills: ${c.skills.map((k) => SKILLS[k].name).join(', ')}</div>`;
        })()
        : esc(s.msg);
      const rows: Btn[][] = [CREATURE_IDS.map((id) => ({ label: CREATURES[id].name, cls: `slot ${CREATURES[id].element}${id === pickSel ? ' sel' : ''}`, act: () => { pickSel = id; } }))];
      if (pickSel) { const id = pickSel; rows.push([{ label: `Choose ${CREATURES[id].name}`, cls: 'yes', act: () => { pickPartner(s, id); pickSel = null; } }]); }
      setPanel(box(info), rows);
      return;
    }
    case 'map': {
      const here = currentRoom(s), opts = nextRooms(s);
      const dir = (lane: number) => (opts.length < 2 ? '▲' : lane < here.lane ? '◀' : lane > here.lane ? '▶' : '▲');
      const p = s.partner!;
      setPanel(box(`${esc(s.msg)}<div class="stats">Lv ${s.level} · ATK ${p.atk} · DEF ${p.def}${s.gear.length ? ` · Gear: ${s.gear.map((g) => ITEMS[g].name).join(', ')}` : ''}<br>Pick a room on floor ${here.floor + 2}. Tap it on the map or below.</div>`),
        [opts.map((rm) => ({ label: `${dir(rm.lane)} ${ROOM_ICON[rm.kind]} ${ROOM_LABEL[rm.kind]}`, cls: `yes room-${rm.kind}`, act: () => { goTo(s, rm.id); shopSel = null; } }))]);
      return;
    }
    case 'battle': {
      const b = s.battle!, p = s.partner!;
      const log = box(b.log.map(esc).join('<br>'));
      if (b.over) { setPanel(log, [[{ label: 'Continue', cls: 'yes', act: () => endBattle(s) }]]); return; }
      if (b.bagOpen) {
        const items = (Object.keys(s.bag) as ItemId[]).filter((id) => itemCount(s, id) > 0);
        const rows: Btn[][] = [items.map((id) => ({ label: `${ITEMS[id].name} ×${itemCount(s, id)}`, act: () => useItem(s, id) }))];
        if (!items.length) rows[0] = [{ label: 'Bag is empty', off: true, act: () => {} }];
        rows.push([{ label: 'Back', cls: 'no', act: () => toggleBag(s) }]);
        setPanel(log, rows);
        return;
      }
      const skills = p.skills.map((id): Btn => ({ label: skillLabel(id), cls: skillCls(id), off: !canUseSkill(s, id), act: () => useSkill(s, id) }));
      const info = box(`<div class="intent">Next foe move: <b>${esc(intentLabel(b))}</b></div>${b.log.map(esc).join('<br>')}`);
      setPanel(info, [skills.slice(0, 2), ...(skills.length > 2 ? [skills.slice(2)] : []), [
        { label: `Guard · +${GUARD_MP + MP_REGEN} MP`, cls: 'no', act: () => guard(s) },
        { label: 'Bag', cls: 'no', act: () => toggleBag(s) },
      ]]);
      return;
    }
    case 'reward': {
      const r = s.reward!;
      const list = r.offers.map((id) => `<b>${SKILLS[id].name}</b> (${SKILLS[id].mp} MP): ${esc(SKILLS[id].desc)}`).join('<br>');
      const rows: Btn[][] = [r.offers.map((id) => ({ label: `Learn ${SKILLS[id].name}`, cls: skillCls(id), off: !canLearn(s, id), act: () => takeSkill(s, id) }))];
      rows.push([{ label: `Take ◆ ${r.skipChips} instead`, cls: 'no', act: () => takeChips(s) }]);
      setPanel(box(`${esc(s.msg)}<div class="stats">${list}</div>`), rows);
      return;
    }
    case 'treasure': {
      const l = s.loot!;
      const lines = [
        l.skill ? `<b>${SKILLS[l.skill].name}</b> disc (${SKILLS[l.skill].mp} MP): ${esc(SKILLS[l.skill].desc)}` : 'No skill disc you can learn.',
        `<b>${ITEMS[l.gear].name}</b>: ${esc(ITEMS[l.gear].desc)}`,
        `<b>◆ ${l.chips}</b> chips for the vending machines.`,
      ];
      setPanel(box(`${esc(s.msg)}<div class="stats">${lines.join('<br>')}</div>`), [[
        ...(l.skill ? [{ label: `Learn ${SKILLS[l.skill].name}`, cls: skillCls(l.skill), off: !canTakeLoot(s, 'skill'), act: () => takeLoot(s, 'skill') }] : []),
        { label: `Wear ${ITEMS[l.gear].name}`, cls: 'yes', act: () => takeLoot(s, 'gear') },
        { label: `Take ◆ ${l.chips}`, cls: 'no', act: () => takeLoot(s, 'chips') },
      ]]);
      return;
    }
    case 'shop': {
      const shop = s.shop!;
      const sel = shopSel !== null ? shop[shopSel] : null;
      let info = esc(s.msg);
      if (sel) {
        const desc = sel.kind === 'item' ? ITEMS[sel.id as ItemId].desc : `Skill disc. ${SKILLS[sel.id as SkillId].desc} Costs ${SKILLS[sel.id as SkillId].mp} MP.`;
        info = `<b>${slotLabel(sel)}</b> · ◆ ${sel.price}<br>${esc(desc)}${sel.sold ? '<div class="stats">Sold out.</div>' : ''}`;
      }
      const bag = (Object.keys(s.bag) as ItemId[]).map((id) => `${ITEMS[id].name} ×${itemCount(s, id)}`).join(', ');
      if (bag) info += `<div class="stats">Bag: ${bag}</div>`;
      const slots = shop.map((sl, i): Btn => ({ label: sl.sold ? 'Sold' : slotLabel(sl), cls: `slot${i === shopSel ? ' sel' : ''}`, act: () => { shopSel = i; } }));
      const i = shopSel;
      setPanel(box(info), [slots, [
        { label: sel ? `Buy ◆ ${sel.price}` : 'Pick a slot', cls: 'yes', off: i === null || !canBuy(s, i), act: () => { if (i !== null) buy(s, i); } },
        { label: 'Leave', cls: 'no', act: () => { leaveShop(s); shopSel = null; } },
      ]]);
      return;
    }
    case 'rest':
      setPanel(box(esc(s.msg)), [[
        ...(s.rested ? [] : [{ label: summitPod(s) ? 'Rest (full heal)' : 'Rest (+50% HP, full MP)', cls: 'yes', act: () => rest(s) }]),
        { label: s.rested ? 'Onward' : 'Skip', cls: s.rested ? 'yes' : 'no', act: () => leaveRest(s) },
      ]]);
      return;
    case 'victory':
    case 'defeat': {
      const p = s.partner;
      const sum = p ? `<div class="stats">${CREATURES[p.id].name} · Skills: ${p.skills.map((k) => SKILLS[k].name).join(', ')}<br>Chips left: ◆ ${s.chips}${s.gear.length ? ` · Gear: ${s.gear.map((g) => ITEMS[g].name).join(', ')}` : ''}</div>` : '';
      setPanel(box(esc(s.msg) + sum), [[{ label: 'Climb again', cls: 'yes', act: restart }]]);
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
    case 'shop': drawShop(ctx, s, shopSel); break;
    case 'rest': drawRest(ctx, s); break;
    case 'reward':
    case 'treasure': drawReward(ctx, s); break;
    default: drawEnd(ctx, s);
  }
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
  draw();
  syncPanel();
  const m = musicFor(state);
  setMusic(m.track, m.rate);
  const key = JSON.stringify({ ...state, tick: 0 });
  if (key !== savedKey) { savedKey = key; store(state); }
  requestAnimationFrame(frame);
}
loadSprites();
initAudio();
requestAnimationFrame(frame);
