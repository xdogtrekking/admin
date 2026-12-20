#!/usr/bin/env node
/**
 * Build-time copy of docs icons/*.svg into a generated module.
 * Do not commit the generated file — docs icons stay the source of truth.
 * The browser must never load these files from the private docs repo.
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CATEGORY_ICON_COUNT,
  DOCS_AI_ICONS_COMMIT,
  DOCS_ICONS_COMMIT,
  DOCS_ICONS_PATH,
  DOCS_REPO,
  GENERATE_DESCRIPTION_ICON,
  LOCAL_CATEGORY_ICONS,
} from "./docs-design-pin.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, LOCAL_CATEGORY_ICONS);
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function exists(filePath) {
  try {
    await access(filePath, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

function blobSha(data) {
  return createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");
}

function githubHeaders(token, accept) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    "User-Agent": "xdogtrekking-admin-build",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function fetchViaGitHubApi(token) {
  const listUrl = `https://api.github.com/repos/${DOCS_REPO}/contents/${DOCS_ICONS_PATH}?ref=${DOCS_ICONS_COMMIT}`;
  const listResponse = await fetch(listUrl, { headers: githubHeaders(token, "application/vnd.github+json") });
  if (!listResponse.ok) {
    const body = await listResponse.text();
    throw new Error(`GitHub Contents API ${listResponse.status} for ${DOCS_ICONS_PATH}@${DOCS_ICONS_COMMIT}: ${body.slice(0, 200)}`);
  }
  const listing = await listResponse.json();
  if (!Array.isArray(listing)) throw new Error("Docs icons listing was not a directory.");
  const files = listing.filter((item) => item?.type === "file" && typeof item.name === "string" && item.name.endsWith(".svg"));
  const icons = [];
  for (const file of files) {
    const fileUrl = `https://api.github.com/repos/${DOCS_REPO}/contents/${DOCS_ICONS_PATH}/${encodeURIComponent(file.name)}?ref=${DOCS_ICONS_COMMIT}`;
    const response = await fetch(fileUrl, { headers: githubHeaders(token, "application/vnd.github.raw") });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`GitHub Contents API ${response.status} for ${file.name}: ${body.slice(0, 200)}`);
    }
    const data = Buffer.from(await response.arrayBuffer());
    if (file.sha && blobSha(data) !== file.sha) {
      throw new Error(`Downloaded ${file.name} does not match the docs blob sha.`);
    }
    icons.push({ name: file.name, svg: data.toString("utf8") });
  }
  return icons;
}

async function readIconDir(dir) {
  if (!(await exists(dir))) return null;
  const names = (await readdir(dir)).filter((name) => name.endsWith(".svg")).sort();
  if (names.length === 0) return null;
  const icons = [];
  for (const name of names) {
    icons.push({ name, svg: await readFile(path.join(dir, name), "utf8") });
  }
  return icons;
}

async function fetchFromLocalDocsClone() {
  const candidates = [process.env.DOCS_ICONS_DIR, process.env.DOCS_REPO_PATH, path.join(root, "..", "docs"), "/agent/repos/docs"].filter(
    Boolean,
  );
  for (const candidate of candidates) {
    const nested = path.join(candidate, DOCS_ICONS_PATH);
    const dir = (await exists(nested)) ? nested : candidate;
    const icons = await readIconDir(dir);
    if (icons) return icons;
  }
  return null;
}

function parseIcon(name, svg) {
  const id = name.replace(/\.svg$/, "");
  if (!idPattern.test(id)) throw new Error(`Icon file name is not an id: ${name}`);
  if (/<script/i.test(svg) || /\son[a-z]+\s*=/i.test(svg)) throw new Error(`Icon ${name} contains markup that cannot be inlined.`);
  const open = svg.match(/<svg\b([^>]*)>/i);
  if (!open) throw new Error(`Icon ${name} has no svg root.`);
  const viewBox = open[1].match(/\bviewBox="([^"]+)"/);
  if (!viewBox) throw new Error(`Icon ${name} has no viewBox.`);
  if (viewBox[1] !== "0 0 28 28") throw new Error(`Icon ${name} is not on the 28 grid.`);
  if (!/\bwidth="28"/.test(open[1]) || !/\bheight="28"/.test(open[1])) throw new Error(`Icon ${name} is not size 28.`);
  if (!/\bstroke-width="1.6"/.test(open[1])) throw new Error(`Icon ${name} stroke is not 1.6.`);
  const body = svg.slice(open.index + open[0].length).replace(/<\/svg>\s*$/i, "").trim();
  if (!body) throw new Error(`Icon ${name} has no drawing.`);
  return { id, viewBox: viewBox[1], body };
}

function renderModule(icons, generateIcon) {
  const parsed = icons.map((icon) => parseIcon(icon.name, icon.svg)).sort((a, b) => a.id.localeCompare(b.id));
  const ids = parsed.map((icon) => icon.id);
  if (new Set(ids).size !== ids.length) throw new Error("Docs icons contain a duplicate id.");
  if (parsed.length !== CATEGORY_ICON_COUNT) {
    throw new Error(`Expected ${CATEGORY_ICON_COUNT} docs icons, found ${parsed.length}.`);
  }
  if (!ids.includes("package") || !ids.includes("whatsapp") || !ids.includes("tag")) {
    throw new Error("Docs icon pack is missing package, whatsapp, or tag.");
  }
  const generate = parseIcon(generateIcon.name, generateIcon.svg);
  if (generate.id !== GENERATE_DESCRIPTION_ICON) {
    throw new Error(`Expected ${GENERATE_DESCRIPTION_ICON}, found ${generate.id}.`);
  }
  const lines = [
    "/** GENERATED — do not edit or commit. Copied from xdogtrekking/docs icons @ " +
      DOCS_ICONS_COMMIT +
      " and " +
      GENERATE_DESCRIPTION_ICON +
      " @ " +
      DOCS_AI_ICONS_COMMIT +
      ". */",
    "export const CATEGORY_ICON_IDS = [",
    ...ids.map((id) => `  ${JSON.stringify(id)},`),
    "] as const;",
    "",
    "export type CategoryIconId = (typeof CATEGORY_ICON_IDS)[number];",
    "",
    "export const categoryIconGlyphs: Record<CategoryIconId | " +
      JSON.stringify(GENERATE_DESCRIPTION_ICON) +
      ", { viewBox: string; body: string }> = {",
  ];
  for (const icon of parsed) {
    lines.push(`  ${JSON.stringify(icon.id)}: { viewBox: ${JSON.stringify(icon.viewBox)}, body: ${JSON.stringify(icon.body)} },`);
  }
  lines.push(
    `  ${JSON.stringify(generate.id)}: { viewBox: ${JSON.stringify(generate.viewBox)}, body: ${JSON.stringify(generate.body)} },`,
  );
  lines.push("};", "");
  return lines.join("\n");
}

