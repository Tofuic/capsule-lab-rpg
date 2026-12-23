import { INSTRUMENTS, SFX, TRACKS, type Instrument, type Layer, type SfxId, type Track, type TrackId } from '../data/audio';
import { AUDIO_KEY, LEVELS, compile, parsePrefs, serializePrefs, stepSeconds, type AudioPrefs, type Cue, type DrumId, type Score } from '../logic/audio';
import { nextRandom } from '../logic/rng';

// Web Audio playback. Nodes are created per note and freed by the browser once they stop.

type Ctx = BaseAudioContext;
/** Notes are queued this far ahead, so a slow frame never causes a gap. */
const LOOKAHEAD_S = 0.3, TIMER_MS = 80, FADE_S = 0.25;
/** Ceiling for each bus at volume "High". */
const MUSIC_BUS = 1, SFX_BUS = 1.1;

function noiseBuffer(ctx: Ctx, seconds: number, shape: (t: number) => number, seed: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const [v, s] = nextRandom(seed); seed = s; d[i] = (v * 2 - 1) * shape(i / n); }
  return buf;
}

/** The mixing desk: music and sfx buses, shared reverb, limiter. Works on live and offline contexts. */
export interface Desk { ctx: Ctx; music: GainNode; sfx: GainNode; reverb: AudioNode; noise: AudioBuffer }
export function makeDesk(ctx: Ctx): Desk {
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.15;
  // The compressor lets fast attacks through, so leave headroom after it: the loudest boss turn at High must stay below 1.0.
  const out = ctx.createGain();
  out.gain.value = 0.82;
  limit.connect(out); out.connect(ctx.destination);
  const music = ctx.createGain(), sfx = ctx.createGain(), reverb = ctx.createConvolver(), wet = ctx.createGain();
  reverb.buffer = noiseBuffer(ctx, 1.1, (t) => (1 - t) ** 3, 7);
  wet.gain.value = 0.7;
  music.connect(limit); sfx.connect(limit);
  reverb.connect(wet); wet.connect(music);
  return { ctx, music, sfx, reverb, noise: noiseBuffer(ctx, 1, () => 1, 11) };
}

function playNote(d: Desk, out: AudioNode, wetOut: AudioNode, inst: Instrument, hz: number, t: number, dur: number): void {
  const { ctx } = d, env = ctx.createGain(), end = t + dur, stop = end + inst.release * 5;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(inst.gain, t + inst.attack);
  env.gain.setTargetAtTime(inst.gain * inst.sustain, t + inst.attack, inst.decay);
  env.gain.setTargetAtTime(0, Math.max(end, t + inst.attack), inst.release);
  let head: AudioNode = env;
  if (inst.cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = inst.cutoff;
    f.connect(env); head = f;
  }
  for (const p of inst.partials) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = p.wave; o.frequency.value = hz * p.ratio; o.detune.value = p.detune ?? 0; g.gain.value = p.gain;
    o.connect(g); g.connect(head);
    o.start(t); o.stop(stop);
  }
  env.connect(out);
  if (inst.wet) { const w = ctx.createGain(); w.gain.value = inst.wet; env.connect(w); w.connect(wetOut); }
}

function playLayer(d: Desk, out: AudioNode, l: Layer, t0: number): void {
  const { ctx } = d, t = t0 + (l.at ?? 0), end = t + l.dur, attack = l.attack ?? 0.003, env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(l.gain, t + attack);
  env.gain.exponentialRampToValueAtTime(0.001, end);
  const glide = (p: AudioParam) => { p.setValueAtTime(l.f0, t); if (l.f1) p.exponentialRampToValueAtTime(l.f1, end); };
  let src: AudioScheduledSourceNode;
  if (l.src === 'noise') {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    n.buffer = d.noise; n.loop = true;
    f.type = l.filter ?? 'lowpass'; f.Q.value = l.q ?? 0.7; glide(f.frequency);
    n.connect(f); f.connect(env); src = n;
  } else {
    const o = ctx.createOscillator();
    o.type = l.src; glide(o.frequency); o.connect(env); src = o;
  }
  env.connect(out);
  src.start(t); src.stop(end + 0.02);
}

/** Struck sheet metal: inharmonic partials. */
const CLANK: Layer[] = [{ src: 'triangle', f0: 1240, f1: 1215, dur: 0.16, gain: 0.07 }, { src: 'triangle', f0: 1985, f1: 1960, dur: 0.1, gain: 0.05 }, { src: 'noise', f0: 3200, f1: 1800, dur: 0.04, gain: 0.1, filter: 'bandpass', q: 1.5 }];
const DRUMS: Record<DrumId, Layer[]> = {
  k: [{ src: 'triangle', f0: 190, f1: 52, dur: 0.16, gain: 0.5 }, { src: 'noise', f0: 1800, f1: 300, dur: 0.03, gain: 0.16, filter: 'lowpass' }],
  s: [{ src: 'noise', f0: 2400, f1: 1500, dur: 0.13, gain: 0.26, filter: 'bandpass', q: 0.7 }, { src: 'triangle', f0: 260, f1: 180, dur: 0.07, gain: 0.16 }],
  c: CLANK,
  h: [{ src: 'noise', f0: 8000, dur: 0.04, gain: 0.07, filter: 'highpass' }],
};

export function playSfx(d: Desk, id: SfxId, t: number): void {
  for (const l of SFX[id] as Layer[]) playLayer(d, d.sfx, l, t);
}

