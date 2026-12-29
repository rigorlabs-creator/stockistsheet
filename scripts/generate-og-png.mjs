import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Deterministic zero-dependency 1200x630 PNG generator for StockistSheet OpenGraph / Twitter Card.
 * Mirrors public/og-image.svg palette & composition with crisp vector primitives and bitmap typography.
 */

const WIDTH = 1200;
const HEIGHT = 630;
const buf = new Uint8Array(WIDTH * HEIGHT * 4);

function hexToRgba(hex, alpha = 255) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    alpha,
  ];
}

function blendPixel(x, y, rgba) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return;
  const idx = (y * WIDTH + x) * 4;
  const a = rgba[3] / 255;
  if (a >= 1) {
    buf[idx] = rgba[0];
    buf[idx + 1] = rgba[1];
    buf[idx + 2] = rgba[2];
    buf[idx + 3] = 255;
    return;
  }
  const inv = 1 - a;
  buf[idx] = Math.round(rgba[0] * a + buf[idx] * inv);
  buf[idx + 1] = Math.round(rgba[1] * a + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(rgba[2] * a + buf[idx + 2] * inv);
  buf[idx + 3] = 255;
}

function fillRect(x, y, w, h, hex, alpha = 255) {
  const c = hexToRgba(hex, alpha);
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(WIDTH, Math.ceil(x + w));
  const y1 = Math.min(HEIGHT, Math.ceil(y + h));
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      blendPixel(px, py, c);
    }
  }
}

function fillRoundedRect(x, y, w, h, r, hex, alpha = 255) {
  const c = hexToRgba(hex, alpha);
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(WIDTH, Math.ceil(x + w));
  const y1 = Math.min(HEIGHT, Math.ceil(y + h));
  const rr = Math.min(r, w / 2, h / 2);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const dx = Math.max(x + rr - px, 0, px - (x + w - rr - 1));
      const dy = Math.max(y + rr - py, 0, py - (y + h - rr - 1));
      if (dx * dx + dy * dy <= rr * rr) {
        blendPixel(px, py, c);
      }
    }
  }
}

function strokeRoundedRect(x, y, w, h, r, strokeWidth, hex, alpha = 255) {
  const c = hexToRgba(hex, alpha);
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(WIDTH, Math.ceil(x + w));
  const y1 = Math.min(HEIGHT, Math.ceil(y + h));
  const rr = Math.min(r, w / 2, h / 2);
  const innerX = x + strokeWidth;
  const innerY = y + strokeWidth;
  const innerW = w - strokeWidth * 2;
  const innerH = h - strokeWidth * 2;
  const innerR = Math.max(0, rr - strokeWidth);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const odx = Math.max(x + rr - px, 0, px - (x + w - rr - 1));
      const ody = Math.max(y + rr - py, 0, py - (y + h - rr - 1));
      if (odx * odx + ody * ody > rr * rr) continue;
      const idx = Math.max(innerX + innerR - px, 0, px - (innerX + innerW - innerR - 1));
      const idy = Math.max(innerY + innerR - py, 0, py - (innerY + innerH - innerR - 1));
      if (idx * idx + idy * idy <= innerR * innerR && px >= innerX && px < innerX + innerW && py >= innerY && py < innerY + innerH) {
        continue;
      }
      blendPixel(px, py, c);
    }
  }
}

