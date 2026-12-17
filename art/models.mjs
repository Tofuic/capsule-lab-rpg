// Original low-poly character models, built from primitives. World units: feet at y=0, facing +z.
// Each model is a function of animation phase t in [0, 1) and options -> list of parts.
// Part: { shape: 'sphere'|'lowsphere'|'cone'|'cyl'|'box', pos, scale, rot?, color, mat?: 'toon'|'gloss'|'unlit' }
const TAU = Math.PI * 2;
const INK = '#262a3d';

/** Two eyes with a catch-light; closed=true draws sleepy lids instead. */
function eyes({ x, y, z, size = 0.06, closed = false, tilt = 0 }) {
  const out = [];
  for (const s of [-1, 1]) {
    if (closed) {
      out.push({ shape: 'sphere', pos: [s * x, y - size * 0.4, z], scale: [size * 1.05, size * 0.22, size * 0.5], rot: [0, 0, s * 0.15], color: INK, mat: 'unlit' });
      continue;
    }
    out.push({ shape: 'sphere', pos: [s * x, y, z], scale: [size * 0.85, size * 1.1, size * 0.55], rot: [0, s * tilt, 0], color: INK, mat: 'gloss' });
    out.push({ shape: 'sphere', pos: [s * x - size * 0.25, y + size * 0.4, z + size * 0.4], scale: size * 0.32, color: '#ffffff', mat: 'unlit' });
  }
  return out;
}

/** Breathing squash: returns [sx, sy] body scale multipliers. */
const breathe = (t, amt = 0.035) => [1 - Math.sin(t * TAU) * amt * 0.5, 1 + Math.sin(t * TAU) * amt];

