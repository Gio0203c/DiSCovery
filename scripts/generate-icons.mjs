import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = path.resolve(__dirname, '..', 'public', 'icons');
mkdirSync(ICONS_DIR, { recursive: true });

// Minimal pure-Node PNG writer (RGBA) with smooth anti-aliased compass/plate DiSCovery logo
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter none
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function blend(dst, idx, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const inv = 1 - a;
  dst[idx] = Math.round(dst[idx] * inv + r * a);
  dst[idx + 1] = Math.round(dst[idx + 1] * inv + g * a);
  dst[idx + 2] = Math.round(dst[idx + 2] * inv + b * a);
  dst[idx + 3] = 255;
}

function renderIcon(size, rounded = true) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const radiusCorner = rounded ? size * 0.22 : 0;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const t = (x + y) / (2 * size);
      // Warm terracotta gradient (#E55B34 -> #BA3918)
      const bgR = Math.round(229 * (1 - t) + 186 * t);
      const bgG = Math.round(91 * (1 - t) + 57 * t);
      const bgB = Math.round(52 * (1 - t) + 24 * t);

      let bgAlpha = 1;
      if (rounded) {
        const qx = Math.max(Math.abs(x + 0.5 - cx) - (size / 2 - radiusCorner), 0);
        const qy = Math.max(Math.abs(y + 0.5 - cy) - (size / 2 - radiusCorner), 0);
        const distCorner = Math.hypot(qx, qy) - radiusCorner;
        bgAlpha = Math.max(0, Math.min(1, 0.5 - distCorner));
      }

      if (bgAlpha <= 0) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
        continue;
      }

      rgba[idx] = bgR;
      rgba[idx + 1] = bgG;
      rgba[idx + 2] = bgB;
      rgba[idx + 3] = Math.round(bgAlpha * 255);

      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);

      // Cream outer plate (#FAF8F5)
      const plateR = size * 0.305;
      if (dist < plateR + 1.5) {
        const a = Math.max(0, Math.min(1, plateR + 0.5 - dist));
        blend(rgba, idx, 250, 248, 245, a * bgAlpha);
      }

      // Inner terracotta ring
      const ringInner = size * 0.21;
      const ringOuter = size * 0.238;
      if (dist >= ringInner - 1.5 && dist <= ringOuter + 1.5) {
        const aIn = Math.max(0, Math.min(1, dist - (ringInner - 0.5)));
        const aOut = Math.max(0, Math.min(1, ringOuter + 0.5 - dist));
        const a = Math.min(aIn, aOut);
        blend(rgba, idx, 229, 91, 52, a * 0.85 * bgAlpha);
      }

      // Compass / fork-diamond needle
      const nx = Math.abs(dx) / (size * 0.082);
      const ny = Math.abs(dy) / (size * 0.235);
      const diamondDist = nx + ny;
      if (diamondDist < 1.06) {
        const a = Math.max(0, Math.min(1, (1 - diamondDist) * size * 0.08));
        if (dy < 0) {
          blend(rgba, idx, 217, 78, 40, a * bgAlpha);
        } else {
          blend(rgba, idx, 148, 52, 26, a * bgAlpha);
        }
      }

      // Center dark stone hub (#1C1917)
      const hubR = size * 0.045;
      if (dist < hubR + 1.5) {
        const a = Math.max(0, Math.min(1, hubR + 0.5 - dist));
        blend(rgba, idx, 28, 25, 23, a * bgAlpha);
      }
    }
  }

  return encodePng(size, size, rgba);
}

writeFileSync(path.join(ICONS_DIR, 'icon-192.png'), renderIcon(192, true));
writeFileSync(path.join(ICONS_DIR, 'icon-512.png'), renderIcon(512, true));
writeFileSync(path.join(ICONS_DIR, 'apple-touch-icon.png'), renderIcon(180, false));
console.log('Generated PNG icons in public/icons/');
