#!/usr/bin/env node
/**
 * White tent mark on a Glacier Teal square.
 * Writes favicon.ico (16, 32, 48) and Apple touch icons (120, 152, 167, 180).
 * Run: node scripts/generate-brand-icons.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public");
/** Glacier Teal, --color-brand-primary. */
const teal = "#0E6F73";

const faviconSizes = [16, 32, 48];
const appleSizes = [120, 152, 167, 180];

function tentSvg(size) {
  const pad = size * 0.22;
  const scale = (size - pad * 2) / 28;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${teal}"/>
  <g transform="translate(${pad} ${pad}) scale(${scale})" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M14 6L4.5 22.5h19L14 6Z"/>
    <path d="M12 3.5L14 6l2-2.5M10.5 22.5L14 14.5l3.5 8"/>
  </g>
</svg>`;
}

async function squarePng(size) {
  return sharp(Buffer.from(tentSvg(size))).png().toBuffer();
}

function faviconIco(images) {
  const count = images.length;
  const headerSize = 6 + count * 16;
  let offset = headerSize;
  const entries = [];
  for (const image of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(image.size >= 256 ? 0 : image.size, 0);
    entry.writeUInt8(image.size >= 256 ? 0 : image.size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(image.buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += image.buffer.length;
  }
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  return Buffer.concat([header, ...entries, ...images.map((image) => image.buffer)]);
}

await mkdir(outDir, { recursive: true });

const faviconImages = [];
for (const size of faviconSizes) {
  faviconImages.push({ size, buffer: await squarePng(size) });
}
const icoPath = path.join(outDir, "favicon.ico");
await writeFile(icoPath, faviconIco(faviconImages));
console.log(path.relative(root, icoPath));

for (const size of appleSizes) {
  const filePath = path.join(outDir, `apple-touch-icon-${size}x${size}.png`);
  await writeFile(filePath, await squarePng(size));
  console.log(path.relative(root, filePath));
}
