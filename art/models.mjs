// Original low-poly robot models, built from primitives. World units: ground at y=0, facing +z.
// Each model is a function of animation phase t in [0, 1) and options -> list of parts.
// Part: { shape: 'sphere'|'lowsphere'|'cone'|'cyl'|'box', pos, scale, rot?, color, mat?: 'toon'|'gloss'|'unlit' }
// box scale = full size; cyl scale = [radius, full height, radius], axis along y.
const TAU = Math.PI * 2, H = Math.PI / 2;
const INK = '#262a3d', TIRE = '#353b4d', DARK = '#4a5268', STEEL = '#aeb8ca', PALE = '#dfe6f0', GOLD = '#ffd34d';
const LED = { friend: '#7df3ff', foe: '#ff5a4a', dead: '#5b6278' };

const box = (pos, scale, color, rot, mat) => ({ shape: 'box', pos, scale, color, rot, mat });
const ball = (pos, scale, color, rot, mat) => ({ shape: 'sphere', pos, scale, color, rot, mat });
const cone = (pos, scale, color, rot, mat) => ({ shape: 'cone', pos, scale, color, rot, mat });
const cyl = (pos, scale, color, rot, mat) => ({ shape: 'cyl', pos, scale, color, rot, mat });
/** Cylinder lying on its side (axle along x). */
const axle = (pos, r, w, color, mat) => cyl(pos, [r, w, r], color, [0, 0, H], mat);
/** Both sides at once: fn(-1), fn(1). */
const sides = (fn) => [-1, 1].flatMap(fn);

/** Swing parts around an x-axis hinge; positive angle tips them forward (+z). Parts may only use rot x (or be axles). */
function hinge(parts, [px, py, pz], a) {
  const c = Math.cos(a), s = Math.sin(a);
  return parts.map((p) => {
    const y = p.pos[1], z = p.pos[2];
    const [rx, ry, rz] = p.rot ?? [0, 0, 0];
    return { ...p, pos: [px + p.pos[0], py + y * c - z * s, pz + y * s + z * c], rot: rz || ry ? [rx, ry, rz] : [rx + a, 0, 0] };
  });
}

/** Tire with a bright hub and a lug nut that shows it turning. */
const wheel = (sx, x, z, r, w, turn = 0) => [
  axle([sx * x, r, z], r, w, TIRE),
  axle([sx * (x + w * 0.45), r, z], r * 0.55, w * 0.3, STEEL),
  ball([sx * (x + w * 0.65), r + Math.sin(turn) * r * 0.3, z + Math.cos(turn) * r * 0.3], r * 0.13, DARK),
];
/** Tank track: rounded belt with road wheels. */
const track = (sx, x, len, r, w) => [
  box([sx * x, r, 0], [w, r * 2, len], TIRE),
  ...[-1, 1].map((e) => axle([sx * x, r, e * len * 0.5], r, w, TIRE)),
  ...[-0.4, 0, 0.4].map((k) => axle([sx * (x + w * 0.5), r, k * len], r * 0.55, w * 0.2, STEEL)),
];

/** Dark visor with two LED eyes. mood: 'on' round eyes, 'off' sleepy dashes. */
function visor([x, y, z], w, h, on = true, led = LED.friend) {
  return [
    box([x, y, z], [w, h, 0.05], INK),
    ...sides((s) => [on
      ? ball([x + s * w * 0.24, y, z + 0.03], [h * 0.24, h * 0.32, 0.02], led, undefined, 'unlit')
      : box([x + s * w * 0.24, y - h * 0.1, z + 0.03], [h * 0.42, h * 0.1, 0.02], LED.dead, undefined, 'unlit')]),
  ];
}
/** Foe eye: one angry red lens in a steel ring. */
const lens = ([x, y, z], r, down) => [
  cyl([x, y, z], [r, 0.06, r], DARK, [H, 0, 0]),
  ball([x, y, z + 0.03], [r * 0.62, r * 0.62, 0.03], down ? LED.dead : LED.foe, undefined, 'unlit'),
  ...(down ? [] : [ball([x - r * 0.2, y + r * 0.22, z + 0.06], r * 0.17, '#ffffff', undefined, 'unlit')]),
];
/** Vertical toothed disc spinning around the x axis. */
function vdisc([x, y, z], r, w, a, color, teeth = 3) {
  const out = [axle([x, y, z], r, w, color), axle([x, y, z], r * 0.35, w * 1.5, DARK)];
  for (let i = 0; i < teeth; i++) {
    const b = a + (i / teeth) * TAU;
    out.push(box([x, y + Math.cos(b) * r, z + Math.sin(b) * r], [w * 1.25, r * 0.34, r * 0.3], PALE, [b, 0, 0]));
  }
  return out;
}
/** Loose bolts and smoke puffs for a knocked-out bot. */
const wreck = (h) => [
  ...[[-0.5, 0.4], [0.52, 0.32], [0.3, 0.5]].map(([x, z], i) => cyl([x, 0.03, z], [0.05, 0.05, 0.05], i % 2 ? GOLD : STEEL, [0.3 * i, 0, 0.2])),
  ...[[0, 0, 0.13], [0.12, 0.16, 0.1], [0.03, 0.29, 0.07]].map(([x, y, r]) => ({ shape: 'lowsphere', pos: [x, h + y, -0.1], scale: r, color: '#8d93a6' })),
];
const bolts = (pts, z, r = 0.025) => pts.map(([x, y]) => ball([x, y, z], [r, r, r * 0.6], GOLD));

