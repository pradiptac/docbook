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

/**
 * Tokenize a TS source slice: strings (with escapes decoded), template
 * literals, identifiers and punctuation. Comments and whitespace are dropped,
 * so values wrapped onto the next line (or split with `+`) parse the same as
 * one-line values.
 */
function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
    } else if (src.startsWith("//", i)) {
      const nl = src.indexOf("\n", i);
      i = nl < 0 ? src.length : nl;
    } else if (src.startsWith("/*", i)) {
      const close = src.indexOf("*/", i + 2);
      i = close < 0 ? src.length : close + 2;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      let value = "";
      let j = i + 1;
      while (j < src.length && src[j] !== ch) {
        if (src[j] === "\\" && j + 1 < src.length) {
          value += src[j + 1] === "n" ? "\n" : src[j + 1];
          j += 2;
        } else {
          value += src[j];
          j++;
        }
      }
      tokens.push({ type: "string", value });
      i = j + 1;
    } else if (/[A-Za-z0-9_$]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_$.]/.test(src[j])) j++;
      tokens.push({ type: "ident", value: src.slice(i, j) });
      i = j;
    } else {
      tokens.push({ type: "punct", value: ch });
      i++;
    }
  }
  return tokens;
}

/** Extract leaf string keys from the exported catalog object literal. */
function flattenKeys(source) {
  const keys = new Map();
  // Prefer the runtime export (`export const xx`) over the MessageTree type.
  const exportIdx = source.search(/export const \w+/);
  const body = exportIdx >= 0 ? source.slice(exportIdx) : source;
  const eq = body.indexOf("=");
  const tokens = tokenize(body.slice(eq + 1));
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  /** Skip an unknown expression up to the next `,` or `}` at this depth. */
  function skipExpression() {
    let depth = 0;
    while (pos < tokens.length) {
      const t = peek();
      if (t.type === "punct") {
        if (depth === 0 && (t.value === "," || t.value === "}")) return;
        if ("{[(".includes(t.value)) depth++;
        if ("}])".includes(t.value)) depth--;
      }
      pos++;
    }
  }

  function parseObject(prefix) {
    next(); // {
    while (pos < tokens.length) {
      const t = next();
      if (!t) return;
      if (t.type === "punct" && t.value === "}") return;
      if (t.type === "punct" && t.value === ",") continue;
      if (t.type !== "ident" && t.type !== "string") {
        throw new Error(`Unexpected token "${t.value}" in ${prefix.join(".") || "root"}`);
      }
      const key = [...prefix, t.value];
      const colon = next();
      if (!colon || colon.value !== ":") {
        throw new Error(`Expected ":" after key ${key.join(".")}`);
      }
      const v = peek();
      if (v?.type === "punct" && v.value === "{") {
        parseObject(key);
      } else if (v?.type === "string") {
        let value = next().value;
        // Concatenated strings: "a" + "b"
        while (peek()?.value === "+" && tokens[pos + 1]?.type === "string") {
          pos++;
          value += next().value;
        }
        keys.set(key.join("."), value);
        skipExpression();
      } else {
        skipExpression();
      }
    }
  }

  if (peek()?.value === "{") parseObject([]);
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