function categoryIconsOnly(icons) {
  return icons.filter((icon) => !icon.name.startsWith("ai-"));
}

async function readGenerateIconFromDir(dir) {
  const file = path.join(dir, `${GENERATE_DESCRIPTION_ICON}.svg`);
  if (!(await exists(file))) return null;
  return { name: `${GENERATE_DESCRIPTION_ICON}.svg`, svg: await readFile(file, "utf8") };
}

async function fetchGenerateIcon(token) {
  const candidates = [process.env.DOCS_ICONS_DIR, process.env.DOCS_REPO_PATH, path.join(root, "..", "docs"), "/agent/repos/docs"].filter(
    Boolean,
  );
  for (const candidate of candidates) {
    const nested = path.join(candidate, DOCS_ICONS_PATH);
    const dir = (await exists(nested)) ? nested : candidate;
    const local = await readGenerateIconFromDir(dir);
    if (local) return { icon: local, source: "local docs icons directory" };
  }
  if (!token) return null;
  const fileUrl = `https://api.github.com/repos/${DOCS_REPO}/contents/${DOCS_ICONS_PATH}/${GENERATE_DESCRIPTION_ICON}.svg?ref=${DOCS_AI_ICONS_COMMIT}`;
  const response = await fetch(fileUrl, { headers: githubHeaders(token, "application/vnd.github.raw") });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub Contents API ${response.status} for ${GENERATE_DESCRIPTION_ICON}.svg: ${body.slice(0, 200)}`);
  }
  const svg = Buffer.from(await response.arrayBuffer()).toString("utf8");
  return { icon: { name: `${GENERATE_DESCRIPTION_ICON}.svg`, svg }, source: `GitHub API ${DOCS_REPO}@${DOCS_AI_ICONS_COMMIT}` };
}

async function main() {
  const token = process.env.DOCS_READ_TOKEN;
  let icons = null;
  let source = null;
  if (token) {
    icons = await fetchViaGitHubApi(token);
    source = `GitHub API ${DOCS_REPO}@${DOCS_ICONS_COMMIT}`;
  } else {
    icons = await fetchFromLocalDocsClone();
    if (icons) source = "local docs icons directory";
  }
  if (!icons) {
    console.error(
      [
        "Failed to fetch docs icons.",
        `Pin: ${DOCS_ICONS_COMMIT}`,
        "Set DOCS_READ_TOKEN (Contents: Read on xdogtrekking/docs), or provide a local icons directory.",
      ].join("\n"),
    );
    process.exit(1);
  }
  const generate = await fetchGenerateIcon(token);
  if (!generate) {
    console.error(
      [
        `Failed to fetch docs icon ${GENERATE_DESCRIPTION_ICON}.svg.`,
        `Pin: ${DOCS_AI_ICONS_COMMIT}`,
        "Set DOCS_READ_TOKEN, or place that SVG in the local icons directory.",
      ].join("\n"),
    );
    process.exit(1);
  }
  const moduleText = renderModule(categoryIconsOnly(icons), generate.icon);
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, moduleText, "utf8");
  console.log(`Wrote ${LOCAL_CATEGORY_ICONS} from ${source} (${CATEGORY_ICON_COUNT} icons) and ${generate.source}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
