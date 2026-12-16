#!/usr/bin/env node
/**
 * Credential-free structural validation for firebase/ as code.
 * Does not contact project xdogtrekking-799a1 or run a deploy.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const errors = [];

function read(rel) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    errors.push(`missing file: ${rel}`);
    return null;
  }
  return readFileSync(path, "utf8");
}

function parseJson(rel) {
  const raw = read(rel);
  if (raw == null) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    errors.push(`${rel}: invalid JSON (${e.message})`);
    return null;
  }
}

const rc = parseJson(".firebaserc");
if (rc && rc.projects?.default !== "xdogtrekking-799a1") {
  errors.push('.firebaserc: projects.default must be "xdogtrekking-799a1"');
}

const cfg = parseJson("firebase.json");
if (cfg) {
  if (cfg.firestore?.rules !== "firestore.rules") {
    errors.push('firebase.json: firestore.rules path must be "firestore.rules"');
  }
  if (cfg.firestore?.indexes !== "firestore.indexes.json") {
    errors.push(
      'firebase.json: firestore.indexes path must be "firestore.indexes.json"',
    );
  }
  if (cfg.storage?.rules !== "storage.rules") {
    errors.push('firebase.json: storage.rules path must be "storage.rules"');
  }
}

const indexes = parseJson("firestore.indexes.json");
if (indexes) {
  if (!Array.isArray(indexes.indexes)) {
    errors.push("firestore.indexes.json: indexes must be an array");
  }
  if (!Array.isArray(indexes.fieldOverrides)) {
    errors.push("firestore.indexes.json: fieldOverrides must be an array");
  }
}

const firestoreRules = read("firestore.rules");
if (firestoreRules) {
  if (!firestoreRules.includes("match /customers/{uid}")) {
    errors.push("firestore.rules: missing match /customers/{uid}");
  }
  if (!firestoreRules.includes("allow update, delete: if false")) {
    errors.push("firestore.rules: update/delete must be denied");
  }
  if (!firestoreRules.includes("match /{document=**}")) {
    errors.push("firestore.rules: missing deny-all catch-all");
  }
  // Admin claim must stay commented / not enabled as a live allow.
  const liveAdminAllow =
    /^\s*allow\s+(read|write|create|update|delete)[^;]*token\.admin\s*==\s*true/m;
  if (liveAdminAllow.test(firestoreRules)) {
    errors.push(
      "firestore.rules: live admin custom-claim allow detected; keep as commented placeholder only",
    );
  }
}

const storageRules = read("storage.rules");
if (storageRules) {
  if (!storageRules.includes("customers/{uid}/id-document/")) {
    errors.push("storage.rules: missing customers/{uid}/id-document/ path");
  }
  if (!storageRules.includes("5 * 1024 * 1024")) {
    errors.push("storage.rules: missing 5 MB size limit");
  }
  if (!storageRules.includes("application/pdf")) {
    errors.push("storage.rules: missing application/pdf content-type allow");
  }
  if (!storageRules.includes("match /{allPaths=**}")) {
    errors.push("storage.rules: missing deny-all catch-all");
  }
  const liveAdminAllow =
    /^\s*allow\s+(read|write)[^;]*token\.admin\s*==\s*true/m;
  if (liveAdminAllow.test(storageRules)) {
    errors.push(
      "storage.rules: live admin custom-claim allow detected; keep as commented placeholder only",
    );
  }
}

if (errors.length) {
  console.error("firebase validate failed:");
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log("firebase validate ok (credential-free; no deploy)");
