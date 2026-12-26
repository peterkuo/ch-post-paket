// Custom minimalist parcel & letter frame icon for ch-post-paket (#f5f3ec + #e8b818 on #2c4239).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const stroke = n * 0.036;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x + 0.5;
      const v = y + 0.5;
      // Outer parcel box frame + tape seal + dimension ticks
      const left = n * 0.22, right = n * 0.78, top = n * 0.26, bot = n * 0.78;
      const dBox = Math.min(
        distToSegment(u, v, left, top, right, top),
        distToSegment(u, v, right, top, right, bot),
        distToSegment(u, v, right, bot, left, bot),
        distToSegment(u, v, left, bot, left, top)
      );
      const dFlap = Math.min(
        distToSegment(u, v, left, n * 0.42, right, n * 0.42),
        distToSegment(u, v, n * 0.50, top, n * 0.50, n * 0.42)
      );
      // Dimension ruler line on top
      const dRuler = Math.min(
        distToSegment(u, v, left, n * 0.17, right, n * 0.17),
        distToSegment(u, v, left, n * 0.14, left, n * 0.20),
        distToSegment(u, v, right, n * 0.14, right, n * 0.20)
      );
      // Subtle Swiss cross mark inside parcel corner
      const cx = n * 0.65, cy = n * 0.62, arm = n * 0.065;
      const dCross = Math.min(
        distToSegment(u, v, cx - arm, cy, cx + arm, cy),
        distToSegment(u, v, cx, cy - arm, cx, cy + arm)
      );
      const isWhite = Math.min(dBox, dFlap) < stroke;
      const isAmber = dRuler < stroke * 0.85 || dCross < stroke * 0.9;
      const color = isAmber ? 0xe8b818 : isWhite ? 0xf5f3ec : 0x2c4239;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