// Compact crisp 5x7 uppercase/lowercase/digit/symbol bitmap font
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '%': ['11001', '11010', '00100', '00100', '01011', '10011', '00000'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '·': ['00000', '00000', '00100', '01110', '00100', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawText(text, x, y, scale, hex) {
  const upper = text.toUpperCase();
  let cx = x;
  for (const ch of upper) {
    const glyph = FONT[ch] || FONT[' '];
    for (let row = 0; row < glyph.length; row++) {
      for (let col = 0; col < glyph[row].length; col++) {
        if (glyph[row][col] === '1') {
          fillRect(cx + col * scale, y + row * scale, scale, scale, hex);
        }
      }
    }
    cx += 6 * scale;
  }
}

// 1. Warm Parchment Canvas + Outer Frame
fillRect(0, 0, WIDTH, HEIGHT, '#F6F3EE');
strokeRoundedRect(24, 24, 1152, 582, 10, 2, '#E2DBD0');

// 2. Brand Mark (top-left)
fillRoundedRect(68, 68, 42, 48, 5, '#2B2520');
fillRect(96, 68, 14, 14, '#3D5245');
fillRoundedRect(75, 78, 14, 16, 2, '#FAF8F4');
fillRoundedRect(93, 85, 11, 10, 2, '#9A6B2F');
fillRect(75, 101, 28, 3, '#FAF8F4');
fillRect(75, 108, 20, 3, '#C7BDB0');

drawText('STOCKIST', 128, 78, 4, '#1E1B18');
drawText('SHEET', 324, 78, 4, '#3D5245');

// 3. Editorial Headline & Subcopy
drawText('WHOLESALE MARGIN', 68, 168, 5, '#1E1B18');
drawText('SIMULATOR & PDF', 68, 218, 5, '#1E1B18');
drawText('LINE SHEETS.', 68, 268, 5, '#3D5245');

drawText('AUDIT COGS, KEYSTONE & CHANNEL FEES LOCALLY', 68, 336, 2, '#524B44');
drawText('EXPORT BUYER-SAFE PDFS WITH ZERO COST LEAKAGE', 68, 360, 2, '#524B44');

// 4. Trust Pills
fillRoundedRect(68, 420, 214, 42, 21, '#EAF3EC');
strokeRoundedRect(68, 420, 214, 42, 21, 1.5, '#B7D5BF');
drawText('100% LOCAL', 112, 434, 2, '#1F5132');

fillRoundedRect(296, 420, 224, 42, 21, '#FFFFFF');
strokeRoundedRect(296, 420, 224, 42, 21, 1.5, '#E2DBD0');
drawText('ZERO COGS LEAK', 324, 434, 2, '#1E1B18');

fillRoundedRect(534, 420, 152, 42, 21, '#FFFFFF');
strokeRoundedRect(534, 420, 152, 42, 21, 1.5, '#E2DBD0');
drawText('LETTER / A4', 546, 434, 2, '#1E1B18');

// Domain footer
drawText('STOCKISTSHEET.RIGORLABS.DEV', 68, 548, 2, '#665E55');

// 5. Right-hand Miniature Sheet Preview Card
fillRoundedRect(740, 62, 392, 468, 8, '#1E1B18', 22);
fillRoundedRect(732, 54, 392, 468, 6, '#FFFFFF');
strokeRoundedRect(732, 54, 392, 468, 6, 2, '#E2DBD0');

drawText('ARTISAN CANDLE CO.', 760, 78, 2, '#1E1B18');
drawText('2027 WHOLESALE LINE SHEET', 760, 98, 1.5, '#665E55');
fillRect(760, 116, 336, 2, '#1E1B18');

// 2x2 Product Cards inside sheet
const cards = [
  { x: 760, y: 132, bottle: '#8B5124', name: 'HINOKI CANDLE', price: 'W $16 · R $34' },
  { x: 938, y: 132, bottle: '#53685B', name: 'FIG DIFFUSER', price: 'W $19 · R $40' },
  { x: 760, y: 286, bottle: '#583318', name: 'LINEN MIST', price: 'W $11 · R $22' },
  { x: 938, y: 286, bottle: '#C9A978', name: 'BOTANICAL SOAP', price: 'W $5.50 · R $11' },
];
for (const card of cards) {
  fillRoundedRect(card.x, card.y, 158, 140, 4, '#FAF8F4');
  strokeRoundedRect(card.x, card.y, 158, 140, 4, 1, '#E2DBD0');
  fillRoundedRect(card.x + 12, card.y + 10, 134, 66, 3, '#EFE9DF');
  fillRoundedRect(card.x + 66, card.y + 21, 26, 44, 4, card.bottle);
  drawText(card.name, card.x + 12, card.y + 90, 1.5, '#1E1B18');
  drawText(card.price, card.x + 12, card.y + 110, 1.5, '#524B44');
}

fillRect(760, 442, 336, 1, '#E2DBD0');
drawText('ORDERING & WHOLESALE INFO', 760, 456, 1.5, '#1E1B18');
drawText('OPENING MIN $250 · SHIPS 5-7 DAYS', 760, 476, 1.3, '#665E55');

// Floating Margin Pill (positioned cleanly below the sheet card with zero overlap)
fillRoundedRect(758, 538, 340, 44, 22, '#EAF3EC');
strokeRoundedRect(758, 538, 340, 44, 22, 2, '#B7D5BF');
drawText('68.8% DIRECT · 46% MKT', 797, 553, 2, '#1F5132');

// Encode PNG (IHDR + IDAT + IEND)
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(WIDTH, 0);
ihdr.writeUInt32BE(HEIGHT, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const stride = WIDTH * 4;
const raw = Buffer.alloc((stride + 1) * HEIGHT);
for (let y = 0; y < HEIGHT; y++) {
  raw[y * (stride + 1)] = 0; // filter None
  Buffer.from(buf.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1);
}
const idat = zlib.deflateSync(raw, { level: 9 });

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  makeChunk('IHDR', ihdr),
  makeChunk('IDAT', idat),
  makeChunk('IEND', Buffer.alloc(0)),
]);

const outPaths = [path.resolve('public', 'og-image.png')];
if (fs.existsSync(path.resolve('dist'))) {
  outPaths.push(path.resolve('dist', 'og-image.png'));
}
for (const out of outPaths) {
  fs.writeFileSync(out, png);
}
console.log(`Generated deterministic ${WIDTH}x${HEIGHT} OG PNG (${png.length} bytes) -> ${outPaths.join(', ')}`);