// ---------- the hero robot: one body, plus parts that bolt on as separate layers ----------
/** Idle bob shared by the body and every part layer, so they move as one. */
const sway = (t, off) => (off ? -0.02 : Math.sin(t * TAU) * 0.014);
/** Hand positions. The hero faces +z, so its right hand is at -x. */
const RX = -0.37, LX = 0.37, HY = 0.37, HZ = 0.12;

const HERO = {
  /** A plain tin body: patched, one bent antenna, and a warm light in the chest that is you. */
  heroBody(t, { off = false } = {}) {
    const y = sway(t, off), nod = off ? 0.3 : 0, hy = 0.9 + y - (off ? 0.05 : 0);
    const tin = '#c3ccda', shade = '#8f9bb0', patch = '#c98f58';
    return [
      ...sides((s) => [
        box([s * 0.13, 0.06, 0.03], [0.19, 0.12, 0.29], shade),
        cyl([s * 0.13, 0.19 + y / 2, 0], [0.055, 0.18, 0.055], DARK),
        ball([s * 0.27, 0.6 + y, 0], 0.085, shade),
        cyl([s * 0.33, 0.49 + y, 0.04], [0.045, 0.24, 0.045], DARK, [-0.35, 0, s * 0.35]),
        ball([s * 0.37, HY + y, HZ - 0.02], 0.085, tin),
      ]),
      box([0, 0.47 + y, 0], [0.44, 0.38, 0.32], tin),
      box([0, 0.29 + y, 0], [0.38, 0.06, 0.28], DARK),
      box([0.12, 0.56 + y, 0.165], [0.15, 0.13, 0.015], patch, [0, 0, 0.12]),
      cyl([-0.06, 0.5 + y, 0.165], [0.085, 0.03, 0.085], DARK, [H, 0, 0]),
      ball([-0.06, 0.5 + y, 0.18], [0.056, 0.056, 0.03], off ? '#7a6248' : '#ffbe4d', undefined, 'unlit'),
      cyl([0, 0.69 + y, 0], [0.07, 0.08, 0.07], DARK),
      ...hinge([
        box([0, 0, 0], [0.54, 0.36, 0.42], tin),
        box([0, 0.19, 0], [0.44, 0.05, 0.34], shade),
        ...sides((s) => [axle([s * 0.29, 0, 0], 0.08, 0.06, shade)]),
        ...visor([0, -0.01, 0.21], 0.42, 0.21, !off),
        cyl([0.14, 0.28, -0.04], [0.013, 0.16, 0.013], DARK),
        ball([0.14, 0.38, -0.04], 0.04, off ? LED.dead : '#ff6a5a', undefined, 'unlit'),
        box([-0.17, 0.13, 0.213], [0.12, 0.05, 0.012], patch),
      ], [0, hy, 0], nod),
    ];
  },

  // --- right arm: light weapons ---
  malletArm(t, { off = false } = {}) {
    const y = sway(t, off);
    return hinge([
      cyl([0, 0, 0], [0.1, 0.1, 0.1], DARK),
      box([0, 0.2, 0], [0.06, 0.4, 0.06], '#b98a58'),
      cyl([0, 0.42, 0], [0.12, 0.28, 0.12], '#4fae62', [H, 0, 0]),
      ...[-0.14, 0.14].map((z) => cyl([0, 0.42, z], [0.13, 0.05, 0.13], PALE, [H, 0, 0])),
    ].map((p) => ({ ...p, pos: [RX - 0.03 + p.pos[0], p.pos[1], p.pos[2]] })), [0, HY + y, HZ], off ? 1.5 : 0.3 + Math.sin(t * TAU) * 0.16);
  },
  nibblerDisc(t, { off = false } = {}) {
    const y = HY + sway(t, off);
    return [cyl([RX, y, HZ], [0.1, 0.12, 0.1], DARK, [H, 0, 0]), box([RX + 0.075, y, HZ + 0.12], [0.035, 0.07, 0.24], STEEL),
      ...vdisc([RX - 0.01, y, HZ + 0.22], 0.16, 0.06, off ? 0.3 : (t * TAU) / 3, '#f08a3c')];
  },
  flipPaddle(t, { off = false } = {}) {
    const y = HY + sway(t, off), up = off ? 0.25 : -Math.max(0, Math.sin(t * TAU)) * 0.35;
    return [cyl([RX, y, HZ], [0.1, 0.12, 0.1], DARK, [H, 0, 0]), axle([RX, y - 0.03, HZ + 0.07], 0.045, 0.24, STEEL),
      ...hinge([box([RX, 0, 0.19], [0.3, 0.04, 0.36], '#4a9fe6'), box([RX, 0.025, 0.19], [0.07, 0.02, 0.34], GOLD), box([RX, -0.005, 0.37], [0.32, 0.035, 0.05], PALE)], [0, y - 0.03, HZ + 0.07], up)];
  },
  scrapMagnet(t, { off = false } = {}) {
    const y = sway(t, off);
    return hinge([
      cyl([RX, 0, 0], [0.1, 0.1, 0.1], DARK), box([RX, 0.14, 0], [0.07, 0.26, 0.07], STEEL),
      box([RX, 0.29, 0], [0.32, 0.11, 0.12], '#d0473f'),
      ...sides((s) => [box([RX + s * 0.11, 0.38, 0], [0.1, 0.16, 0.12], '#d0473f'), box([RX + s * 0.11, 0.48, 0], [0.1, 0.07, 0.12], PALE)]),
      ...(off ? [] : [ball([RX, 0.5 + Math.sin(t * TAU) * 0.02, 0], 0.035, GOLD)]),
    ], [0, HY + y, HZ], off ? 1.3 : 0.45 + Math.sin(t * TAU) * 0.08);
  },
  flywheel(t, { off = false } = {}) {
    const y = HY + sway(t, off);
    return [cyl([RX, y, HZ], [0.1, 0.12, 0.1], DARK, [H, 0, 0]), box([RX + 0.08, y, HZ + 0.13], [0.04, 0.08, 0.26], DARK),
      ...vdisc([RX - 0.01, y, HZ + 0.22], 0.2, 0.05, off ? 0.2 : (t * TAU) / 4, GOLD, 4), axle([RX - 0.01, y, HZ + 0.22], 0.13, 0.07, '#e2573a')];
  },

  // --- left arm: heavy weapons ---
  sledgeArm(t, { off = false } = {}) {
    const y = sway(t, off);
    return hinge([
      cyl([LX, 0, 0], [0.11, 0.12, 0.11], DARK), box([LX + 0.02, 0.24, 0], [0.08, 0.46, 0.08], STEEL),
      box([LX + 0.02, 0.5, 0], [0.24, 0.24, 0.36], '#3f7d4a'),
      ...[-0.17, 0.17].map((z) => box([LX + 0.02, 0.5, z], [0.27, 0.27, 0.06], GOLD)),
    ], [0, HY + y, HZ], off ? 1.45 : 0.2 + Math.sin(t * TAU + 1) * 0.12);
  },
  drumSpinner(t, { off = false } = {}) {
    const y = HY + sway(t, off), a = off ? 0.4 : (t * TAU) / 3, X = LX + 0.04;
    return [cyl([LX, y, HZ], [0.11, 0.12, 0.11], DARK, [H, 0, 0]),
      ...sides((s) => [box([X + s * 0.17, y, HZ + 0.15], [0.035, 0.1, 0.28], STEEL)]),
      axle([X, y, HZ + 0.24], 0.13, 0.28, '#d0562b'),
      ...[0, 1, 2].flatMap((i) => { const b = a + (i / 3) * TAU; return [-0.07, 0.07].map((x) => box([X + x, y + Math.cos(b) * 0.14, HZ + 0.24 + Math.sin(b) * 0.14], [0.08, 0.06, 0.07], PALE, [b, 0, 0])); })];
  },
  airLauncher(t, { off = false } = {}) {
    const y = HY + sway(t, off), push = off ? 0 : Math.max(0, Math.sin(t * TAU)) * 0.1;
    return [cyl([LX + 0.02, y, HZ + 0.06], [0.12, 0.3, 0.12], '#2f6fb0', [H, 0, 0]), cyl([LX + 0.02, y, HZ + 0.12], [0.127, 0.05, 0.127], GOLD, [H, 0, 0]),
      ball([LX + 0.13, y + 0.1, HZ - 0.02], [0.07, 0.07, 0.13], '#dfe6f0', undefined, 'gloss'),
      cyl([LX + 0.02, y, HZ + 0.26 + push / 2], [0.045, 0.16 + push, 0.045], STEEL, [H, 0, 0]),
      box([LX + 0.02, y, HZ + 0.35 + push], [0.26, 0.26, 0.05], PALE)];
  },
  spikeRam(t, { off = false } = {}) {
    const y = HY + sway(t, off), jab = off ? 0 : Math.sin(t * TAU) * 0.03;
    return [cyl([LX + 0.01, y, HZ + 0.05], [0.115, 0.2, 0.115], '#6d5bb0', [H, 0, 0]), cyl([LX + 0.01, y, HZ + 0.15], [0.13, 0.05, 0.13], DARK, [H, 0, 0]),
      cone([LX + 0.01, y, HZ + 0.17 + jab], [0.1, 0.38, 0.1], PALE, [H, 0, 0])];
  },

  // --- back: support modules ---
  repairArm(t, { off = false } = {}) {
    const y = sway(t, off), dip = off ? 0.12 : Math.sin(t * TAU) * 0.03;
    return [
      box([0, 0.52 + y, -0.22], [0.3, 0.26, 0.13], '#b5487a'),
      cyl([-0.1, 0.8 + y, -0.3], [0.035, 0.46, 0.035], STEEL), ball([-0.1, 1.03 + y, -0.3], 0.06, '#b5487a'),
      cyl([-0.18, 1.12 + y - dip / 2, -0.2], [0.028, 0.28, 0.028], STEEL, [0.9, 0, 0.55]),
      ball([-0.27, 1.18 + y - dip, -0.1], 0.05, DARK),
      ...sides((s) => [cone([-0.29 + s * 0.03, 1.17 + y - dip, -0.07], [0.022, 0.12, 0.022], PALE, [2.2, 0, s * 0.35])]),
    ];
  },
  overclockChip(t, { off = false } = {}) {
    const y = sway(t, off), glow = off ? LED.dead : Math.sin(t * TAU) > 0.5 ? '#e2b8ff' : '#b57bff';
    return [
      box([0, 0.55 + y, -0.22], [0.36, 0.34, 0.13], '#4b3f78'), box([0, 0.55 + y, -0.295], [0.18, 0.18, 0.03], INK), box([0, 0.55 + y, -0.315], [0.11, 0.11, 0.02], glow, undefined, 'unlit'),
      ...sides((s) => [0.24, 0.34].map((x, i) => box([s * x, 0.88 + y - i * 0.05, -0.27], [0.045, 0.5 - i * 0.14, 0.1], i ? '#4b3f78' : '#6a58a8', [0, 0, -s * 0.28]))),
      ...sides((s) => [ball([s * 0.315, 1.13 + y, -0.27], 0.045, glow, undefined, 'unlit')]),
    ];
  },

  // --- frame: armor ---
  armorSkirts(t, { off = false } = {}) {
    const y = sway(t, off);
    return [
      box([0, 0.27 + y, 0.21], [0.38, 0.18, 0.045], '#7a6bd0', [-0.3, 0, 0]), box([0, 0.27 + y, -0.21], [0.38, 0.18, 0.045], '#7a6bd0', [0.3, 0, 0]),
      ...sides((s) => [box([s * 0.26, 0.26 + y, 0], [0.045, 0.18, 0.34], '#7a6bd0', [0, 0, s * 0.3]), ball([s * 0.12, 0.29 + y, 0.235], 0.025, GOLD)]),
    ];
  },
  bulwarkWedge(t, { off = false } = {}) {
    const y = sway(t, off);
    return [
      box([0, 0.25 + y, 0.3], [0.42, 0.34, 0.05], '#8f82dc', [-0.5, 0, 0]), box([0, 0.12 + y, 0.4], [0.46, 0.06, 0.06], PALE),
      box([0, 0.26 + y, 0.335], [0.07, 0.3, 0.03], GOLD, [-0.5, 0, 0]),
      ...sides((s) => [box([s * 0.12, 0.33 + y, 0.2], [0.05, 0.06, 0.14], DARK)]),
    ];
  },

  // --- upgrades (stat boosts) ---
  torqueMotor(t, { off = false } = {}) {
    const y = sway(t, off);
    return sides((s) => [axle([s * 0.27, 0.6 + y, -0.09], 0.075, 0.13, '#f0b43c'), axle([s * 0.35, 0.6 + y, -0.09], 0.04, 0.05, DARK)]);
  },
  titaniumPlate(t, { off = false } = {}) {
    const y = sway(t, off);
    return sides((s) => [box([s * 0.31, 0.685 + y, 0.01], [0.21, 0.05, 0.26], '#8fb3cf', [0, 0, -s * 0.35]), ball([s * 0.31, 0.71 + y, 0.09], 0.022, GOLD)]);
  },
};

