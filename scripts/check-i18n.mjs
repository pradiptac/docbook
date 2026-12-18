#!/usr/bin/env node
/**
 * Reports translation key coverage vs English and fails on empty values.
 * Partial catalogs are OK (runtime falls back to English).
 *
 * Usage: node scripts/check-i18n.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const messagesDir = path.join(__dirname, "../packages/i18n/src/messages");

/** Extract leaf string keys from the exported catalog object literal. */
function flattenKeys(source) {
  const keys = new Map();
  // Prefer the runtime export (`export const xx`) over the MessageTree type.
  const exportIdx = source.search(/export const \w+/);
  const body = exportIdx >= 0 ? source.slice(exportIdx) : source;
  const stack = [];
  for (const raw of body.split("\n")) {
    const line = raw.replace(/\r$/, "");
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      continue;
    }
    const open = trimmed.match(/^([A-Za-z0-9_]+):\s*\{$/);
    if (open) {
      stack.push(open[1]);
      continue;
    }
    const leaf = trimmed.match(/^([A-Za-z0-9_]+):\s*(["'`])([\s\S]*)$/);
    if (leaf) {
      const quote = leaf[2];
      let value = leaf[3];
      // Trim trailing comment / comma and closing quote.
      const end = value.indexOf(quote);
      value = end >= 0 ? value.slice(0, end) : value;
      keys.set([...stack, leaf[1]].join("."), value);
      continue;
    }
    if (trimmed === "}," || trimmed === "}") {
      if (stack.length) stack.pop();
    }
  }
  return keys;
}

const LOCALES = ["hi", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa"];
const en = flattenKeys(
  fs.readFileSync(path.join(messagesDir, "en.ts"), "utf8"),
);
const enKeys = [...en.keys()].sort();
let failed = false;

console.log(`en: ${enKeys.length} keys`);

for (const locale of LOCALES) {
  const catalog = flattenKeys(
    fs.readFileSync(path.join(messagesDir, `${locale}.ts`), "utf8"),
  );
  const missing = enKeys.filter((k) => !catalog.has(k));
  const empty = [...catalog.entries()]
    .filter(([, v]) => v.trim() === "")
    .map(([k]) => k);
  const coverage = (
    ((enKeys.length - missing.length) / Math.max(enKeys.length, 1)) *
    100
  ).toFixed(1);
  console.log(
    `${locale}: ${enKeys.length - missing.length}/${enKeys.length} (${coverage}%)`,
  );
  if (empty.length) {
    failed = true;
    console.error(`  empty: ${empty.slice(0, 15).join(", ")}`);
  }
  if (missing.length && locale === "hi") {
    console.log(`  hi missing sample: ${missing.slice(0, 8).join(", ")}`);
  }
}

if (failed) process.exit(1);
console.log("i18n check ok");
