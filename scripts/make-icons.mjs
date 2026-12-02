// 不用任何套件，直接畫出 App 圖示 PNG（時間軸 + 三個色塊）。
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const inRoundRect = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.max(x0 + r, Math.min(x1 - r, x));
  const cy = Math.max(y0 + r, Math.min(y1 - r, y));
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};

/** 回傳某個點（0..1 座標）的顏色 [r,g,b,a]，畫家演算法由上往下找 */
function paint(x, y, { full, scale }) {
  const bgR = full ? 0 : 0.225;
  if (!inRoundRect(x, y, 0, 0, 1, 1, bgR)) return [0, 0, 0, 0];
  // 把內容縮到安全區
  const u = (x - 0.5) / scale + 0.5;
  const v = (y - 0.5) / scale + 0.5;
  const rows = [
    [0.28, '#ffd2a8', 0.8],
    [0.5, '#ffffff', 0.66],
    [0.72, '#9ff0dc', 0.74],
  ];
  const lineX = 0.3;
  for (const [cy] of rows) if ((u - lineX) ** 2 + (v - cy) ** 2 <= 0.058 ** 2) return [255, 255, 255, 255];
  for (const [cy, col, x1] of rows) if (inRoundRect(u, v, 0.4, cy - 0.062, x1, cy + 0.062, 0.062)) return [...hex(col), 255];
  if (Math.abs(u - lineX) <= 0.017 && v >= 0.2 && v <= 0.8) return [255, 255, 255, 150];
  // 背景漸層
  const t = (x + y) / 2;
  const a = hex('#6f62f2');
  const b = hex('#4b44d6');
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)).concat(255);
}

function render(size, opts) {
  const buf = Buffer.alloc(size * size * 4);
  const S = 4; // 每個像素 4x4 取樣做抗鋸齒
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = paint((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size, opts);
          // 半透明白線要疊在背景上
          if (c[3] > 0 && c[3] < 255) {
            const k = c[3] / 255;
            const under = bgOnlyColor((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size);
            r += c[0] * k + under[0] * (1 - k);
            g += c[1] * k + under[1] * (1 - k);
            b += c[2] * k + under[2] * (1 - k);
            a += 255;
            continue;
          }
          r += c[0] * (c[3] / 255);
          g += c[1] * (c[3] / 255);
          b += c[2] * (c[3] / 255);
          a += c[3];
        }
      }
      const n = S * S;
      const i = (py * size + px) * 4;
      const alpha = a / n;
      buf[i] = alpha ? Math.round(r / n / (alpha / 255)) : 0;
      buf[i + 1] = alpha ? Math.round(g / n / (alpha / 255)) : 0;
      buf[i + 2] = alpha ? Math.round(b / n / (alpha / 255)) : 0;
      buf[i + 3] = Math.round(alpha);
    }
  }
  return png(size, buf);
}
function bgOnlyColor(x, y) {
  const t = (x + y) / 2;
  const a = hex('#6f62f2');
  const b = hex('#4b44d6');
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);
}

const jobs = [
  ['icon-192.png', 192, { full: false, scale: 0.9 }],
  ['icon-512.png', 512, { full: false, scale: 0.9 }],
  ['maskable-512.png', 512, { full: true, scale: 0.72 }],
  ['apple-touch-icon.png', 180, { full: true, scale: 0.8 }],
];
for (const [name, size, opts] of jobs) writeFileSync(join(OUT, name), render(size, opts));
console.log('icons →', OUT);