export const MODELS = {
  ...HERO,
  /** Bonk, who runs the repair bays: a sturdy toolbox on four wheels with a mallet arm. */
  bonkbox(t, { off = false } = {}) {
    const bob = off ? 0 : Math.sin(t * TAU) * 0.012, y = 0.38 + bob;
    const body = '#4fae62', trim = '#2f7a44';
    const a = off ? 1.25 : 0.12 + Math.sin(t * TAU) * 0.14;
    return [
      ...sides((s) => [-0.23, 0.23].flatMap((z) => wheel(s, 0.4, z, 0.17, 0.13, t * TAU))),
      box([0, y, 0], [0.68, 0.36, 0.72], body),
      box([0, y - 0.15, 0], [0.72, 0.09, 0.78], trim),
      box([0, y + 0.2, -0.02], [0.56, 0.06, 0.6], trim),
      box([0, y - 0.13, 0.41], [0.62, 0.1, 0.08], GOLD),
      ...visor([0, y + 0.05, 0.36], 0.46, 0.2, !off),
      ...bolts([[-0.29, y + 0.13], [0.29, y + 0.13]], 0.365),
      ...sides((s) => [box([s * 0.11, y + 0.28, -0.2], [0.07, 0.2, 0.16], DARK)]),
      ...hinge([
        axle([0, 0, 0], 0.07, 0.32, STEEL),
        box([0, 0.29, 0], [0.08, 0.52, 0.08], STEEL),
        cyl([0, 0.58, 0.02], [0.15, 0.34, 0.15], '#e8643c', [H, 0, 0]),
        cyl([0, 0.58, 0.2], [0.165, 0.06, 0.165], PALE, [H, 0, 0]),
        cyl([0, 0.58, -0.16], [0.165, 0.06, 0.165], PALE, [H, 0, 0]),
      ], [0, y + 0.32, -0.2], a),
    ];
  },

  /** Whizzle, who sorts the storage rooms: a round two-wheeler with a big toothed disc on a front fork. */
  whizzle(t, { off = false } = {}) {
    const hum = off ? 0 : Math.sin(t * TAU) * 0.015, y = 0.36 + hum;
    const body = '#f08a3c', trim = '#c4602a';
    return [
      ...sides((s) => wheel(s, 0.36, -0.12, 0.25, 0.14, t * TAU)),
      ball([0, y, -0.12], [0.32, 0.25, 0.36], body),
      cyl([0, y - 0.03, -0.12], [0.33, 0.06, 0.37], trim),
      ball([0, y + 0.25, -0.12], [0.25, 0.21, 0.23], body),
      ...visor([0, y + 0.27, 0.08], 0.36, 0.17, !off),
      ...sides((s) => [
        cyl([s * 0.15, y + 0.47, -0.16], [0.015, 0.2, 0.015], DARK, [0, 0, -s * 0.35]),
        ball([s * 0.185, y + 0.58, -0.16], 0.045, off ? LED.dead : GOLD, undefined, 'unlit'),
        box([s * 0.13, 0.25, 0.26], [0.05, 0.09, 0.42], DARK),
      ]),
      ...vdisc([0, 0.27, 0.42], 0.2, 0.09, off ? 0.3 : (t * TAU) / 3, '#ff6a3c'),
      ball([0, y + 0.05, -0.47], [0.1, 0.1, 0.05], DARK),
    ];
  },

  /** Scoop, who keeps the parts shop: a low scoop with a lifting plate and two periscope eyes. */
  scooplet(t, { off = false } = {}) {
    const lift = off ? 0 : Math.max(0, Math.sin(t * TAU)) * 0.16;
    const peek = off ? -0.2 : Math.sin(t * TAU + 1) * 0.025;
    const body = '#4a9fe6', trim = '#2c6db0';
    return [
      ...sides((s) => [-0.26, 0.08].flatMap((z) => wheel(s, 0.37, z, 0.14, 0.12, t * TAU))),
      box([0, 0.25, -0.12], [0.62, 0.24, 0.6], body),
      box([0, 0.16, -0.12], [0.66, 0.07, 0.64], trim),
      box([0, 0.36, -0.28], [0.5, 0.08, 0.26], trim),
      // lifting plate hinged at the back, sloping down to the floor
      ...hinge([box([0, 0, 0.33], [0.6, 0.05, 0.72], PALE), box([0, 0.03, 0.36], [0.12, 0.03, 0.62], GOLD), box([0, -0.01, 0.68], [0.64, 0.045, 0.06], STEEL)], [0, 0.4, -0.12], 0.52 - lift),
      ...sides((s) => [
        cyl([s * 0.13, 0.5 + peek / 2, -0.26], [0.035, 0.3 + peek, 0.035], DARK),
        ball([s * 0.13, 0.69 + peek, -0.24], [0.115, 0.115, 0.12], body),
        ball([s * 0.13, 0.69 + peek, -0.15], [0.082, 0.082, 0.05], INK),
        ...(off ? [box([s * 0.13, 0.67 + peek, -0.095], [0.09, 0.02, 0.02], LED.dead, undefined, 'unlit')]
          : [ball([s * 0.13, 0.69 + peek, -0.11], [0.045, 0.055, 0.02], LED.friend, undefined, 'unlit')]),
      ]),
    ];
  },

  /** Hammer foe: a six-legged riveter with a nail gun on its back. */
  rivetMite(t, { down = false } = {}) {
    const y = down ? 0.17 : 0.36 + Math.sin(t * TAU) * 0.02, kick = down ? 0 : Math.max(0, Math.sin(t * TAU)) * 0.05;
    const body = '#5aa35c', trim = '#356b3c';
    return [
      ...sides((s) => [-0.22, 0.02, 0.26].flatMap((z, i) => {
        const step = down ? 0 : Math.sin(t * TAU + i * 2 + s) * 0.03;
        return [
          cyl([s * 0.36, y * 0.95, z], [0.03, 0.2, 0.03], DARK, [0, 0, s * 1.2]),
          cyl([s * 0.47, y * 0.5, z + step], [0.028, y + 0.02, 0.028], STEEL, [0, 0, s * (down ? 0.9 : 0.12)]),
        ];
      })),
      ball([0, y, 0], [0.32, 0.22, 0.34], body),
      cyl([0, y - 0.02, 0], [0.335, 0.05, 0.355], trim),
      ...lens([0, y + 0.04, 0.32], 0.115, down),
      box([0, y + 0.24, -0.08], [0.18, 0.14, 0.24], DARK, [down ? 0.35 : 0, 0, 0]),
      cyl([0, y + 0.26, 0.14 - kick], [0.055, 0.3, 0.055], STEEL, [H + (down ? 0.35 : 0), 0, 0]),
      cyl([0, y + 0.26 - (down ? 0.05 : 0), 0.3 - kick], [0.075, 0.05, 0.075], GOLD, [H, 0, 0]),
      ...[-0.1, 0, 0.1].map((x) => cone([x, y + 0.3, -0.12], [0.03, 0.12, 0.03], PALE)),
      ...(down ? wreck(0.5) : []),
    ];
  },

  /** Spinner foe: a hovering drone with a saw blade underneath. */
  sawDrone(t, { down = false } = {}) {
    const y = down ? 0.2 : 0.62 + Math.sin(t * TAU) * 0.04, a = (t * TAU) / 8;
    const body = '#e0773a', tilt = down ? 0.25 : 0;
    const teeth = Array.from({ length: 8 }, (_, i) => {
      const b = a + (i / 8) * TAU;
      return box([Math.sin(b) * 0.36, y - 0.16, Math.cos(b) * 0.36], [0.1, 0.03, 0.1], PALE, [0, b + 0.5, 0]);
    });
    return [
      cyl([0, y - 0.16, 0], [0.36, 0.035, 0.36], STEEL), ...teeth,
      cyl([0, y - 0.1, 0], [0.1, 0.12, 0.1], DARK),
      ball([0, y + 0.04, 0], [0.24, 0.17, 0.24], body, [0, 0, tilt]),
      cyl([0, y + 0.04, 0], [0.25, 0.04, 0.25], '#a84e22', [0, 0, tilt]),
      ...lens([0, y + 0.05, 0.22], 0.1, down),
      ...sides((s) => [
        box([s * 0.3, y + 0.12, -0.02], [0.24, 0.04, 0.06], DARK, [0, 0, s * 0.3]),
        cyl([s * 0.42, y + 0.2, -0.02], [0.05, 0.08, 0.05], DARK),
        cyl([s * 0.42, y + 0.25, -0.02], [0.2, 0.015, 0.2], '#ffe0b0', [0, 0, down ? s * 0.4 : 0], 'gloss'),
        ball([s * 0.42, y + 0.27, -0.02], 0.035, GOLD),
      ]),
      ...(down ? wreck(0.45) : []),
    ];
  },

  /** Flipper foe: a low plow with round sensor ears and a cable tail. */
  rampRat(t, { down = false } = {}) {
    const wag = down ? 0 : Math.sin(t * TAU) * 0.12, push = down ? 0 : Math.sin(t * TAU) * 0.02;
    const body = '#5b86b8', trim = '#34567f';
    return [
      ...sides((s) => [-0.24, 0.06].flatMap((z) => wheel(s, 0.34, z, 0.13, 0.12, t * TAU))),
      ball([0, 0.26, -0.12], [0.31, 0.19, 0.4], body),
      box([0, 0.14, -0.1], [0.56, 0.08, 0.6], trim),
      // plow blade
      box([0, 0.17, 0.4 + push], [0.78, 0.05, 0.4], PALE, [down ? 0.25 : 0.62, 0, 0]),
      box([0, 0.055, 0.56 + push], [0.8, 0.05, 0.06], GOLD),
      ...lens([0, 0.36, 0.17], 0.095, down),
      ...sides((s) => [
        cyl([s * 0.2, 0.47, -0.05], [0.12, 0.05, 0.12], trim, [H, 0, 0]),
        cyl([s * 0.2, 0.47, -0.02], [0.075, 0.03, 0.075], '#f2a7a0', [H, 0, 0]),
      ]),
      ...[0, 1, 2, 3].map((i) => ball([wag * i * 0.5, 0.24 + i * i * 0.02, -0.5 - i * 0.075], 0.045 - i * 0.004, i === 3 ? GOLD : DARK)),
      ...(down ? wreck(0.5) : []),
    ];
  },

  /** Tier-2 hammer foe: a tracked bruiser with ram horns and a pile driver. */
  pistonOx(t, { down = false } = {}) {
    const puff = down ? 0 : Math.sin(t * TAU) * 0.015, y = (down ? 0.36 : 0.42) + puff;
    const drop = down ? -0.16 : Math.sin(t * TAU) * 0.07;
    const body = '#3f7d4a', trim = '#28543a';
    return [
      ...sides((s) => track(s, 0.38, 0.6, 0.15, 0.17)),
      box([0, y, -0.04], [0.62, 0.38, 0.66], body),
      box([0, y + 0.21, -0.04], [0.5, 0.07, 0.54], trim),
      box([0, y - 0.03, 0.34], [0.46, 0.28, 0.14], trim),
      ...lens([0, y + 0.03, 0.42], 0.1, down),
      ...sides((s) => [
        cyl([s * 0.27, y + 0.1, 0.36], [0.06, 0.16, 0.06], DARK, [0, 0, H]),
        cone([s * 0.35, y + 0.1, 0.36], [0.065, 0.3, 0.065], PALE, [0.7, 0, -s * 0.6]),
        box([s * 0.16, y + 0.4, -0.12], [0.06, 0.36, 0.06], DARK),
        cyl([s * 0.24, y + 0.3, -0.3], [0.045, 0.24, 0.045], STEEL),
      ]),
      box([0, y + 0.59, -0.12], [0.42, 0.07, 0.14], DARK),
      cyl([0, y + 0.5 + drop / 2, -0.12], [0.05, 0.3, 0.05], STEEL),
      cyl([0, y + 0.42 + drop, -0.12], [0.13, 0.17, 0.13], '#e8643c'),
      cyl([0, y + 0.34 + drop, -0.12], [0.145, 0.04, 0.145], GOLD),
      ...(down ? wreck(0.95) : []),
    ];
  },

  /** Tier-2 spinner foe: a striped racer built around one huge disc. */
  discHornet(t, { down = false } = {}) {
    const y = 0.32 + (down ? -0.05 : Math.sin(t * TAU) * 0.012);
    const body = '#efb02e';
    return [
      ...sides((s) => [
        ...wheel(s, 0.38, -0.26, 0.2, 0.13, t * TAU),
        box([s * 0.18, y, 0.2], [0.08, 0.12, 0.56], DARK),
        cone([s * 0.18, y, 0.46], [0.05, 0.16, 0.05], PALE, [H, 0, 0]),
        box([s * 0.27, y + 0.24, -0.34], [0.04, 0.2, 0.26], '#3a3f52', [0.3, 0, 0]),
      ]),
      ball([0, y, -0.24], [0.29, 0.19, 0.26], body),
      ...[-0.3, -0.44].map((z, i) => cyl([0, y, z], [0.285 - i * 0.09, 0.05, 0.19 - i * 0.05], '#2f3345', [H, 0, 0])),
      cone([0, y, -0.45], [0.07, 0.2, 0.07], STEEL, [-H, 0, 0]),
      ...sides((s) => lens([s * 0.13, y + 0.19, -0.05], 0.085, down)),
      ...vdisc([0, down ? 0.3 : 0.4, 0.22], 0.31, 0.08, down ? 0.4 : (t * TAU) / 2, '#e2573a', 2),
      ...(down ? wreck(0.62) : []),
    ];
  },

  /** Tier-2 flipper foe: a wide loader with hydraulic fork arms. */
  loaderCrab(t, { down = false } = {}) {
    const lift = down ? -0.12 : Math.max(0, Math.sin(t * TAU)) * 0.14, y = down ? 0.27 : 0.33;
    const body = '#3a78b8', trim = '#234e80';
    return [
      ...sides((s) => [-0.22, 0.12].flatMap((z) => wheel(s, 0.4, z, 0.16, 0.13, t * TAU))),
      ball([0, y, -0.05], [0.46, 0.2, 0.34], body),
      cyl([0, y - 0.03, -0.05], [0.47, 0.05, 0.35], trim),
      ...sides((s) => [
        // arm: shoulder, boom, fork
        ball([s * 0.42, y + 0.12, 0.06], 0.1, GOLD),
        box([s * 0.47, y + 0.12 + lift * 0.5, 0.27], [0.09, 0.1, 0.42], GOLD, [-lift * 1.4 - 0.05, 0, 0]),
        box([s * 0.44, y + 0.08 + lift, 0.5], [0.24, 0.24, 0.05], DARK),
        ...[-0.07, 0.07].map((o) => box([s * 0.44 + o, y - 0.02 + lift, 0.63], [0.05, 0.035, 0.26], PALE)),
        cyl([s * 0.13, y + 0.24, 0.12], [0.025, 0.16, 0.025], DARK),
        ...lens([s * 0.13, y + 0.36, 0.13], 0.085, down),
      ]),
      box([0, y + 0.02, 0.29], [0.24, 0.07, 0.03], INK),
      ...[-0.07, 0, 0.07].map((x) => box([x, y + 0.02, 0.31], [0.03, 0.05, 0.02], STEEL)),
      ...(down ? wreck(0.6) : []),
    ];
  },

  /** Boss: a walking scrap press with a furnace core and two crusher plates. */
  grandCompactor(t, { down = false } = {}) {
    const y = down ? -0.16 : Math.sin(t * TAU) * 0.012, squeeze = down ? 0.1 : Math.sin(t * TAU) * 0.035;
    const metal = '#8a93a8', dark = '#565f76', red = '#b8443c';
    const stripes = (x, sy, z, w) => [0, 1, 2, 3].map((i) => box([x - w * 0.375 + i * w * 0.25, sy, z], [w * 0.125, 0.09, 0.02], INK, undefined, 'unlit'));
    return [
      ...sides((s) => track(s, 0.3, 0.6, 0.17, 0.26)),
      box([0, y + 0.42, 0], [0.62, 0.14, 0.5], dark),
      box([0, y + 0.82, 0], [0.74, 0.7, 0.52], metal),
      box([0, y + 0.55, 0.265], [0.74, 0.09, 0.02], GOLD), ...stripes(0, y + 0.55, 0.28, 0.74),
      // furnace core behind bars
      box([0, y + 0.82, 0.262], [0.36, 0.3, 0.03], INK),
      box([0, y + 0.82, 0.28], [0.3, 0.24, 0.02], down ? '#4a4048' : '#ff7a3c', undefined, 'unlit'),
      ...(down ? [] : [ball([0, y + 0.78, 0.29], [0.1, 0.08, 0.01], '#ffd98a', undefined, 'unlit')]),
      ...[-0.09, 0, 0.09].map((x) => box([x, y + 0.82, 0.31], [0.025, 0.28, 0.02], dark)),
      ...sides((s) => bolts([[s * 0.3, y + 1.1], [s * 0.3, y + 0.68]], 0.265, 0.035)),
      // press arms
      ...sides((s) => [
        ball([s * 0.45, y + 1.02, 0], [0.16, 0.15, 0.17], red),
        cyl([s * 0.56, y + 0.86, 0.12], [0.075, 0.34, 0.075], STEEL, [-0.7, 0, 0]),
        box([s * (0.56 - squeeze), y + 0.66, 0.36], [0.1, 0.46, 0.44], red),
        box([s * (0.5 - squeeze), y + 0.66, 0.36], [0.04, 0.4, 0.38], PALE),
        box([s * (0.56 - squeeze), y + 0.66, 0.59], [0.1, 0.1, 0.02], GOLD),
        cyl([s * 0.2, y + 1.3, -0.16], [0.06, 0.28, 0.06], dark),
        cyl([s * 0.2, y + 1.44, -0.16], [0.075, 0.05, 0.075], GOLD),
      ]),
      // head
      box([0, y + 1.25, 0.06], [0.4, 0.2, 0.34], dark),
      box([0, y + 1.26, 0.235], [0.34, 0.1, 0.03], INK),
      ...sides((s) => [box([s * 0.08, y + 1.265, 0.255], [0.1, 0.035, 0.02], down ? LED.dead : LED.foe, [0, 0, s * 0.25], 'unlit')]),
      ...(down ? wreck(1.35) : []),
    ];
  },
};
