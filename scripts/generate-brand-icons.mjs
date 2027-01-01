#!/usr/bin/env node
/**
 * Colour XD mark on white for favicon and Apple touch icons.
 * Writes favicon.svg, favicon.ico (16, 32, 48), and Apple touch icons (120, 152, 167, 180).
 * Run: node scripts/generate-brand-icons.mjs
 */
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public");
const source = await readFile(path.join(root, "public/brand/logo.svg"), "utf8");
const white = { r: 255, g: 255, b: 255, alpha: 1 };

const faviconSizes = [16, 32, 48];
const appleSizes = [120, 152, 167, 180];

async function colourMark(size, padRatio) {
  const pad = Math.round(size * padRatio);
  const inner = Math.max(1, size - pad * 2);
  const mark = await sharp(Buffer.from(source)).resize(inner, inner).png().toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: white },
  })
    .composite([{ input: mark, left: pad, top: pad }])
    .png()
    .toBuffer();
}

function faviconIco(images) {
  const count = images.length;
  let offset = 6 + count * 16;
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
await copyFile(path.join(root, "public/brand/logo.svg"), path.join(outDir, "favicon.svg"));

const faviconImages = [];
for (const size of faviconSizes) {
  faviconImages.push({ size, buffer: await colourMark(size, 0.04) });
}
await writeFile(path.join(outDir, "favicon.ico"), faviconIco(faviconImages));
console.log("public/favicon.svg");
console.log("public/favicon.ico");

for (const size of appleSizes) {
  const filePath = path.join(outDir, `apple-touch-icon-${size}x${size}.png`);
  await writeFile(filePath, await colourMark(size, 0.06));
  console.log(path.relative(root, filePath));
}
