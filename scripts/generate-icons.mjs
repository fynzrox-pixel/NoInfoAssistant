#!/usr/bin/env node
/**
 * Generates real raster icons (PNG + ICO) for the NoInfoAssistant desktop shell
 * from the brand SVG artwork. No placeholder images are ever produced.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../apps/desktop/assets');
const SIZES = [16, 32, 48, 64, 128, 256];

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#A78BFA"/><stop offset="0.5" stop-color="#8B5CF6"/><stop offset="1" stop-color="#3B82F6"/>
    </linearGradient>
    <filter id="s" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="64" height="64" rx="18" fill="#0D0D18"/>
  <path d="M20 46V18l24 28V18" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" filter="url(#s)"/>
  <circle cx="46" cy="18" r="3" fill="#A78BFA"/>
</svg>`;

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const images = [];
  for (const size of SIZES) {
    const buffer = await sharp(Buffer.from(SVG), { density: 384 }).resize(size, size, { fit: 'cover' }).png().toBuffer();
    images.push({ size, buffer });
  }
  const largest = images[images.length - 1];
  await sharp(largest.buffer).png().toFile(path.join(OUT_DIR, 'icon.png'));

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  // ICO layout: ICONDIR header, then ALL ICONDIRENTRY records, then ALL image payloads.
  const entries = [];
  const payloads = [];
  let offset = 6 + 16 * images.length;
  for (const { size, buffer } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size > 255 ? 0 : size, 0);
    entry.writeUInt8(size > 255 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    payloads.push(buffer);
    offset += buffer.length;
  }
  const out = Buffer.concat([header, ...entries, ...payloads]);
  fs.writeFileSync(path.join(OUT_DIR, 'icon.ico'), out);
  console.log(`Icons generated in ${OUT_DIR}: png + ico (${images.length} sizes)`);
}

main().catch((err) => { console.error(err); process.exit(1); });
