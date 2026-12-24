/**
 * All music and sound effects, as data. Everything is synthesized at runtime (src/ui/audio.ts),
 * so there are no audio files to download, license or cache.
 */

// ---------- instruments ----------
export interface Partial_ { wave: OscillatorType; /** Frequency multiple of the note. */ ratio: number; gain: number; /** Cents. */ detune?: number }
export interface Instrument {
  partials: Partial_[];
  gain: number;
  /** Seconds. */
  attack: number;
  /** Time constant (s) of the fall from peak to sustain level. */
  decay: number;
  /** Level held until note-off, 0..1 of peak. */
  sustain: number;
  /** Time constant (s) after note-off. */
  release: number;
  /** Low-pass cutoff (Hz). Omit for none. */
  cutoff?: number;
  /** Send level to the shared reverb, 0..1. */
  wet: number;
}

// Phone speakers roll off below ~250 Hz, so basses carry harmonics instead of relying on the fundamental.
export const INSTRUMENTS = {
  bell: { partials: [{ wave: 'sine', ratio: 1, gain: 1 }, { wave: 'sine', ratio: 3, gain: 0.22 }, { wave: 'sine', ratio: 5.4, gain: 0.06 }], gain: 0.2, attack: 0.004, decay: 0.35, sustain: 0.08, release: 0.25, wet: 0.4 },
  flute: { partials: [{ wave: 'triangle', ratio: 1, gain: 1 }, { wave: 'sine', ratio: 2, gain: 0.25 }], gain: 0.2, attack: 0.03, decay: 0.25, sustain: 0.6, release: 0.08, wet: 0.3 },
  chip: { partials: [{ wave: 'square', ratio: 1, gain: 0.7 }, { wave: 'square', ratio: 1, gain: 0.4, detune: 9 }], gain: 0.095, attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.05, cutoff: 3400, wet: 0.2 },
  brass: { partials: [{ wave: 'sawtooth', ratio: 1, gain: 0.7 }, { wave: 'sawtooth', ratio: 1, gain: 0.6, detune: -11 }], gain: 0.12, attack: 0.02, decay: 0.3, sustain: 0.65, release: 0.07, cutoff: 2600, wet: 0.25 },
  marimba: { partials: [{ wave: 'sine', ratio: 1, gain: 1 }, { wave: 'sine', ratio: 4, gain: 0.25 }], gain: 0.25, attack: 0.003, decay: 0.16, sustain: 0.02, release: 0.1, wet: 0.25 },
  pluck: { partials: [{ wave: 'triangle', ratio: 1, gain: 1 }, { wave: 'square', ratio: 2, gain: 0.08 }], gain: 0.1, attack: 0.003, decay: 0.12, sustain: 0.05, release: 0.06, cutoff: 4000, wet: 0.2 },
  pad: { partials: [{ wave: 'triangle', ratio: 1, gain: 0.8 }, { wave: 'triangle', ratio: 1, gain: 0.6, detune: 8 }], gain: 0.045, attack: 0.18, decay: 0.6, sustain: 0.8, release: 0.3, cutoff: 1800, wet: 0.45 },
  bass: { partials: [{ wave: 'triangle', ratio: 1, gain: 1 }, { wave: 'square', ratio: 2, gain: 0.14 }], gain: 0.24, attack: 0.005, decay: 0.25, sustain: 0.5, release: 0.05, cutoff: 1400, wet: 0 },
  growl: { partials: [{ wave: 'sawtooth', ratio: 1, gain: 0.8 }, { wave: 'square', ratio: 2, gain: 0.25 }], gain: 0.17, attack: 0.004, decay: 0.18, sustain: 0.45, release: 0.04, cutoff: 1100, wet: 0 },
} satisfies Record<string, Instrument>;
export type InstrumentId = keyof typeof INSTRUMENTS;

// ---------- music ----------
/**
 * One track. A bar has stepsPerBar sixteenth-note steps.
 *  chords  one string per bar: "<bass root> <voicing notes low to high>"
 *  lead    one string per bar: "<note>:<steps>" tokens, "." = rest; steps must fill the bar
 *  bass    pattern per bar: r root, f fifth, o octave, - hold previous, . rest
 *  arp     pattern per bar: digit = index into the voicing (wraps up an octave), . rest
 *  drums   pattern per bar: k kick, s snare, h hat, c metal clank (x = hit, . = rest)
 */