export const MODELS = {
  /** Leaf: round mossy body, two-leaf sprout, stubby feet. Calm and sturdy. */
  mossling(t, { asleep = false } = {}) {
    const [bx, by] = breathe(t, asleep ? 0.02 : 0.035);
    const sway = Math.sin(t * TAU) * 0.12;
    const top = 0.82 * by;
    return [
      ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => ({ shape: 'sphere', pos: [sx * 0.27, 0.08, sz * 0.2], scale: [0.13, 0.1, 0.14], color: '#47a257' })),
      { shape: 'sphere', pos: [0, 0.42 * by, 0], scale: [0.5 * bx, 0.4 * by, 0.46 * bx], color: '#5bbf6a' },
      { shape: 'sphere', pos: [0, 0.34 * by, 0.17], scale: [0.36 * bx, 0.27 * by, 0.3], color: '#bfe7a4' },
      ...[[-0.22, 0.66, -0.2], [0.22, 0.7, -0.08], [0.03, 0.78, -0.24], [-0.36, 0.5, 0.05]].map(([x, y, z]) => (
        { shape: 'lowsphere', pos: [x * bx, y * by, z], scale: [0.1, 0.06, 0.1], rot: [0.5, 0, x], color: '#3e8f4c' })),
      { shape: 'cyl', pos: [0, top + 0.06, 0], scale: [0.03, 0.14, 0.03], color: '#3e8f4c' },
      { shape: 'sphere', pos: [-0.12, top + 0.15, 0], scale: [0.17, 0.03, 0.08], rot: [0, 0, 0.45 + sway], color: '#8fd86a' },
      { shape: 'sphere', pos: [0.13, top + 0.17, 0], scale: [0.2, 0.03, 0.09], rot: [0, 0, -0.5 + sway], color: '#8fd86a' },
      { shape: 'sphere', pos: [-0.27, 0.4 * by, 0.33], scale: [0.065, 0.035, 0.03], color: '#f2a0a6' },
      { shape: 'sphere', pos: [0.27, 0.4 * by, 0.33], scale: [0.065, 0.035, 0.03], color: '#f2a0a6' },
      ...eyes({ x: 0.16, y: 0.5 * by, z: 0.41, size: 0.065, closed: asleep }),
    ];
  },

  /** Ember: small pup with candle-flame ears and tail. Hot-headed and quick. */
  emberpup(t, { asleep = false } = {}) {
    const [bx, by] = breathe(t, asleep ? 0.02 : 0.03);
    const flick = (o) => 1 + Math.sin((t + o) * TAU * 2) * (asleep ? 0.04 : 0.12);
    const hy = 0.7 * by;
    return [
      { shape: 'sphere', pos: [-0.17, 0.11, -0.22], scale: [0.11, 0.11, 0.13], color: '#d7702c' },
      { shape: 'sphere', pos: [0.17, 0.11, -0.22], scale: [0.11, 0.11, 0.13], color: '#d7702c' },
      { shape: 'sphere', pos: [0, 0.34 * by, -0.08], scale: [0.3 * bx, 0.27 * by, 0.36], color: '#f08a3c' },
      { shape: 'cone', pos: [0, 0.4, -0.36], rot: [-0.8, 0, 0], scale: [0.12, 0.42 * flick(0.3), 0.12], color: '#ffa93a', mat: 'unlit' },
      { shape: 'cone', pos: [0, 0.43, -0.37], rot: [-0.8, 0, 0], scale: [0.075, 0.3 * flick(0.6), 0.075], color: '#ffe27a', mat: 'unlit' },
      { shape: 'sphere', pos: [-0.14, 0.13, 0.17], scale: [0.08, 0.13, 0.08], color: '#d7702c' },
      { shape: 'sphere', pos: [0.14, 0.13, 0.17], scale: [0.08, 0.13, 0.08], color: '#d7702c' },
      { shape: 'sphere', pos: [0, 0.42 * by, 0.17], scale: [0.2, 0.17, 0.13], color: '#ffe2b8' },
      { shape: 'sphere', pos: [0, hy, 0.1], scale: [0.34 * bx, 0.3, 0.3], color: '#f08a3c' },
      ...[-1, 1].flatMap((s) => [
        { shape: 'cone', pos: [s * 0.19, hy + 0.17, 0.06], rot: [0, 0, -s * 0.35], scale: [0.12, 0.33 * flick(s * 0.25), 0.08], color: '#ffb43a' },
        { shape: 'cone', pos: [s * 0.2, hy + 0.18, 0.13], rot: [0, 0, -s * 0.35], scale: [0.07, 0.22 * flick(s * 0.25 + 0.4), 0.03], color: '#ffe27a', mat: 'unlit' },
      ]),
      { shape: 'sphere', pos: [0, hy - 0.08, 0.36], scale: [0.15, 0.1, 0.1], color: '#ffe2b8' },
      { shape: 'sphere', pos: [0, hy - 0.03, 0.455], scale: [0.04, 0.03, 0.03], color: INK, mat: 'gloss' },
      ...eyes({ x: 0.13, y: hy + 0.04, z: 0.375, size: 0.058, closed: asleep }),
    ];
  },

  /** Tide: a living water droplet with little fins. Bouncy and curious. */
  driplet(t, { asleep = false } = {}) {
    const bounce = asleep ? 0 : Math.abs(Math.sin(t * TAU)) * 0.05;
    const [bx, by] = breathe(t, asleep ? 0.02 : 0.04);
    const flap = asleep ? 0 : Math.sin(t * TAU * 2) * 0.25;
    const y0 = bounce;
    return [
      { shape: 'sphere', pos: [-0.15, 0.04, 0.1], scale: [0.1, 0.06, 0.12], color: '#2f86c9' },
      { shape: 'sphere', pos: [0.15, 0.04, 0.1], scale: [0.1, 0.06, 0.12], color: '#2f86c9' },
      { shape: 'sphere', pos: [0, y0 + 0.38 * by, 0], scale: [0.4 * bx, 0.38 * by, 0.38 * bx], color: '#4aa3e8', mat: 'gloss' },
      { shape: 'cone', pos: [0, y0 + 0.55 * by, -0.02], rot: [-0.12, 0, 0], scale: [0.3 * bx, 0.47 * by, 0.28 * bx], color: '#4aa3e8', mat: 'gloss' },
      { shape: 'sphere', pos: [0, y0 + 0.3 * by, 0.15], scale: [0.28 * bx, 0.22 * by, 0.25], color: '#a9dcff' },
      { shape: 'sphere', pos: [-0.4 * bx, y0 + 0.36, 0.04], rot: [0, 0, 0.6 + flap], scale: [0.15, 0.05, 0.1], color: '#2f86c9' },
      { shape: 'sphere', pos: [0.4 * bx, y0 + 0.36, 0.04], rot: [0, 0, -0.6 - flap], scale: [0.15, 0.05, 0.1], color: '#2f86c9' },
      { shape: 'sphere', pos: [-0.17, y0 + 0.6 * by, 0.25], rot: [0, 0, -0.5], scale: [0.04, 0.09, 0.03], color: '#ffffff', mat: 'unlit' },
      ...eyes({ x: 0.14, y: y0 + 0.44 * by, z: 0.34, size: 0.062, closed: asleep }),
    ];
  },

  /** Original practice dummy: a stitched sack on a post with a target on its chest. */
  dummy(t, { broken = false, color = '#c9a36b' } = {}) {
    const wood = '#7a5a36', rope = '#8c6b3f';
    if (broken) {
      return [
        { shape: 'cyl', pos: [0, 0.04, 0], scale: [0.35, 0.08, 0.35], color: '#5e4429' },
        { shape: 'cyl', pos: [0, 0.22, 0], scale: [0.06, 0.32, 0.06], color: wood },
        { shape: 'box', pos: [0.08, 0.4, 0], rot: [0, 0, -0.5], scale: [0.09, 0.06, 0.09], color: wood },
        { shape: 'sphere', pos: [0.42, 0.2, 0.05], rot: [0.2, 0.4, 1.35], scale: [0.3, 0.34, 0.22], color },
        { shape: 'cyl', pos: [0.43, 0.2, 0.27], rot: [1.45, 0, 0.3], scale: [0.15, 0.02, 0.15], color: '#e2574c' },
        { shape: 'sphere', pos: [-0.42, 0.16, 0.25], scale: [0.18, 0.17, 0.17], rot: [0, 0, 0.6], color },
        { shape: 'box', pos: [-0.62, 0.06, -0.1], rot: [0, 0.6, 0], scale: [0.55, 0.07, 0.07], color: wood },
        ...[[0.1, 0.08, 0.4], [-0.15, 0.05, 0.5], [0.7, 0.07, 0.25], [0.25, 0.42, 0.25], [-0.2, 0.35, 0.05], [0.55, 0.05, -0.2]].map(([x, y, z]) => (
          { shape: 'lowsphere', pos: [x, y, z], scale: 0.05, color: '#f3e5c0' })),
      ];
    }
    const sway = Math.sin(t * TAU) * 0.035;
    const R = (p) => [p[0] * Math.cos(sway) - p[1] * Math.sin(sway), p[0] * Math.sin(sway) + p[1] * Math.cos(sway), p[2]];
    const swayed = [
      { shape: 'cyl', pos: [0, 0.4, 0], scale: [0.06, 0.8, 0.06], color: wood },
      { shape: 'box', pos: [0, 0.88, -0.02], scale: [0.95, 0.07, 0.07], color: wood },
      { shape: 'sphere', pos: [0, 0.85, 0], scale: [0.31, 0.37, 0.24], color },
      { shape: 'cyl', pos: [0, 0.6, 0], scale: [0.24, 0.035, 0.18], color: rope },
      { shape: 'cyl', pos: [0, 1.12, 0], scale: [0.18, 0.035, 0.14], color: rope },
      { shape: 'cyl', pos: [0, 0.87, 0.22], rot: [Math.PI / 2, 0, 0], scale: [0.16, 0.02, 0.16], color: '#e2574c' },
      { shape: 'cyl', pos: [0, 0.87, 0.235], rot: [Math.PI / 2, 0, 0], scale: [0.105, 0.02, 0.105], color: '#f7f0e0' },
      { shape: 'cyl', pos: [0, 0.87, 0.25], rot: [Math.PI / 2, 0, 0], scale: [0.05, 0.02, 0.05], color: '#e2574c' },
      { shape: 'sphere', pos: [0, 1.32, 0], scale: [0.2, 0.19, 0.19], color },
      ...[-1, 1].flatMap((s) => [0.78, -0.78].map((r) => (
        { shape: 'box', pos: [s * 0.075, 1.35, 0.17], rot: [0, 0, r], scale: [0.07, 0.016, 0.02], color: '#3b2c1c', mat: 'unlit' }))),
      { shape: 'box', pos: [0, 1.25, 0.18], scale: [0.09, 0.012, 0.02], color: '#3b2c1c', mat: 'unlit' },
    ].map((p) => ({ ...p, pos: R(p.pos), rot: [p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, (p.rot?.[2] ?? 0) + sway] }));
    return [{ shape: 'cyl', pos: [0, 0.04, 0], scale: [0.35, 0.08, 0.35], color: '#5e4429' }, ...swayed];
  },
  /** Leaf foe: a round burr on six twiggy legs, covered in thorns. */
  thistleMite(t, { down = false } = {}) {
    const [bx, by] = breathe(t, down ? 0 : 0.05);
    const y = down ? 0.2 : 0.42 + Math.abs(Math.sin(t * TAU)) * 0.03;
    const sq = down ? 0.7 : 1;
    const thorns = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, up = i % 2 ? 0.55 : 0.15;
      const dx = Math.cos(a) * Math.cos(up), dz = Math.sin(a) * Math.cos(up) * 0.9 - 0.1, dy = Math.sin(up);
      thorns.push({ shape: 'cone', pos: [dx * 0.33 * bx, y + dy * 0.3 * sq, dz * 0.33], rot: [dz * 1.4, 0, -dx * 1.4], scale: [0.06, 0.18, 0.06], color: '#c7d96a' });
    }
    return [
      ...[-1, 1].flatMap((sx) => [-0.15, 0.05, 0.22].map((z) => (
        { shape: 'cyl', pos: [sx * 0.3, y * 0.45, z], rot: [0, 0, sx * (down ? 1.3 : 0.55)], scale: [0.025, y * 0.6 + 0.05, 0.025], color: '#5b4a2e' }))),
      { shape: 'sphere', pos: [0, y, 0], scale: [0.36 * bx, 0.33 * by * sq, 0.34 * bx], color: '#6fae4f' },
      { shape: 'lowsphere', pos: [0, y + 0.2 * sq, -0.05], scale: [0.2, 0.12, 0.18], color: '#4f8c3a' },
      ...thorns,
      { shape: 'sphere', pos: [0, y - 0.06 * sq, 0.31], scale: [0.09, 0.04, 0.03], color: '#3b2c1c', mat: 'unlit' },
      ...eyes({ x: 0.12, y: y + 0.08 * sq, z: 0.3, size: 0.06, closed: down, tilt: 0.3 }),
      ...(down ? dizzy(t, 0.75) : []),
    ];
  },

  /** Ember foe: a plump moth with glowing ember wings. */
  cinderMoth(t, { down = false } = {}) {
    const flap = down ? -0.2 : Math.sin(t * TAU * 2) * 0.45;
    const y = down ? 0.32 : 0.62 + Math.sin(t * TAU) * 0.05;
    const wings = [-1, 1].flatMap((sx) => [
      { shape: 'sphere', pos: [sx * 0.34, y + 0.12, -0.08], rot: [0, sx * 0.3, sx * (0.5 + flap)], scale: [0.32, 0.03, 0.24], color: '#e0773a' },
      { shape: 'sphere', pos: [sx * 0.36, y + 0.13, -0.05], rot: [0, sx * 0.3, sx * (0.5 + flap)], scale: [0.14, 0.035, 0.1], color: '#ffd25a', mat: 'unlit' },
      { shape: 'sphere', pos: [sx * 0.24, y - 0.1, -0.06], rot: [0, sx * 0.2, sx * (0.9 + flap * 0.6)], scale: [0.18, 0.03, 0.14], color: '#c95f2b' },
    ]);
    return [
      ...wings,
      { shape: 'sphere', pos: [0, y - 0.12, -0.05], scale: [0.15, 0.22, 0.15], color: '#7a4a33' },
      { shape: 'sphere', pos: [0, y + 0.08, 0.02], scale: [0.2, 0.18, 0.18], color: '#f2e0c0' },
      ...[-1, 1].flatMap((sx) => [
        { shape: 'cyl', pos: [sx * 0.08, y + 0.3, 0.05], rot: [0.3, 0, -sx * 0.4], scale: [0.012, 0.12, 0.012], color: '#3b2c1c' },
        { shape: 'sphere', pos: [sx * 0.13, y + 0.4, 0.09], scale: 0.035, color: '#ffa93a', mat: 'unlit' },
      ]),
      ...eyes({ x: 0.08, y: y + 0.12, z: 0.16, size: 0.05, closed: down }),
      ...(down ? dizzy(t, 0.55) : []),
    ];
  },

  /** Tide foe: a squishy slug with a shell-less wobble and two eye stalks. */
  puddleSlug(t, { down = false } = {}) {
    const [bx, by] = breathe(t, down ? 0 : 0.06);
    const sq = down ? 0.55 : 1;
    const wob = down ? 0 : Math.sin(t * TAU) * 0.08;
    return [
      { shape: 'sphere', pos: [0, 0.05, 0], scale: [0.5, 0.05, 0.42], color: '#9fd0f2', mat: 'gloss' },
      { shape: 'sphere', pos: [0, 0.2 * sq, -0.12], scale: [0.36 * bx, 0.2 * by * sq, 0.42], color: '#4f9fd8', mat: 'gloss' },
      { shape: 'sphere', pos: [0, 0.36 * sq, 0.16], scale: [0.25 * bx, 0.25 * by * sq, 0.24], color: '#4f9fd8', mat: 'gloss' },
      { shape: 'sphere', pos: [0, 0.26 * sq, 0.3], scale: [0.16, 0.1 * sq, 0.08], color: '#bfe4ff' },
      ...[-1, 1].flatMap((sx) => down
        ? [{ shape: 'sphere', pos: [sx * 0.09, 0.4 * sq, 0.34], scale: [0.05, 0.012, 0.02], color: INK, mat: 'unlit' }]
        : [
          { shape: 'cyl', pos: [sx * 0.09, 0.66, 0.18], rot: [0, 0, -sx * 0.2 + wob], scale: [0.025, 0.15, 0.025], color: '#3d86bd' },
          { shape: 'sphere', pos: [sx * 0.12 + wob * 0.6, 0.82, 0.2], scale: 0.06, color: '#ffffff' },
          { shape: 'sphere', pos: [sx * 0.12 + wob * 0.6, 0.82, 0.25], scale: 0.035, color: INK, mat: 'gloss' },
        ]),
      ...(down ? dizzy(t, 0.55) : []),
    ];
  },

  /** Tier-2 Leaf foe: a domed beetle with a mossy shell, bramble horn and six stubby legs. */
  brambleBeetle(t, { down = false } = {}) {
    const [bx, by] = breathe(t, down ? 0 : 0.03);
    const y = down ? 0.2 : 0.34 + Math.abs(Math.sin(t * TAU)) * 0.02;
    const sq = down ? 0.7 : 1;
    const nod = down ? 0.4 : Math.sin(t * TAU) * 0.08;
    return [
      ...[-1, 1].flatMap((sx) => [-0.2, 0, 0.2].map((z) => (
        { shape: 'cyl', pos: [sx * 0.34, y * 0.4, z], rot: [0, 0, sx * (down ? 1.3 : 0.7)], scale: [0.035, y * 0.5 + 0.04, 0.035], color: '#2f3a24' }))),
      { shape: 'sphere', pos: [0, y, -0.05], scale: [0.44 * bx, 0.3 * by * sq, 0.46], color: '#4f8a3c' },
      { shape: 'box', pos: [0, y + 0.22 * sq, -0.05], scale: [0.015, 0.06 * sq, 0.4], color: '#2f5a26', mat: 'unlit' },
      ...[[-0.2, 0.2, -0.2], [0.18, 0.24, 0.0], [-0.1, 0.26, 0.08], [0.22, 0.16, -0.28]].map(([x, h, z]) => (
        { shape: 'lowsphere', pos: [x, y + h * sq, z], scale: [0.09, 0.05, 0.09], color: '#8fbf5a' })),
      { shape: 'sphere', pos: [0, y - 0.02, 0.36], scale: [0.2, 0.16 * sq, 0.16], color: '#3a4a2c' },
      { shape: 'cone', pos: [0, y + 0.12 * sq, 0.5], rot: [1.1 + nod, 0, 0], scale: [0.07, 0.26, 0.07], color: '#7a5a34' },
      ...[-1, 1].map((sx) => ({ shape: 'cone', pos: [sx * 0.06, y + 0.18 * sq, 0.52], rot: [1.3 + nod, 0, -sx * 0.6], scale: [0.03, 0.1, 0.03], color: '#c7d96a' })),
      ...eyes({ x: 0.1, y: y + 0.02 * sq, z: 0.49, size: 0.05, closed: down, tilt: 0.3 }),
      ...(down ? dizzy(t, 0.6) : []),
    ];
  },

  /** Tier-2 Ember foe: a striped wasp with kiln-glow wings and a glowing stinger. */
  kilnWasp(t, { down = false } = {}) {
    const flap = down ? -0.3 : Math.sin(t * TAU * 3) * 0.5;
    const y = down ? 0.25 : 0.7 + Math.sin(t * TAU) * 0.06;
    return [
      ...[-1, 1].flatMap((sx) => [
        { shape: 'sphere', pos: [sx * 0.26, y + 0.2, -0.08], rot: [0, sx * 0.4, sx * (0.6 + flap)], scale: [0.26, 0.02, 0.12], color: '#ffe9b0', mat: 'gloss' },
        { shape: 'sphere', pos: [sx * 0.22, y + 0.12, -0.14], rot: [0, sx * 0.4, sx * (0.9 + flap)], scale: [0.18, 0.02, 0.09], color: '#ffc46a', mat: 'gloss' },
      ]),
      { shape: 'sphere', pos: [0, y - 0.08, -0.22], rot: [0.5, 0, 0], scale: [0.16, 0.16, 0.24], color: '#e8a23a' },
      { shape: 'cyl', pos: [0, y - 0.08, -0.2], rot: [0.5 + Math.PI / 2, 0, 0], scale: [0.165, 0.03, 0.165], color: '#3b2c1c' },
      { shape: 'cyl', pos: [0, y - 0.16, -0.32], rot: [0.5 + Math.PI / 2, 0, 0], scale: [0.12, 0.03, 0.12], color: '#3b2c1c' },
      { shape: 'cone', pos: [0, y - 0.26, -0.4], rot: [Math.PI - 0.6, 0, 0], scale: [0.05, 0.14, 0.05], color: '#ff6a2d', mat: 'unlit' },
      { shape: 'sphere', pos: [0, y + 0.02, 0.02], scale: [0.13, 0.12, 0.13], color: '#3b2c1c' },
      { shape: 'sphere', pos: [0, y + 0.1, 0.18], scale: [0.15, 0.14, 0.13], color: '#e8a23a' },
      ...[-1, 1].flatMap((sx) => [
        { shape: 'cyl', pos: [sx * 0.06, y + 0.3, 0.2], rot: [0.4, 0, -sx * 0.5], scale: [0.012, 0.1, 0.012], color: '#3b2c1c' },
        { shape: 'cyl', pos: [sx * 0.08, y - 0.12, 0.06], rot: [0.3, 0, sx * 0.4], scale: [0.015, 0.12, 0.015], color: '#3b2c1c' },
      ]),
      ...eyes({ x: 0.07, y: y + 0.13, z: 0.29, size: 0.045, closed: down, tilt: 0.4 }),
      ...(down ? dizzy(t, 0.5) : []),
    ];
  },

  /** Tier-2 Tide foe: a wide reef crab with one big claw and barnacle bumps. */
  reefCrab(t, { down = false } = {}) {
    const [bx, by] = breathe(t, down ? 0 : 0.03);
    const y = down ? 0.16 : 0.3;
    const snap = down ? 0.1 : 0.25 + Math.max(0, Math.sin(t * TAU)) * 0.35;
    const shell = '#d8604f', dark = '#a8443a';
    return [
      ...[-1, 1].flatMap((sx) => [-0.14, 0.02, 0.18].map((z) => (
        { shape: 'cyl', pos: [sx * 0.42, y * 0.5, z], rot: [0, 0, sx * (down ? 1.4 : 0.9)], scale: [0.03, y * 0.6 + 0.05, 0.03], color: dark }))),
      { shape: 'sphere', pos: [0, y, 0], scale: [0.48 * bx, 0.2 * by, 0.34], color: shell },
      ...[[-0.2, -0.1], [0.15, -0.16], [0.28, 0.02]].map(([x, z]) => ({ shape: 'lowsphere', pos: [x, y + 0.15, z], scale: [0.06, 0.04, 0.06], color: '#e8dcc4' })),
      // big claw (right), small claw (left)
      { shape: 'cyl', pos: [0.44, y + 0.06, 0.24], rot: [0, 0, -0.9], scale: [0.04, 0.12, 0.04], color: dark },
      { shape: 'sphere', pos: [0.52, y + 0.12, 0.38], scale: [0.16, 0.12, 0.14], color: shell },
      { shape: 'sphere', pos: [0.56, y + 0.12 + snap * 0.12, 0.5], rot: [-snap, 0, 0], scale: [0.09, 0.04, 0.1], color: shell },
      { shape: 'sphere', pos: [-0.42, y + 0.04, 0.28], scale: [0.08, 0.06, 0.08], color: shell },
      ...[-1, 1].flatMap((sx) => down
        ? [{ shape: 'sphere', pos: [sx * 0.1, y + 0.14, 0.3], scale: [0.05, 0.012, 0.02], color: INK, mat: 'unlit' }]
        : [
          { shape: 'cyl', pos: [sx * 0.1, y + 0.2, 0.24], scale: [0.02, 0.08, 0.02], color: dark },
          { shape: 'sphere', pos: [sx * 0.1, y + 0.3, 0.26], scale: 0.055, color: '#ffffff' },
          { shape: 'sphere', pos: [sx * 0.1, y + 0.3, 0.3], scale: 0.03, color: INK, mat: 'gloss' },
        ]),
      ...(down ? dizzy(t, 0.5) : []),
    ];
  },

  /** Boss: a hulking golem built from giant capsules, with a glowing core. */
  capsuleGolem(t, { down = false } = {}) {
    const [bx, by] = breathe(t, down ? 0 : 0.025);
    const y = down ? -0.25 : 0;
    const arm = down ? 1.2 : 0.25 + Math.sin(t * TAU) * 0.08;
    const metal = '#8a93a8', dark = '#5d6578', glass = '#d7e3ef';
    return [
      ...[-1, 1].flatMap((sx) => [
        { shape: 'cyl', pos: [sx * 0.2, 0.2, 0], scale: [0.13, 0.22, 0.13], color: dark },
        { shape: 'box', pos: [sx * 0.2, 0.05, 0.05], scale: [0.2, 0.08, 0.26], color: metal },
      ]),
      { shape: 'sphere', pos: [0, y + 0.72 * by, 0], scale: [0.45 * bx, 0.42 * by, 0.36], color: glass, mat: 'gloss' },
      { shape: 'cyl', pos: [0, y + 0.42, 0], scale: [0.42, 0.06, 0.34], color: dark },
      { shape: 'cyl', pos: [0, y + 1.03 * by, 0], scale: [0.36, 0.07, 0.28], color: metal },
      { shape: 'sphere', pos: [0, y + 0.72 * by, 0.3], scale: [0.13, 0.13, 0.09], color: down ? '#5d6578' : '#ff6a4d', mat: down ? 'toon' : 'unlit' },
      ...[-1, 1].flatMap((sx) => [
        { shape: 'sphere', pos: [sx * 0.52, y + 0.8, 0], scale: [0.14, 0.12, 0.14], color: metal },
        { shape: 'cyl', pos: [sx * 0.62, y + 0.55, 0.05], rot: [0, 0, sx * arm], scale: [0.1, 0.24, 0.1], color: glass, mat: 'gloss' },
        { shape: 'sphere', pos: [sx * (0.66 + arm * 0.18), y + 0.3, 0.08], scale: [0.14, 0.13, 0.14], color: metal },
      ]),
      { shape: 'sphere', pos: [0, y + 1.18 * by, 0.02], scale: [0.24, 0.17, 0.2], color: metal },
      { shape: 'box', pos: [0, y + 1.2 * by, 0.18], scale: [0.3, 0.06, 0.03], color: '#262a3d', mat: 'unlit' },
      ...(down ? [] : [-1, 1].map((sx) => ({ shape: 'sphere', pos: [sx * 0.08, y + 1.2 * by, 0.2], scale: [0.04, 0.025, 0.02], color: '#ffd34d', mat: 'unlit' }))),
      ...(down ? dizzy(t, 1.1) : []),
    ];
  },
};

/** Three little stars circling over a knocked-out foe. */
function dizzy(t, h) {
  return [0, 1, 2].map((i) => {
    const a = t * TAU + (i * TAU) / 3;
    return { shape: 'lowsphere', pos: [Math.cos(a) * 0.22, h, Math.sin(a) * 0.22], scale: 0.05, color: '#ffd34d', mat: 'unlit' };
  });
}
