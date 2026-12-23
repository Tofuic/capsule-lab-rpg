// Tiny zero-dependency offline toon renderer: low-poly meshes -> cel-shaded, outlined RGBA sprites.
// Deterministic (no randomness, no GPU), so the same model data always produces the same PNG bytes.
import { deflateSync, crc32 } from 'node:zlib';

// ---------- small vector helpers ----------
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------- unit primitives: { pos: [x,y,z][], nrm: [x,y,z][], tri: [i,j,k][] } ----------
function icosphere(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  let pos = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let tri = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const cache = new Map(), next = [];
    const mid = (a, b) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!cache.has(k)) { cache.set(k, pos.length); pos.push(norm(mix(pos[a], pos[b], 0.5))); }
      return cache.get(k);
    };
    for (const [a, b, c] of tri) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    tri = next;
  }
  return { pos, nrm: pos.map((p) => p.slice()), tri };
}
/** Cone: base radius 1 at y=0, apex at y=1. */
function cone(seg) {
  const pos = [], nrm = [], tri = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push([s, 0, c]); nrm.push(norm([s, 0.6, c]));
    pos.push([0, 1, 0]); nrm.push(norm([s, 0.6, c]));
  }
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tri.push([i * 2, j * 2, i * 2 + 1]); }
  const cb = pos.length; pos.push([0, 0, 0]); nrm.push([0, -1, 0]);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tri.push([cb, j * 2, i * 2]); }
  return { pos, nrm, tri };
}
/** Cylinder: radius 1, y from -0.5 to 0.5, flat caps. */
function cylinder(seg) {
  const pos = [], nrm = [], tri = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push([s, -0.5, c], [s, 0.5, c]); nrm.push([s, 0, c], [s, 0, c]);
  }
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tri.push([i * 2, j * 2, i * 2 + 1], [j * 2, j * 2 + 1, i * 2 + 1]); }
  for (const [y, ny] of [[0.5, 1], [-0.5, -1]]) {
    const base = pos.length; pos.push([0, y, 0]); nrm.push([0, ny, 0]);
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push([Math.sin(a), y, Math.cos(a)]); nrm.push([0, ny, 0]); }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tri.push(ny > 0 ? [base, base + 1 + i, base + 1 + j] : [base, base + 1 + j, base + 1 + i]); }
  }
  return { pos, nrm, tri };
}
function box() {
  const pos = [], nrm = [], tri = [];
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  for (const [n, u, v] of faces) {
    const b = pos.length;
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push([0, 1, 2].map((k) => 0.5 * n[k] + 0.5 * su * u[k] + 0.5 * sv * v[k])); nrm.push(n);
    }
    tri.push([b, b + 1, b + 2], [b, b + 2, b + 3]);
  }
  return { pos, nrm, tri };
}
const PRIMS = { sphere: icosphere(2), lowsphere: icosphere(1), cone: cone(10), cyl: cylinder(12), box: box() };

// ---------- transforms ----------
/** Rotation matrix from Euler angles applied in X, then Y, then Z order. */
function rotM([rx, ry, rz]) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const X = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Z = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  return mul(Z, mul(Y, X));
}
const apply = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];

/**
 * Part: { shape, pos, scale, rot?, color, mat?: 'toon'|'gloss'|'unlit', parent? }.
 * Returns world-space triangles with per-vertex normals.
 */
function partTris(p, id) {
  const g = PRIMS[p.shape];
  if (!g) throw new Error(`unknown shape ${p.shape}`);
  const s = typeof p.scale === 'number' ? [p.scale, p.scale, p.scale] : p.scale;
  const R = rotM(p.rot ?? [0, 0, 0]);
  const P = g.pos.map((v) => { const w = apply(R, [v[0] * s[0], v[1] * s[1], v[2] * s[2]]); return [w[0] + p.pos[0], w[1] + p.pos[1], w[2] + p.pos[2]]; });
  // Normals of a scaled shape transform by the inverse scale.
  const N = g.nrm.map((n) => norm(apply(R, [n[0] / s[0], n[1] / s[1], n[2] / s[2]])));
  return g.tri.map(([a, b, c]) => ({ v: [P[a], P[b], P[c]], n: [N[a], N[b], N[c]], col: hex(p.color), mat: p.mat ?? 'toon', id }));
}

// ---------- look ----------
export const LOOK = {
  light: norm([-0.55, 0.85, 0.55]),     // key light, view space (upper-left, toward camera)
  rimDir: norm([0.8, 0.25, -0.2]),      // rim light from the right/back
  shadowTint: hex('#3e3a78'),           // cool purple shadows
  ink: hex('#262a3d'),                  // silhouette outline
  outlinePx: 2.2,                       // outline width in output pixels
  depthEdge: 0.07,                      // world-unit depth gap that draws an inner line
};

function shade(base, n, mat) {
  if (mat === 'unlit') return base;
  const ndl = dot(n, LOOK.light);
  let c;
  if (ndl > 0.42) c = mix(base, [255, 250, 235], 0.08);              // lit band (slightly warm)
  else if (ndl > -0.1) c = mix(base, LOOK.shadowTint, 0.16);          // mid band
  else c = mix(base, LOOK.shadowTint, 0.38);                          // shadow band
  const facing = n[2];
  if (facing < 0.38 && dot(n, LOOK.rimDir) > 0.35) c = mix(c, [255, 255, 255], 0.28); // rim
  if (mat === 'gloss') {
    const h = norm([LOOK.light[0], LOOK.light[1], LOOK.light[2] + 1]);
    if (dot(n, h) > 0.955) c = mix(c, [255, 255, 255], 0.85);
  }
  return c;
}

