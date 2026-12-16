// Generates simple placeholder PNG icons (a glass capsule) with no dependencies.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const rows = [];
  const inPill = (x, y, cx, cy, w, h) => {
    const r = w / 2, top = cy - h / 2 + r, bot = cy + h / 2 - r;
    const yy = Math.min(Math.max(y, top), bot);
    return (x - cx) ** 2 + (y - yy) ** 2 <= r * r;
  };
  for (let y = 0; y < size; y++) {
    const row = [0];
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      let col = [29, 36, 51];
      if (inPill(u, v, 0.5, 0.56, 0.36, 0.62)) col = v > 0.5 ? [91, 191, 106] : [230, 238, 245];
      if (inPill(u, v, 0.5, 0.56, 0.36, 0.62) && !inPill(u, v, 0.5, 0.56, 0.32, 0.58)) col = [58, 69, 96];
      if (Math.abs(u - 0.5) < 0.21 && v > 0.21 && v < 0.27) col = [107, 116, 136];
      row.push(...col);
    }
    rows.push(Buffer.from(row));
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [192, 512]) writeFileSync(`public/icon-${s}.png`, png(s));
console.log('icons written');
