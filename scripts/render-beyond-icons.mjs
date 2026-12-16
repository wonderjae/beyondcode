#!/usr/bin/env node
// Original Beyond mark: a monochrome rounded tile and a double chevron.
// Raster sizes match the files the Tauri and GPUI builds already embed.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const icons = join(root, "src-tauri", "icons");

const TILE = [0x16, 0x16, 0x16, 255];
const MARK = [255, 255, 255, 255];

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function distToSeg(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const t = Math.max(
    0,
    Math.min(1, abx * abx + aby * aby === 0 ? 0 : ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)),
  );
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function onChevron(x, y, size) {
  const thick = Math.max(1.2, size * 0.078);
  const h = size * 0.2;
  const w = size * 0.15;
  const gap = size * 0.055;
  const x0 = (size - (w * 2 + gap)) / 2;
  const cy = size / 2;
  const arms = [
    [x0, cy - h, x0 + w, cy],
    [x0, cy + h, x0 + w, cy],
    [x0 + w + gap, cy - h, x0 + w + gap + w, cy],
    [x0 + w + gap, cy + h, x0 + w + gap + w, cy],
  ];
  return arms.some(([ax, ay, bx, by]) => distToSeg(x, y, ax, ay, bx, by) <= thick / 2);
}

function insideRound(x, y, size, radius) {
  if (x < 0 || y < 0 || x > size || y > size) return false;
  const cx = Math.min(Math.max(x, radius), size - radius);
  const cy = Math.min(Math.max(y, radius), size - radius);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function render(size, tile) {
  const rgba = Buffer.alloc(size * size * 4);
  const radius = size * 0.22;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const i = (y * size + x) * 4;
      if (tile && !insideRound(px, py, size, radius)) continue;
      if (onChevron(px, py, size)) {
        rgba.set(MARK, i);
      } else if (tile) {
        rgba.set(TILE, i);
      }
    }
  }
  return png(size, size, rgba);
}

function bmp(width, height, paint) {
  const row = Math.ceil((width * 3) / 4) * 4;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = paint(x, y);
      const o = (height - 1 - y) * row + x * 3;
      pixels[o] = b;
      pixels[o + 1] = g;
      pixels[o + 2] = r;
    }
  }
  const header = Buffer.alloc(54);
  header.write("BM", 0);
  header.writeUInt32LE(54 + pixels.length, 2);
  header.writeUInt32LE(54, 10);
  header.writeUInt32LE(40, 14);
  header.writeInt32LE(width, 18);
  header.writeInt32LE(height, 22);
  header.writeUInt16LE(1, 26);
  header.writeUInt16LE(24, 28);
  header.writeUInt32LE(pixels.length, 34);
  return Buffer.concat([header, pixels]);
}

function ico(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + entries.length * 16;
  const dir = [];
  const images = [];
  for (const { size, pngBytes } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(pngBytes.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += pngBytes.length;
    dir.push(entry);
    images.push(pngBytes);
  }
  return Buffer.concat([header, ...dir, ...images]);
}

function icns(entries) {
  const body = [];
  for (const [type, pngBytes] of entries) {
    const header = Buffer.alloc(8);
    header.write(type, 0);
    header.writeUInt32BE(8 + pngBytes.length, 4);
    body.push(header, pngBytes);
  }
  const data = Buffer.concat(body);
  const header = Buffer.alloc(8);
  header.write("icns", 0);
  header.writeUInt32BE(8 + data.length, 4);
  return Buffer.concat([header, data]);
}

const pngBySize = new Map();
function tilePng(size) {
  if (!pngBySize.has(size)) pngBySize.set(size, render(size, true));
  return pngBySize.get(size);
}

const files = [
  ["32x32.png", 32],
  ["128x128.png", 128],
  ["128x128@2x.png", 256],
  ["icon.png", 256],
  ["Square30x30Logo.png", 30],
  ["Square44x44Logo.png", 44],
  ["Square71x71Logo.png", 71],
  ["Square89x89Logo.png", 89],
  ["Square107x107Logo.png", 107],
  ["Square142x142Logo.png", 142],
  ["Square150x150Logo.png", 150],
  ["Square284x284Logo.png", 284],
  ["Square310x310Logo.png", 310],
  ["StoreLogo.png", 50],
];
for (const [name, size] of files) {
  writeFileSync(join(icons, name), tilePng(size));
}

writeFileSync(join(root, "public", "monocode.png"), tilePng(1024));
writeFileSync(
  join(root, "crates", "monocode-gpui", "assets", "monocode.png"),
  tilePng(1024),
);

writeFileSync(
  join(icons, "icon.ico"),
  ico([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, pngBytes: tilePng(size) }))),
);

writeFileSync(
  join(icons, "icon.icns"),
  icns([
    ["ic07", tilePng(128)],
    ["ic08", tilePng(256)],
    ["ic09", tilePng(512)],
    ["ic10", tilePng(1024)],
    ["ic11", tilePng(32)],
    ["ic12", tilePng(64)],
    ["ic13", tilePng(256)],
    ["ic14", tilePng(512)],
  ]),
);

const sidebarW = 164;
const sidebarH = 314;
writeFileSync(
  join(icons, "installer-sidebar.bmp"),
  bmp(sidebarW, sidebarH, (x, y) => {
    const mark = 96;
    const ox = (sidebarW - mark) / 2;
    const oy = 78;
    const lx = x - ox + 0.5;
    const ly = y - oy + 0.5;
    if (
      lx >= 0 &&
      ly >= 0 &&
      lx < mark &&
      ly < mark &&
      insideRound(lx, ly, mark, mark * 0.22) &&
      onChevron(lx, ly, mark)
    ) {
      return [255, 255, 255];
    }
    return [0x16, 0x16, 0x16];
  }),
);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="Beyond">
  <rect width="1024" height="1024" rx="226" fill="#161616"/>
  <g fill="none" stroke="#ffffff" stroke-width="80" stroke-linecap="round" stroke-linejoin="round">
    <path d="M318 307 L481 512 L318 717"/>
    <path d="M543 307 L706 512 L543 717"/>
  </g>
</svg>
`;
writeFileSync(join(icons, "beyond.svg"), svg);
writeFileSync(
  join(icons, "beyond-mark.svg"),
  svg.replace('<rect width="1024" height="1024" rx="226" fill="#161616"/>\n  ', ""),
);

console.log("wrote Beyond icons");