/**
 * Render parts to an RGBA buffer.
 * holdout: the first N parts only block the view and cast outlines; their own pixels are left out. Used to
 * render an add-on (such as an arm part) as a separate layer that fits exactly over the body sprite.
 * view: { w, h, yaw, pitch, scale (px per world unit), originX, originY (px where world (0,0,0) lands) }
 */
export function render(parts, view, ss = 3, holdout = 0) {
  const W = view.w * ss, H = view.h * ss, N = W * H;
  const depth = new Float32Array(N).fill(-Infinity);
  const colR = new Uint8ClampedArray(N), colG = new Uint8ClampedArray(N), colB = new Uint8ClampedArray(N);
  const ids = new Int16Array(N).fill(-1);
  const ry = rotM([0, view.yaw, 0]), rx = rotM([view.pitch, 0, 0]);
  const toView = (v) => apply(rx, apply(ry, v));
  const k = view.scale * ss, ox = view.originX * ss, oy = view.originY * ss;

  let bx0 = W, bx1 = -1, by0 = H, by1 = -1; // drawn area, so the outline pass can skip empty space
  parts.forEach((part, id) => {
    for (const t of partTris(part, id)) {
      const vv = t.v.map(toView), nn = t.n.map(toView);
      const sx = vv.map((v) => ox + v[0] * k), sy = vv.map((v) => oy - v[1] * k);
      const area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sx[2] - sx[0]) * (sy[1] - sy[0]);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(...sx))), x1 = Math.min(W - 1, Math.ceil(Math.max(...sx)));
      const y0 = Math.max(0, Math.floor(Math.min(...sy))), y1 = Math.min(H - 1, Math.ceil(Math.max(...sy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((sx[1] - px) * (sy[2] - py) - (sx[2] - px) * (sy[1] - py)) / area;
        const w1 = ((sx[2] - px) * (sy[0] - py) - (sx[0] - px) * (sy[2] - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * vv[0][2] + w1 * vv[1][2] + w2 * vv[2][2];
        const i = y * W + x;
        if (z <= depth[i]) continue;
        const n = norm([0, 1, 2].map((j) => w0 * nn[0][j] + w1 * nn[1][j] + w2 * nn[2][j]));
        const c = shade(t.col, n, t.mat);
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        depth[i] = z; ids[i] = id; colR[i] = c[0]; colG[i] = c[1]; colB[i] = c[2];
      }
    }
  });

  // Outline pass: a pixel becomes ink if a nearby pixel is clearly in front of it (or it is empty).
  const R = LOOK.outlinePx * ss, R2 = R * R, ri = Math.ceil(R);
  const offs = [];
  for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) if (dx * dx + dy * dy <= R2 && (dx || dy)) offs.push([dx, dy]);
  const outA = new Uint8ClampedArray(N), outR = new Uint8ClampedArray(N), outG = new Uint8ClampedArray(N), outB = new Uint8ClampedArray(N);
  const ink = LOOK.ink;
  for (let y = Math.max(0, by0 - ri); y <= Math.min(H - 1, by1 + ri); y++) for (let x = Math.max(0, bx0 - ri); x <= Math.min(W - 1, bx1 + ri); x++) {
    const i = y * W + x, d = depth[i], empty = ids[i] < 0, held = ids[i] < holdout;
    let edge = false;
    for (const [dx, dy] of offs) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const j = Y * W + X;
      if (ids[j] < 0 || (held && ids[j] < holdout)) continue; // body-on-body lines belong to the body sheet
      if (empty || (ids[j] !== ids[i] && depth[j] - d > LOOK.depthEdge)) { edge = true; break; }
    }
    if (edge) {
      const c = empty ? ink : mix([colR[i], colG[i], colB[i]], ink, 0.72);
      outR[i] = c[0]; outG[i] = c[1]; outB[i] = c[2]; outA[i] = 255;
    } else if (!held) { outR[i] = colR[i]; outG[i] = colG[i]; outB[i] = colB[i]; outA[i] = 255; }
  }

  // Box-filter downsample with premultiplied alpha.
  const out = new Uint8Array(view.w * view.h * 4), n2 = ss * ss;
  for (let y = 0; y < view.h; y++) for (let x = 0; x < view.w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const i = (y * ss + sy) * W + x * ss + sx, al = outA[i] / 255;
      r += outR[i] * al; g += outG[i] * al; b += outB[i] * al; a += al;
    }
    const o = (y * view.w + x) * 4;
    if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
    out[o + 3] = Math.round((a / n2) * 255);
  }
  return out;
}

// ---------- image helpers ----------
/** Copy an RGBA tile into a larger RGBA sheet at (dx, dy). */
export function blit(sheet, sw, tile, tw, th, dx, dy) {
  for (let y = 0; y < th; y++) sheet.set(tile.subarray(y * tw * 4, (y + 1) * tw * 4), ((dy + y) * sw + dx) * 4);
}

export function encodePNG(rgba, w, h) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