/** Plays one track; call pump() often enough to stay ahead of the clock. */
export class Player {
  private score: Score;
  private track: Track;
  private i = 0;
  /** Context time and step position of the last tempo change; note times are measured from here. */
  private t0: number;
  private step0 = 0;
  private loopBase = 0;
  private rate = 1;
  private out: GainNode;
  private wet: GainNode;
  done = false;

  constructor(private d: Desk, readonly id: TrackId, start: number) {
    this.track = TRACKS[id];
    this.score = compile(this.track);
    this.t0 = start;
    this.out = d.ctx.createGain(); this.wet = d.ctx.createGain();
    this.out.gain.value = this.wet.gain.value = this.track.gain;
    this.out.connect(d.music); this.wet.connect(d.reverb);
  }

  private timeOf(step: number): number { return this.t0 + (step - this.step0) * stepSeconds(this.track, this.rate); }

  /** Changes tempo from the next unqueued note onward. */
  setRate(rate: number): void {
    if (rate === this.rate || this.done) return;
    const step = this.loopBase + this.score.events[this.i].step;
    this.t0 = this.timeOf(step); this.step0 = step; this.rate = rate;
  }

  /** Queues every note that starts before `until` (context time). */
  pump(until: number): void {
    const now = this.d.ctx.currentTime, sec = stepSeconds(this.track, this.rate);
    while (!this.done) {
      const e = this.score.events[this.i], t = this.timeOf(this.loopBase + e.step);
      if (t >= until) return;
      // Skip notes whose time already passed (long main-thread stall) instead of bunching them up.
      if (t >= now - 0.05) {
        if (e.kind === 'note') playNote(this.d, this.out, this.wet, INSTRUMENTS[e.inst], e.hz, Math.max(t, now), e.len * sec * 0.92);
        else for (const l of DRUMS[e.drum]) playLayer(this.d, this.out, l, Math.max(t, now));
      }
      if (++this.i >= this.score.events.length) {
        this.i = 0; this.loopBase += this.score.steps;
        if (!this.track.loop) this.done = true;
      }
    }
  }

  stop(): void {
    this.done = true;
    const t = this.d.ctx.currentTime;
    for (const g of [this.out, this.wet]) { g.gain.setValueAtTime(this.track.gain, t); g.gain.linearRampToValueAtTime(0, t + FADE_S); }
    setTimeout(() => { this.out.disconnect(); this.wet.disconnect(); }, FADE_S * 1000 + 300);
  }
}

// ---------- live engine ----------
let ctx: AudioContext | null = null;
let desk: Desk | null = null;
let player: Player | null = null;
let want: { track: TrackId | null; rate: number } = { track: null, rate: 1 };
let prefs: AudioPrefs = (() => { try { return parsePrefs(localStorage.getItem(AUDIO_KEY)); } catch { return parsePrefs(null); } })();

const silent = () => !prefs.music && !prefs.sfx;

function applyVolume(): void {
  if (!ctx || !desk) return;
  desk.music.gain.setTargetAtTime(LEVELS[prefs.music].gain * MUSIC_BUS, ctx.currentTime, 0.03);
  desk.sfx.gain.setTargetAtTime(LEVELS[prefs.sfx].gain * SFX_BUS, ctx.currentTime, 0.03);
}

/** Creates or resumes the context. iOS only allows this from inside a tap, and re-suspends after calls, Siri or app switches. */
function wake(): void {
  if (document.hidden || silent()) return;
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    // 'ambient' = mix with the player's own music and obey the iPhone silent switch. Must be set before the context starts.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    try { if (session) session.type = 'ambient'; } catch { /* not supported */ }
    ctx = new AudioContext();
    desk = makeDesk(ctx);
    desk.music.gain.value = LEVELS[prefs.music].gain * MUSIC_BUS;
    desk.sfx.gain.value = LEVELS[prefs.sfx].gain * SFX_BUS;
  }
  // Safari adds a non-standard 'interrupted' state, so test for "not running" rather than 'suspended'.
  if (ctx.state !== 'running') ctx.resume().catch(() => { /* retried on the next tap */ });
}

function pump(): void {
  if (!ctx || !desk || ctx.state !== 'running') return;
  const track = prefs.music ? want.track : null;
  if ((player?.id ?? null) !== track) {
    player?.stop();
    player = track ? new Player(desk, track, ctx.currentTime + 0.12) : null;
  }
  player?.setRate(want.rate);
  player?.pump(ctx.currentTime + LOOKAHEAD_S);
}

export function initAudio(): void {
  // The game acts on pointerdown, but WebKit may only count the end of a touch as the unlocking gesture, so try on both.
  // Listeners stay attached: a phone call or app switch can suspend audio at any time.
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx?.suspend().catch(() => { /* already closed */ });
    else if (ctx) wake();
  });
  setInterval(pump, TIMER_MS);
}

export function setMusic(track: TrackId | null, rate: number): void { want = { track, rate }; }

export function playCues(cues: Cue[]): void {
  if (!ctx || !desk || !prefs.sfx) return;
  // While locked the clock is frozen, so the first tap's sound is queued and plays as soon as iOS unlocks audio.
  for (const c of cues) playSfx(desk, c.id, ctx.currentTime + 0.005 + c.at);
}

export const getPrefs = (): AudioPrefs => prefs;
export function setPrefs(p: AudioPrefs): void {
  prefs = p;
  try { localStorage.setItem(AUDIO_KEY, serializePrefs(p)); } catch { /* private mode */ }
  applyVolume();
  if (silent()) ctx?.suspend().catch(() => { /* already closed */ });
  else wake();
}
