#!/usr/bin/env node
/**
 * Colour XD mark only, circular, transparent — no square fill.
 * Writes favicon.svg, favicon.ico (16, 32, 48), and Apple touch icons.
 */
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public");
const source = await readFile(path.join(root, "public/brand/logo.svg"), "utf8");

const faviconSizes = [16, 32, 48];
const appleSizes = [120, 152, 167, 180];

async function circleMark(size) {
  const mark = await sharp(Buffer.from(source)).resize(size, size).ensureAlpha().png().toBuffer();
  const mask = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  return sharp(mark)
    .composite([{ input: mask, blend: "dest-in" }])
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
  faviconImages.push({ size, buffer: await circleMark(size) });
}
await writeFile(path.join(outDir, "favicon.ico"), faviconIco(faviconImages));
console.log("public/favicon.svg");
console.log("public/favicon.ico");

for (const size of appleSizes) {
  const filePath = path.join(outDir, `apple-touch-icon-${size}x${size}.png`);
  await writeFile(filePath, await circleMark(size));
  console.log(path.relative(root, filePath));
}
