#!/usr/bin/env node
/**
 * Builds the complete API catalogue from the Next.js route files.
 *
 *   node scripts/api-catalog.mjs          # write docs + generated catalogue
 *   node scripts/api-catalog.mjs --check  # exit 1 if they are out of date
 *
 * Outputs:
 *   docs/API_REFERENCE.md                          every endpoint, grouped by area
 *   API.md (only the block between the api:index markers)  compact index
 *   packages/validation/src/api-catalog.generated.ts  data merged into OpenAPI
 *
 * For each route it records the methods, who may call it (public, signed-in
 * session, session or API key/OAuth, roles, webhook signature) and the doc
 * comment written above the handler. Add a `/** … *\/` comment above a handler
 * to give it a better description; regenerate after adding routes.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const API_DIR = join(ROOT, "apps/web/src/app/api");
const DOC_OUT = join(ROOT, "docs/API_REFERENCE.md");
const TS_OUT = join(ROOT, "packages/validation/src/api-catalog.generated.ts");
const GUIDE_OUT = join(ROOT, "API.md");
const INDEX_START = "<!-- api:index:start -->";
const INDEX_END = "<!-- api:index:end -->";
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name === "route.ts") out.push(p);
  }
  return out;
}

function apiPath(file) {
  const rel = relative(join(ROOT, "apps/web/src/app"), file).split(sep).slice(0, -1);
  return (
    "/" +
    rel
      .filter((s) => !(s.startsWith("(") && s.endsWith(")")))
      .map((s) => s.replace(/^\[\[?\.\.\.(.+?)\]?\]$/, "{$1*}").replace(/^\[(.+)\]$/, "{$1}"))
      .join("/")
  );
}

function rolesIn(text) {
  const m =
    text.match(/require(?:Authed|Session)User\(\s*\[([^\]]*)\]/) ||
    text.match(/roles:\s*\[([^\]]*)\]/) ||
    text.match(/requireRoles\([^,]+,\s*\[([^\]]*)\]/);
  if (!m) return [];
  return [...m[1].matchAll(/"([A-Z_]+)"/g)].map((x) => x[1]);
}

/** Handler text plus the local functions (and sibling handlers) it calls, followed transitively. */
function withHelpers(body, src) {
  const defs = new Map();
  for (const m of src.matchAll(/(?:^|\n)(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(/g)) {
    const start = m.index;
    const next = src.slice(start + 1).search(/\n(?:export\s+)?(?:async\s+)?function\s+\w+\s*\(/);
    defs.set(m[1], src.slice(start, next < 0 ? src.length : start + 1 + next));
  }
  let text = body;
  const seen = new Set();
  for (let grew = true; grew; ) {
    grew = false;
    for (const [name, def] of defs) {
      if (!seen.has(name) && new RegExp(`\\b${name}\\(`).test(text)) {
        seen.add(name);
        text += "\n" + def;
        grew = true;
      }
    }
  }
  return text;
}

function accessOf(text, path) {
  if (/adminCatalog\w+\(/.test(text)) return { kind: "bearer", label: "Session or API key/OAuth (SUPER_ADMIN)", roles: ["SUPER_ADMIN"] };
  if (/verify\w*Signature|webhook[_-]?signature|x-razorpay-signature|x-hub-signature|ABDM_CALLBACK_SECRET/i.test(text) && !/require(Authed|Session)User/.test(text)) {
    return { kind: "signature", label: "Provider signature" };
  }
  if (path.startsWith("/api/auth/")) return { kind: "auth", label: "Better Auth" };
  const roles = rolesIn(text);
  const roleText = roles.length ? ` (${roles.join(", ")})` : "";
  if (/requireAuthedUser\(|requirePrincipalScope\(/.test(text)) return { kind: "bearer", label: `Session or API key/OAuth${roleText}`, roles };
  if (/requireSessionUser\(|meRoute\(|tourismRoute\(|getCurrentUserContext\(|requireOwnedClinic\(/.test(text)) {
    return { kind: "session", label: `Signed-in session${roleText}`, roles };
  }
  if (/auth\.api\.getSession\(/.test(text)) {
    return /session\?\.user/.test(text) && !/UNAUTHORIZED/.test(text)
      ? { kind: "public", label: "Public (signed-in session optional)" }
      : { kind: "session", label: "Signed-in session", roles: [] };
  }
  if (/CRON_SECRET|x-cron|INTERNAL_|SANDBOX_CATCHER_SECRET/.test(text)) return { kind: "internal", label: "Shared secret" };
  return { kind: "public", label: "Public" };
}

/** Text of each exported handler plus the comment just above it. */
function handlers(src) {
  const out = [];
  const re = /export\s+(?:async\s+)?(?:function\s+|const\s+)(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
  const hits = [...src.matchAll(re)];
  hits.forEach((m, i) => {
    const start = m.index;
    const nextExport = i + 1 < hits.length ? hits[i + 1].index : src.length;
    const close = src.indexOf("\n}", start);
    const end = close >= 0 && close < nextExport ? close + 2 : nextExport;
    const before = src.slice(0, start).trimEnd();
    let comment = "";
    if (before.endsWith("*/") && before.lastIndexOf("/**") >= 0) {
      comment = before.slice(before.lastIndexOf("/**") + 3, -2);
    }
    else {
      const lines = before.split("\n");
      const acc = [];
      for (let k = lines.length - 1; k >= 0 && /^\s*\/\//.test(lines[k]); k--) acc.unshift(lines[k]);
      comment = acc.join("\n");
    }
    comment = comment
      .split("\n")
      .map((l) => l.replace(/^\s*(\*|\/\/)\s?/, "").trim())
      .filter(Boolean)
      .join(" ");
    out.push({ method: m[1], body: src.slice(start, end), comment });
  });
  // `export { GET, POST } from "…"` or `export const { GET, POST } = handler`
  for (const m of src.matchAll(/export\s*(?:const\s*)?\{([^}]*)\}/g)) {
    for (const name of m[1].split(",").map((s) => s.trim().split(/\s+as\s+/).pop())) {
      if (METHODS.includes(name) && !out.some((h) => h.method === name)) out.push({ method: name, body: src, comment: "" });
    }
  }
  return out;
}

const ACTIONS = new Set(["cancel","move","confirm","reschedule","login","logout","register","verify","verify-otp","request","approve","reject","accept","decline","retry","refund","complete","start","end","join","resend","publish","unpublish","archive","restore","test","rotate","revoke","claim","release","check-in","checkin","no-show","call-next","pause","resume","send","sync","import","export","upload","duplicate","hold","pay","token","toggle","read","read-all","mark-read","suspend","reactivate","purge","seed","preview","link","unlink","subscribe","unsubscribe","track","search","validate"]);
const singular = (w) => w.replace(/ies$/, "y").replace(/(ss)es$/, "$1").replace(/([^s])s$/, "$1");
function fallbackSummary(method, path) {
  const segs = path.replace(/^\/api\/(v1\/)?/, "").split("/").filter(Boolean);
  const words = (w) => w.replace(/-/g, " ");
  const last = segs[segs.length - 1] ?? "";
  const isParam = (w) => w?.startsWith("{");
  const named = segs.filter((w) => !isParam(w));
  const owner = segs[0] === "me" || segs[1] === "me" ? "my " : "";
  const tail = named.filter((w) => w !== "me");
  const thing = words(tail[tail.length - 1] ?? "resource");
  const parent = tail.length > 1 ? words(singular(tail[tail.length - 2])) : "";
  if (!isParam(last) && ACTIONS.has(last) && method !== "GET") {
    const verb = words(last).replace(/^./, (c) => c.toUpperCase());
    return `${verb}${parent ? ` ${owner}${parent}` : ""}`;
  }
  if (isParam(last)) {
    const one = `${owner}${singular(thing)}`;
    return { GET: `Get one ${one}`, PUT: `Replace ${one}`, PATCH: `Update ${one}`, DELETE: `Delete ${one}`, POST: `Act on ${one}` }[method] ?? `${method} ${one}`;
  }
  const scope = parent && isParam(segs[segs.length - 2]) ? ` for ${/^[aeiou]/.test(parent) ? "an" : "a"} ${parent}` : "";
  const t = `${owner}${thing}${scope}`;
  return { GET: `List or read ${t}`, POST: `Create ${singular(t)}`, PUT: `Save ${t}`, PATCH: `Update ${t}`, DELETE: `Remove ${t}` }[method] ?? `${method} ${t}`;
}

function areaOf(path) {
  const p = path.replace(/^\/api\/(v1\/)?/, "").split("/");
  if (path.startsWith("/api/auth")) return "Authentication";
  const first = p[0];
  const map = {
    admin: "Admin",
    me: "Me (signed-in user)",
    doctors: "Doctors",
    clinics: "Clinics",
    appointments: "Appointments & visits",
    payments: "Payments",
    public: "Public",
    patients: "Patients",
    notifications: "Notifications",
    abdm: "ABDM / ABHA",
    cms: "CMS",
    oauth: "OAuth",
    sandbox: "Sandbox",
  };
  return map[first] ?? first.charAt(0).toUpperCase() + first.slice(1).replace(/-/g, " ");
}

const routes = [];
for (const file of walk(API_DIR).sort()) {
  const src = readFileSync(file, "utf8");
  const path = apiPath(file);
  for (const h of handlers(src)) {
    const access = accessOf(withHelpers(h.body, src), path);
    routes.push({
      method: h.method,
      path,
      area: areaOf(path),
      access: access.label,
      kind: access.kind,
      roles: access.roles ?? [],
      summary: (h.comment || fallbackSummary(h.method, path)).replace(/\|/g, "\\|").slice(0, 300),
      documented: Boolean(h.comment),
      file: relative(ROOT, file).split(sep).join("/"),
    });
  }
}
routes.sort((a, b) => a.area.localeCompare(b.area) || a.path.localeCompare(b.path) || METHODS.indexOf(a.method) - METHODS.indexOf(b.method));

/* ---------- Markdown ---------- */
const areas = [...new Set(routes.map((r) => r.area))];
const kindCount = routes.reduce((m, r) => ((m[r.kind] = (m[r.kind] ?? 0) + 1), m), {});
let md = `# API reference

Every HTTP endpoint the web app serves: **${routes.length} operations** on **${new Set(routes.map((r) => r.path)).size} paths**.

> Generated by \`node scripts/api-catalog.mjs\` from \`apps/web/src/app/api/**/route.ts\`. Do not edit by hand:
> add a \`/** … */\` comment above a route handler and regenerate. A test fails when this file is out of date.

- **Interactive docs:** \`/api-docs\` (Scalar), backed by \`GET /api/v1/openapi\`. Partner endpoints carry full request and response schemas there (see \`OPENAPI.md\`). Every other non-admin endpoint is listed too, with this summary and its access rule.
- **Behaviour and recipes:** \`API_CONTRACT.md\`, \`INTEGRATIONS.md\`, \`PAYMENTS.md\`, \`APPOINTMENT_ENGINE.md\`, \`TELEMEDICINE.md\`, \`ABDM.md\`.
- **Errors:** JSON \`{ "code": "…", "message": "…" }\` with a matching HTTP status (400 validation, 401 sign-in, 403 role, 404, 409 state/conflict, 410 expired, 429 rate limit, 503 provider down).

## Access

| Access | Meaning | Operations |
| --- | --- | --- |
| Public | No sign-in. Rate limited. | ${kindCount.public ?? 0} |
| Signed-in session | Browser/app session cookie (\`@docbook/api-client\` sends it). Roles in brackets. | ${kindCount.session ?? 0} |
| Session or API key/OAuth | Also accepts \`Authorization: Bearer dbk_live_…\` (API key) or an OAuth client-credentials token. | ${kindCount.bearer ?? 0} |
| Provider signature | Inbound webhooks (Razorpay, Twilio, ABDM) verified by signature. | ${kindCount.signature ?? 0} |
| Better Auth | Sign-in, sign-up, sessions, OTP (handled by Better Auth). | ${kindCount.auth ?? 0} |
| Shared secret | Sandbox or worker endpoints that need a shared secret header. | ${kindCount.internal ?? 0} |

## Contents

${areas.map((a) => `- [${a}](#${a.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-")}) (${routes.filter((r) => r.area === a).length})`).join("\n")}
`;
for (const a of areas) {
  md += `\n## ${a}\n\n| Method | Path | Access | What it does |\n| --- | --- | --- | --- |\n`;
  for (const r of routes.filter((x) => x.area === a)) {
    md += `| \`${r.method}\` | \`${r.path}\` | ${r.access} | ${r.summary} |\n`;
  }
}

/* ---------- Compact index inside API.md ---------- */
/** First sentence of a summary, kept short for one-line index entries. */
function shortSummary(summary) {
  const plain = summary.replace(/\\\|/g, "|").replace(/`/g, "");
  const first = plain.match(/^.*?(?<!\b(?:e\.g|i\.e|vs|etc))[.!?](?=\s|$)/)?.[0] ?? plain;
  return first.length > 140 ? `${first.slice(0, 137).trimEnd()}…` : first;
}
let index = `${INDEX_START}\n<!-- Generated by scripts/api-catalog.mjs. Do not edit inside these markers. -->\n\n`;
index += `${routes.length} operations on ${new Set(routes.map((r) => r.path)).size} paths. Full table with longer descriptions: [docs/API_REFERENCE.md](docs/API_REFERENCE.md).\n`;
for (const a of areas) {
  index += `\n### ${a}\n\n`;
  for (const r of routes.filter((x) => x.area === a)) {
    index += `- \`${r.method} ${r.path}\` · ${r.access} · ${shortSummary(r.summary)}\n`;
  }
}
index += `\n${INDEX_END}`;

/** API.md with only its generated block replaced; null if the markers are missing. */
function guideWithIndex() {
  if (!existsSync(GUIDE_OUT)) return null;
  const cur = readFileSync(GUIDE_OUT, "utf8");
  const a = cur.indexOf(INDEX_START);
  const b = cur.indexOf(INDEX_END);
  if (a < 0 || b < a) return null;
  return cur.slice(0, a) + index + cur.slice(b + INDEX_END.length);
}
const guide = guideWithIndex();
if (guide === null) {
  console.error(`API.md is missing or lacks the ${INDEX_START} … ${INDEX_END} markers.`);
  process.exit(1);
}

/* ---------- TS catalogue for OpenAPI ---------- */
const ts = `// Generated by scripts/api-catalog.mjs. Do not edit.
/* eslint-disable */

export type ApiCatalogEntry = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";
  path: string;
  area: string;
  access: string;
  kind: "public" | "session" | "bearer" | "signature" | "auth" | "internal";
  roles: string[];
  summary: string;
};

export const API_CATALOG: ApiCatalogEntry[] = ${JSON.stringify(
  routes.map(({ method, path, area, access, kind, roles, summary }) => ({ method, path, area, access, kind, roles, summary: summary.replace(/\\\|/g, "|") })),
  null,
  2,
)};
`;

if (process.argv.includes("--check")) {
  const stale = [
    [DOC_OUT, md],
    [TS_OUT, ts],
    [GUIDE_OUT, guide],
  ].filter(([p, c]) => !existsSync(p) || readFileSync(p, "utf8") !== c);
  if (stale.length) {
    console.error(`API catalogue is out of date: run node scripts/api-catalog.mjs\n  ${stale.map(([p]) => relative(ROOT, p)).join("\n  ")}`);
    process.exit(1);
  }
  console.log(`API catalogue up to date (${routes.length} operations).`);
} else {
  writeFileSync(DOC_OUT, md);
  writeFileSync(TS_OUT, ts);
  writeFileSync(GUIDE_OUT, guide);
  const undocumented = routes.filter((r) => !r.documented).length;
  console.log(`Wrote ${routes.length} operations (${undocumented} use a generated summary).`);
}
