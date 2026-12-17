#!/usr/bin/env node
/**
 * Build-time fetch of docs design/common.css into a local bundler path.
 * Do not commit the generated file — it is not a second source of truth.
 * Browser must never load this from the private docs repo at runtime.
 */
import { mkdir, writeFile, access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DOCS_COMMIT,
  DOCS_COMMON_CSS_PATH,
  DOCS_REPO,
  LOCAL_COMMON_CSS,
} from "./docs-design-pin.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, LOCAL_COMMON_CSS);

async function exists(filePath) {
  try {
    await access(filePath, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

async function fetchViaGitHubApi(token) {
  const url = `https://api.github.com/repos/${DOCS_REPO}/contents/${DOCS_COMMON_CSS_PATH}?ref=${DOCS_COMMIT}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.raw",
      "User-Agent": "xdogtrekking-admin-build",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `GitHub Contents API ${response.status} for ${DOCS_COMMON_CSS_PATH}@${DOCS_COMMIT}: ${body.slice(0, 200)}`,
    );
  }
  return response.text();
}

async function fetchFromLocalDocsClone() {
  const { execFileSync } = await import("node:child_process");
  const candidates = [
    process.env.DOCS_REPO_PATH,
    path.join(root, "..", "docs"),
    "/agent/repos/docs",
  ].filter(Boolean);

  for (const docsRoot of candidates) {
    if (!(await exists(docsRoot))) continue;

    // Local dev applies the docs working tree so an uncommitted palette
    // reaches the app. CI (DOCS_READ_TOKEN) still fetches the pinned commit.
    const filePath = path.join(docsRoot, DOCS_COMMON_CSS_PATH);
    if (await exists(filePath)) {
      const working = await readFile(filePath, "utf8");
      if (working.includes(":root")) return working;
    }

    try {
      const blob = execFileSync(
        "git",
        ["-C", docsRoot, "show", `${DOCS_COMMIT}:${DOCS_COMMON_CSS_PATH}`],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      );
      if (blob && blob.includes(":root")) return blob;
    } catch {
      // Not a git repo, or pin not fetched.
    }
  }
  return null;
}

async function main() {
  await mkdir(path.dirname(outFile), { recursive: true });

  const token = process.env.DOCS_READ_TOKEN;
  let css = null;
  let source = null;

  if (token) {
    css = await fetchViaGitHubApi(token);
    source = `GitHub API ${DOCS_REPO}@${DOCS_COMMIT}`;
  } else {
    css = await fetchFromLocalDocsClone();
    if (css) {
      source = css.includes("--color-brand-primary")
        ? `local docs working tree (pin ${DOCS_COMMIT} may lag)`
        : `local docs clone @${DOCS_COMMIT}`;
    }
  }

  if (!css) {
    console.error(
      [
        "Failed to fetch docs design/common.css.",
        `Pin: ${DOCS_COMMIT}`,
        "Set DOCS_READ_TOKEN (Contents: Read on xdogtrekking/docs), or provide a local docs clone with that commit.",
        "See docs design/README.md — build-time fetch only; do not load from the browser.",
      ].join("\n"),
    );
    process.exit(1);
  }

  if (!css.includes(":root") || !css.includes("--color-accent")) {
    console.error("Fetched common.css looks invalid (missing :root / --color-accent).");
    process.exit(1);
  }

  const banner = `/* GENERATED — do not edit or commit. Fetched from ${DOCS_REPO} ${DOCS_COMMON_CSS_PATH} @ ${DOCS_COMMIT} (${source}). */\n`;
  await writeFile(outFile, banner + css, "utf8");
  console.log(`Wrote ${LOCAL_COMMON_CSS} from ${source}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