export interface Track {
  bpm: number;
  stepsPerBar: number;
  /** Delay of every odd step, as a fraction of a step. */
  swing?: number;
  chords: string[];
  lead: string[];
  leadInst: InstrumentId;
  bass?: string;
  bassInst?: InstrumentId;
  arp?: string;
  arpInst?: InstrumentId;
  pad?: boolean;
  drums?: Partial<Record<'k' | 's' | 'h' | 'c', string>>;
  /** false = play once (jingle), then stop. */
  loop: boolean;
  /** Overall level trim. */
  gain: number;
}

export const TRACKS = {
  /** Waking up at the bottom of the lab: lonely, curious, a little hope at the end. */
  wake: {
    bpm: 84, stepsPerBar: 16, loop: true, gain: 1, leadInst: 'bell', arpInst: 'pluck', bassInst: 'bass', pad: true,
    chords: ['D3 F4 A4 C5', 'Bb2 D4 F4 A4', 'F2 C4 F4 A4', 'C3 C4 E4 G4', 'D3 F4 A4 C5', 'Bb2 D4 F4 A4', 'G2 D4 F4 Bb4', 'C3 C4 E4 G4'],
    lead: [
      'A4:4 D5:4 E5:8', 'F5:6 E5:2 D5:8', 'C5:4 F5:4 A5:8', 'G5:12 .:4',
      'A5:6 G5:2 E5:4 D5:4', 'F5:8 D5:8', 'Bb4:4 D5:4 F5:4 D5:4', 'E5:12 .:4',
    ],
    bass: 'r-------....f---', arp: '0...1...2...1...', drums: { h: '....x.......x...' },
  },
  /** Lab map, storage and rewards: a steady climb to the next floor. */
  road: {
    bpm: 116, stepsPerBar: 16, loop: true, gain: 1, leadInst: 'flute', arpInst: 'pluck', bassInst: 'bass', pad: true,
    chords: [
      'A2 C4 E4 G4', 'D3 D4 F#4 A4', 'A2 C4 E4 G4', 'D3 D4 F#4 A4', 'F2 C4 F4 A4', 'G2 B3 D4 G4', 'A2 C4 E4 A4', 'E2 B3 D4 G#4',
      'F2 C4 F4 A4', 'G2 B3 D4 G4', 'A2 C4 E4 A4', 'C3 C4 E4 G4', 'F2 C4 F4 A4', 'G2 B3 D4 G4', 'E2 B3 E4 G#4', 'E2 B3 D4 G#4',
    ],
    lead: [
      'A4:3 C5:3 E5:2 D5:4 C5:4', 'D5:6 A4:2 F#4:4 A4:4', 'A4:3 C5:3 E5:2 G5:4 E5:4', 'F#5:8 D5:4 .:4',
      'A5:3 G5:3 F5:2 C5:4 F5:4', 'G5:3 F5:3 D5:2 B4:4 D5:4', 'C5:4 B4:4 A4:8', 'B4:4 D5:4 G#4:4 .:4',
      'C5:8 A4:8', 'D5:8 B4:8', 'E5:12 D5:2 C5:2', 'G5:8 E5:8',
      'F5:4 E5:4 C5:8', 'D5:4 G5:4 B5:8', 'B5:4 G#5:4 E5:8', '.:16',
    ],
    bass: 'r--.r-..f--.o-..', arp: '0.120.120.120.12', drums: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.', c: '..............x.' },
  },
  /** Fights: driving, with struck metal in the beat. */
  battle: {
    bpm: 150, stepsPerBar: 16, loop: true, gain: 1.3, leadInst: 'chip', arpInst: 'pluck', bassInst: 'growl',
    chords: [
      'D2 D4 F4 A4', 'D2 D4 F4 A4', 'Bb2 D4 F4 Bb4', 'C3 C4 E4 G4', 'D2 D4 F4 A4', 'D2 D4 F4 A4', 'Bb2 D4 F4 Bb4', 'A2 C#4 E4 A4',
      'G2 D4 G4 Bb4', 'D2 D4 F4 A4', 'G2 D4 G4 Bb4', 'A2 C#4 E4 A4', 'Bb2 D4 F4 Bb4', 'C3 C4 E4 G4', 'D2 D4 F4 A4', 'A2 C#4 E4 A4',
    ],
    lead: [
      'D5:3 D5:1 F5:2 A5:2 G5:2 F5:2 E5:2 F5:2', 'D5:6 A4:2 D5:4 .:4', 'F5:3 F5:1 Bb5:2 A5:2 G5:2 F5:2 D5:4', 'E5:3 E5:1 G5:4 C5:4 E5:4',
      'D5:3 D5:1 F5:2 A5:2 G5:2 F5:2 E5:2 F5:2', 'D6:6 C6:2 A5:4 .:4', 'Bb5:4 A5:2 G5:2 F5:4 G5:4', 'E5:4 C#5:4 A4:4 C#5:4',
      'G5:6 Bb5:2 D6:8', 'A5:6 F5:2 D5:8', 'G5:4 A5:4 Bb5:4 G5:4', 'A5:12 .:4',
      'D6:4 Bb5:4 F5:4 Bb5:4', 'C6:4 G5:4 E5:4 G5:4', 'A5:3 G5:3 F5:2 E5:2 F5:2 D5:4', 'C#5:4 E5:4 A5:4 .:4',
    ],
    bass: 'r.r.o.r.r.r.o.f.', arp: '0121012101210121', drums: { k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', c: '..x.......x..x..' },
  },
  /** Grand Compactor. Speeds up in overdrive (ENRAGE_RATE). */
  boss: {
    bpm: 156, stepsPerBar: 16, loop: true, gain: 1.2, leadInst: 'brass', arpInst: 'chip', bassInst: 'growl', pad: true,
    chords: [
      'E2 E4 G4 B4', 'F2 F4 A4 C5', 'E2 E4 G4 B4', 'D2 D4 F#4 A4', 'E2 E4 G4 B4', 'F2 F4 A4 C5', 'G2 D4 G4 B4', 'B2 D#4 F#4 B4',
      'A2 E4 A4 C5', 'E2 E4 G4 B4', 'C3 E4 G4 C5', 'B2 D#4 F#4 B4', 'A2 E4 A4 C5', 'F2 F4 A4 C5', 'B2 D#4 F#4 B4', 'B2 D#4 F#4 A4',
    ],
    lead: [
      'E5:6 B4:2 E5:4 G5:4', 'F5:6 E5:2 C5:8', 'E5:6 B4:2 E5:4 B5:4', 'A5:4 F#5:4 D5:8',
      'E5:2 .:2 E5:2 G5:2 B5:4 G5:4', 'C6:6 A5:2 F5:8', 'B5:4 G5:4 D5:4 G5:4', 'F#5:6 D#5:2 B4:8',
      'A5:8 E5:4 C5:4', 'B5:8 G5:4 E5:4', 'C6:4 B5:4 G5:4 E5:4', 'D#5:4 F#5:4 B5:8',
      'C6:4 A5:4 E5:4 A5:4', 'A5:4 C6:4 F5:8', 'B5:3 A5:3 F#5:2 D#5:4 F#5:4', 'B4:12 .:4',
    ],
    bass: 'r.rrr.rrr.rro.f.', arp: '0...2...1...2...', drums: { k: 'x..x..x.x..x..x.', s: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx', c: 'x.....x.....x...' },
  },
  /** Parts shop: lazy workshop swing. */
  shop: {
    bpm: 108, stepsPerBar: 16, swing: 0.25, loop: true, gain: 1, leadInst: 'marimba', arpInst: 'pluck', bassInst: 'bass', pad: true,
    chords: ['F2 E4 A4 C5', 'D3 C4 F#4 A4', 'G2 D4 F4 Bb4', 'C3 E4 G4 Bb4', 'A2 E4 G4 C5', 'D3 C4 F#4 A4', 'G2 D4 F4 Bb4', 'C3 E4 G4 Bb4'],
    lead: [
      'A5:3 C6:3 A5:2 G5:2 E5:2 .:4', 'F#5:3 A5:3 C6:2 A5:4 .:4', 'Bb5:3 A5:3 G5:2 D5:4 F5:4', 'E5:6 G5:2 Bb5:4 .:4',
      'C6:3 B5:3 A5:2 G5:4 E5:4', 'F#5:4 A5:4 D5:4 .:4', 'G5:3 F5:3 D5:2 Bb4:4 D5:4', 'C5:4 E5:4 G5:4 .:4',
    ],
    bass: 'r--.f-..o--.f-..', arp: '..1...2...1..2..', drums: { k: 'x.....x.x.......', s: '...x......x.....', h: 'x.x.x.x.x.x.x.x.', c: '......x.........' },
  },
  /** Repair bay: a music-box waltz while the welder works. */
  rest: {
    bpm: 80, stepsPerBar: 12, loop: true, gain: 1, leadInst: 'bell', arpInst: 'pluck', bassInst: 'bass', pad: true,
    chords: ['G2 B3 D4 G4', 'E2 B3 E4 G4', 'C3 C4 E4 G4', 'D3 C4 D4 F#4', 'G2 B3 D4 G4', 'C3 C4 E4 G4', 'D3 C4 D4 F#4', 'G2 B3 D4 G4'],
    lead: ['D5:4 B5:4 A5:4', 'G5:8 E5:4', 'E5:4 G5:4 C6:4', 'A5:12', 'B5:4 A5:4 G5:4', 'E5:8 C5:4', 'D5:4 F#5:4 A5:4', 'G5:12'],
    bass: 'r-----------', arp: '....1.2.1.2.',
  },
  /** Won the Grand Final. Plays once. */
  victory: {
    bpm: 132, stepsPerBar: 16, loop: false, gain: 1, leadInst: 'brass', arpInst: 'bell', bassInst: 'bass', pad: true,
    chords: ['C3 C4 E4 G4', 'F2 C4 F4 A4', 'G2 B3 D4 G4', 'C3 C4 E4 G4'],
    lead: ['G4:2 C5:2 E5:2 G5:6 E5:4', 'A5:4 F5:4 C6:8', 'B5:3 A5:3 G5:2 D6:8', 'C6:16'],
    bass: 'r---r---r---f---', arp: '0.1.2.3.4.3.2.1.', drums: { k: 'x.......x.......', s: '....x.......x.xx', h: 'x.x.x.x.x.x.x.x.' },
  },
  /** Shut down. Plays once. */
  defeat: {
    bpm: 96, stepsPerBar: 16, loop: false, gain: 1, leadInst: 'flute', bassInst: 'bass', pad: true,
    chords: ['D3 D4 F4 A4', 'G2 D4 G4 Bb4', 'A2 C#4 E4 A4', 'D3 D4 F4 A4'],
    lead: ['A5:4 G5:4 F5:8', 'G5:4 F5:4 D5:8', 'E5:8 C#5:8', 'D5:16'],
    bass: 'r---------------',
  },
} satisfies Record<string, Track>;
export type TrackId = keyof typeof TRACKS;

/** Tempo multiplier once the boss is in overdrive. */
export const ENRAGE_RATE = 1.12;

// ---------- sound effects ----------
/** One layer: an oscillator or filtered noise gliding from f0 to f1 (Hz) while fading out. */
export interface Layer {
  src: OscillatorType | 'noise';
  f0: number;
  f1?: number;
  /** Seconds. */
  dur: number;
  gain: number;
  /** Start offset, seconds. */
  at?: number;
  /** Fade-in, seconds (default 0.003). */
  attack?: number;
  /** Noise only: filter shape and Q. */
  filter?: BiquadFilterType;
  q?: number;
}

/** Rising or falling run of short notes. */
const run = (src: Layer['src'], freqs: number[], step: number, dur: number, gain: number, at = 0): Layer[] =>
  freqs.map((f0, i) => ({ src, f0, dur, gain, at: at + i * step }));

export const SFX = {
  // interface
  tap: [{ src: 'triangle', f0: 880, f1: 660, dur: 0.05, gain: 0.16 }],
  step: [{ src: 'noise', f0: 900, f1: 500, dur: 0.07, gain: 0.55, filter: 'bandpass', q: 1.5 }, { src: 'noise', f0: 1100, f1: 600, dur: 0.07, gain: 0.55, at: 0.14, filter: 'bandpass', q: 1.5 }],
  /** Systems coming online. */
  boot: [{ src: 'sawtooth', f0: 90, f1: 360, dur: 0.45, gain: 0.12, attack: 0.2 }, ...run('square', [659, 988, 784, 1319], 0.09, 0.08, 0.07, 0.28)],
  // entering rooms
  encounter: [...run('square', [294, 415, 294, 415, 587], 0.07, 0.09, 0.16), { src: 'noise', f0: 600, f1: 4000, dur: 0.35, gain: 0.14, attack: 0.2, filter: 'bandpass', q: 1 }],
  bossIntro: [{ src: 'sawtooth', f0: 165, f1: 82, dur: 1.1, gain: 0.26 }, { src: 'sawtooth', f0: 233, f1: 116, dur: 1.1, gain: 0.2 }, { src: 'noise', f0: 900, f1: 150, dur: 0.9, gain: 0.35, filter: 'lowpass' }],
  salvage: [{ src: 'noise', f0: 900, f1: 400, dur: 0.16, gain: 0.4, filter: 'bandpass', q: 3 }, { src: 'triangle', f0: 760, f1: 700, dur: 0.12, gain: 0.2, at: 0.06 }, { src: 'triangle', f0: 1130, f1: 1080, dur: 0.14, gain: 0.16, at: 0.15 }, ...run('sine', [784, 988, 1175, 1568], 0.06, 0.22, 0.14, 0.26)],
  // battle: impacts
  hit: [{ src: 'noise', f0: 2200, f1: 400, dur: 0.1, gain: 0.45, filter: 'lowpass' }, { src: 'triangle', f0: 340, f1: 130, dur: 0.12, gain: 0.45 }, { src: 'triangle', f0: 910, f1: 880, dur: 0.12, gain: 0.12 }],
  /** Heavy clang. */
  hitHammer: [{ src: 'triangle', f0: 300, f1: 95, dur: 0.16, gain: 0.55 }, { src: 'triangle', f0: 830, f1: 805, dur: 0.38, gain: 0.2 }, { src: 'triangle', f0: 1370, f1: 1345, dur: 0.28, gain: 0.13 }, { src: 'noise', f0: 3000, f1: 700, dur: 0.06, gain: 0.45, filter: 'lowpass' }],
  /** Disc bites in and grinds. */
  hitSpinner: [{ src: 'sawtooth', f0: 520, f1: 290, dur: 0.3, gain: 0.3 }, { src: 'square', f0: 1210, f1: 760, dur: 0.24, gain: 0.09 }, { src: 'noise', f0: 5200, f1: 2600, dur: 0.32, gain: 0.32, attack: 0.02, filter: 'bandpass', q: 1.2 }],
  /** Air valve, then the foe leaves the ground and lands. */
  hitFlipper: [{ src: 'noise', f0: 6000, f1: 2200, dur: 0.16, gain: 0.3, filter: 'highpass' }, { src: 'square', f0: 210, f1: 760, dur: 0.18, gain: 0.1 }, { src: 'triangle', f0: 260, f1: 90, dur: 0.14, gain: 0.45, at: 0.22 }, { src: 'noise', f0: 1500, f1: 400, dur: 0.1, gain: 0.35, at: 0.22, filter: 'lowpass' }],
  /** Layered under any heavy move. */
  boom: [{ src: 'triangle', f0: 260, f1: 60, dur: 0.38, gain: 0.55 }, { src: 'noise', f0: 1200, f1: 120, dur: 0.4, gain: 0.45, filter: 'lowpass' }],
  crit: run('square', [1175, 1760], 0.05, 0.12, 0.15),
  strong: run('triangle', [659, 988], 0.06, 0.14, 0.18),
  weak: run('triangle', [330, 262], 0.07, 0.1, 0.18),
  blocked: [{ src: 'triangle', f0: 1250, f1: 1180, dur: 0.18, gain: 0.2 }, { src: 'square', f0: 1870, dur: 0.07, gain: 0.05 }, { src: 'noise', f0: 1800, f1: 700, dur: 0.07, gain: 0.25, filter: 'bandpass', q: 2 }],
  // battle: support
  guard: [{ src: 'square', f0: 220, f1: 330, dur: 0.12, gain: 0.08 }, { src: 'triangle', f0: 990, f1: 960, dur: 0.16, gain: 0.18, at: 0.1 }, { src: 'noise', f0: 1500, dur: 0.05, gain: 0.25, at: 0.1, filter: 'bandpass', q: 3 }],
  /** Welder crackle, then a rising all-good chime. */
  heal: [...run('noise', [5200, 6100, 4800, 5700], 0.05, 0.04, 0.16).map((l): Layer => ({ ...l, filter: 'bandpass', q: 2 })), ...run('sine', [523, 659, 784, 1047], 0.06, 0.2, 0.2, 0.16)],
  charge: [{ src: 'sawtooth', f0: 220, f1: 880, dur: 0.35, gain: 0.08, attack: 0.1 }, ...run('triangle', [698, 880, 1175], 0.07, 0.12, 0.18, 0.1)],
  /** Servo whirr up. */
  buffUp: [{ src: 'square', f0: 260, f1: 780, dur: 0.24, gain: 0.08 }, { src: 'sawtooth', f0: 264, f1: 790, dur: 0.24, gain: 0.05 }, ...run('triangle', [880, 1109], 0.07, 0.14, 0.16, 0.2)],
  foeBuff: [{ src: 'square', f0: 196, f1: 392, dur: 0.3, gain: 0.11 }, { src: 'triangle', f0: 262, f1: 523, dur: 0.3, gain: 0.16 }],
  windUp: [{ src: 'sawtooth', f0: 110, f1: 440, dur: 0.6, gain: 0.14, attack: 0.3 }, { src: 'noise', f0: 300, f1: 2400, dur: 0.6, gain: 0.18, attack: 0.4, filter: 'bandpass', q: 2 }],
  rage: [{ src: 'sawtooth', f0: 240, f1: 150, dur: 0.6, gain: 0.22 }, { src: 'square', f0: 254, f1: 142, dur: 0.6, gain: 0.12 }, { src: 'noise', f0: 1600, f1: 300, dur: 0.6, gain: 0.3, filter: 'lowpass' }],
  /** Motors spin down, then it falls apart. */
  foeDown: [{ src: 'sawtooth', f0: 520, f1: 60, dur: 0.5, gain: 0.16 }, { src: 'noise', f0: 1800, f1: 200, dur: 0.4, gain: 0.35, at: 0.15, filter: 'lowpass' }, { src: 'triangle', f0: 1010, f1: 980, dur: 0.12, gain: 0.14, at: 0.3 }, { src: 'triangle', f0: 760, f1: 730, dur: 0.12, gain: 0.14, at: 0.42 }],
  won: [...run('square', [523, 523, 523], 0.1, 0.08, 0.13), { src: 'square', f0: 698, dur: 0.22, gain: 0.13, at: 0.3 }, { src: 'square', f0: 880, dur: 0.18, gain: 0.13, at: 0.48 }, { src: 'square', f0: 1047, dur: 0.5, gain: 0.14, at: 0.62 }],
  faint: [{ src: 'square', f0: 587, f1: 73, dur: 0.9, gain: 0.12 }, { src: 'triangle', f0: 440, f1: 82, dur: 0.95, gain: 0.25, at: 0.05 }, ...run('sine', [660, 495], 0.18, 0.16, 0.14, 0.95)],
  // rewards
  scrap: run('triangle', [1319, 1865, 1480, 2217], 0.05, 0.09, 0.16),
  levelUp: [...run('triangle', [523, 659, 784], 0.08, 0.14, 0.22), { src: 'triangle', f0: 1047, dur: 0.45, gain: 0.22, at: 0.24 }, { src: 'triangle', f0: 1319, dur: 0.45, gain: 0.16, at: 0.24 }],
  /** Ratchet, clunk, ready. */
  fit: [...run('square', [1800, 1800, 1800, 1800], 0.045, 0.02, 0.06), { src: 'triangle', f0: 320, f1: 140, dur: 0.12, gain: 0.45, at: 0.2 }, { src: 'noise', f0: 1600, f1: 500, dur: 0.07, gain: 0.35, at: 0.2, filter: 'lowpass' }, ...run('sine', [988, 1319], 0.08, 0.2, 0.18, 0.32)],
  gear: [{ src: 'triangle', f0: 1400, f1: 1300, dur: 0.12, gain: 0.18 }, { src: 'triangle', f0: 1870, f1: 1760, dur: 0.25, gain: 0.18, at: 0.09 }],
  vend: [{ src: 'square', f0: 1047, dur: 0.05, gain: 0.07 }, { src: 'noise', f0: 500, f1: 250, dur: 0.12, gain: 0.6, at: 0.16, filter: 'lowpass' }, { src: 'triangle', f0: 300, f1: 160, dur: 0.12, gain: 0.45, at: 0.16 }],
  repair: [...run('noise', [5200, 6100, 4800, 5700, 5100, 6300], 0.08, 0.06, 0.16).map((l): Layer => ({ ...l, filter: 'bandpass', q: 2 })), { src: 'sawtooth', f0: 165, f1: 660, dur: 0.8, gain: 0.08, attack: 0.4, at: 0.2 }, ...run('sine', [784, 988, 1319], 0.1, 0.35, 0.16, 0.85)],
} satisfies Record<string, Layer[]>;
export type SfxId = keyof typeof SFX;
