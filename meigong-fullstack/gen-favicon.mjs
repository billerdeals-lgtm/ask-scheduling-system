// 生成网站图标：favicon.ico（多尺寸）、favicon.svg、favicon-180.png
// 运行：node gen-favicon.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

/* ---------- PNG 编码 ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePNG(rgba, size) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let p = 0;
  for (let y = 0; y < size; y++) {
    raw[p++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      raw[p++] = rgba[i]; raw[p++] = rgba[i + 1]; raw[p++] = rgba[i + 2]; raw[p++] = rgba[i + 3];
    }
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- 图形绘制（超采样抗锯齿） ---------- */
const BG = [37, 99, 235];
const WHITE = [255, 255, 255];
const DOTS = [
  { x: 0.42, y: 0.40, r: 0.055, c: [239, 68, 68] },
  { x: 0.56, y: 0.37, r: 0.055, c: [245, 158, 11] },
  { x: 0.68, y: 0.45, r: 0.055, c: [34, 197, 94] }
];
const SS = 4;

function colorAt(u, v) {
  const inRounded = roundedRect(u, v, 0.5, 0.5, 0.5, 0.5, 0.22);
  if (!inRounded) return null;
  let col = BG;
  if (ellipse(u, v, 0.5, 0.52, 0.31, 0.26)) col = WHITE;
  if (circle(u, v, 0.37, 0.64, 0.065)) col = BG;
  for (const d of DOTS) if (circle(u, v, d.x, d.y, d.r)) col = d.c;
  return col;
}
function roundedRect(u, v, cx, cy, hw, hh, r) {
  const dx = Math.abs(u - cx), dy = Math.abs(v - cy);
  if (dx > hw || dy > hh) return false;
  const qx = dx - (hw - r), qy = dy - (hh - r);
  if (qx > 0 && qy > 0) return qx * qx + qy * qy <= r * r;
  return true;
}
function ellipse(u, v, cx, cy, a, b) {
  const dx = (u - cx) / a, dy = (v - cy) / b;
  return dx * dx + dy * dy <= 1;
}
function circle(u, v, cx, cy, r) {
  const dx = u - cx, dy = v - cy;
  return dx * dx + dy * dy <= r * r;
}

function render(size) {
  const big = size * SS;
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (x * SS + sx + 0.5) / big;
          const v = (y * SS + sy + 0.5) / big;
          const c = colorAt(u, v);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
        }
      }
      const n = SS * SS;
      const i = (y * size + x) * 4;
      if (a === 0) { out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0; }
      else {
        const cov = a / (255 * n);           // 覆盖率
        out[i] = Math.round(r / (a / 255));
        out[i + 1] = Math.round(g / (a / 255));
        out[i + 2] = Math.round(b / (a / 255));
        out[i + 3] = Math.round(cov * 255);
      }
    }
  }
  return out;
}

/* ---------- 打包成 ICO（内嵌 PNG） ---------- */
function buildICO(sizes) {
  const pngs = sizes.map(s => encodePNG(render(s), s));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
  const entries = [];
  let offset = 6 + sizes.length * 16;
  for (let i = 0; i < sizes.length; i++) {
    const s = sizes[i];
    const e = Buffer.alloc(16);
    e[0] = s >= 256 ? 0 : s;
    e[1] = s >= 256 ? 0 : s;
    e[2] = 0; e[3] = 0;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(pngs[i].length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += pngs[i].length;
  }
  return Buffer.concat([header, ...entries, ...pngs]);
}

/* ---------- SVG ---------- */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#2563eb"/>
  <ellipse cx="32" cy="33.3" rx="19.8" ry="16.6" fill="#ffffff"/>
  <circle cx="23.7" cy="41" r="4.2" fill="#2563eb"/>
  <circle cx="26.9" cy="25.6" r="3.5" fill="#ef4444"/>
  <circle cx="35.8" cy="23.7" r="3.5" fill="#f59e0b"/>
  <circle cx="43.5" cy="28.8" r="3.5" fill="#22c55e"/>
</svg>
`;

writeFileSync(new URL('./public/favicon.ico', import.meta.url), buildICO([16, 32, 48]));
writeFileSync(new URL('./public/favicon.svg', import.meta.url), svg, 'utf8');
writeFileSync(new URL('./public/favicon-180.png', import.meta.url), encodePNG(render(180), 180));
console.log('已生成 public/favicon.ico, public/favicon.svg, public/favicon-180.png');
