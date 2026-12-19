/**
 * In-memory stand-in for the Prisma calls the offers flows make (tests only).
 * Tables appear on first use. Advisory locks are real async locks held until
 * the surrounding $transaction ends, so concurrency tests exercise them.
 */
import type { PrismaClient } from "@docbook/database";

export type Row = Record<string, unknown>;

const OPS = new Set(["in", "notIn", "not", "gt", "gte", "lt", "lte", "some", "equals"]);

function cmp(a: unknown, b: unknown): number {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

export function matches(row: Row | null | undefined, where: Row | undefined): boolean {
  if (!where) return true;
  if (!row) return false;
  for (const [k, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (k === "OR") {
      if (!(cond as Row[]).some((c) => matches(row, c))) return false;
      continue;
    }
    if (k === "AND") {
      if (!(cond as Row[]).every((c) => matches(row, c))) return false;
      continue;
    }
    if (k === "NOT") {
      if (matches(row, cond as Row)) return false;
      continue;
    }
    const v = row[k];
    if (cond && typeof cond === "object" && !(cond instanceof Date) && !Array.isArray(cond)) {
      const c = cond as Row;
      const keys = Object.keys(c);
      if (keys.length && keys.every((x) => OPS.has(x))) {
        if ("equals" in c && v !== c.equals) return false;
        if ("in" in c && !(c.in as unknown[]).includes(v)) return false;
        if ("notIn" in c && (c.notIn as unknown[]).includes(v)) return false;
        if ("not" in c) {
          if (c.not === null ? v == null : v === c.not) return false;
        }
        if ("gt" in c && (v == null || cmp(v, c.gt) <= 0)) return false;
        if ("gte" in c && (v == null || cmp(v, c.gte) < 0)) return false;
        if ("lt" in c && (v == null || cmp(v, c.lt) >= 0)) return false;
        if ("lte" in c && (v == null || cmp(v, c.lte) > 0)) return false;
        if ("some" in c && !(Array.isArray(v) && v.some((x) => matches(x as Row, c.some as Row)))) return false;
        continue;
      }
      // Relation filter: compare against the related row.
      if (!matches(v as Row, c)) return false;
      continue;
    }
    if (cond === null ? v != null : v !== cond) return false;
  }
  return true;
}

function applyData(row: Row, data: Row) {
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && !(v instanceof Date) && !Array.isArray(v)) {
      const op = v as Row;
      if ("increment" in op) {
        row[k] = (row[k] as number) + (op.increment as number);
        continue;
      }
      if ("decrement" in op) {
        row[k] = (row[k] as number) - (op.decrement as number);
        continue;
      }
      if ("create" in op || "connect" in op) continue;
    }
    row[k] = v;
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0));

export type Table = ReturnType<typeof makeTable>;

function makeTable(name: string, rows: Row[], ctx: { unique: Record<string, string[]>; hydrate: (name: string, row: Row) => Row; seq: { n: number } }) {
  const hyd = (r: Row | undefined | null) => (r ? { ...ctx.hydrate(name, r) } : null);
  const sorted = (list: Row[], orderBy: unknown) => {
    const specs = (Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []) as Record<string, "asc" | "desc">[];
    if (!specs.length) return list;
    return [...list].sort((a, b) => {
      for (const s of specs) {
        const [k, dir] = Object.entries(s)[0]!;
        const av = a[k];
        const bv = b[k];
        if (av == null && bv == null) continue;
        if (av == null) return 1;
        if (bv == null) return -1;
        const c = cmp(av, bv);
        if (c) return dir === "desc" ? -c : c;
      }
      return 0;
    });
  };
  return {
    rows,
    async findUnique({ where }: { where: Row }) {
      await tick();
      return hyd(rows.find((r) => matches(ctx.hydrate(name, r), where)));
    },
    async findUniqueOrThrow({ where }: { where: Row }) {
      const r = rows.find((x) => matches(ctx.hydrate(name, x), where));
      if (!r) throw new Error(`${name} not found`);
      return hyd(r);
    },
    async findFirst({ where, orderBy }: { where?: Row; orderBy?: unknown } = {}) {
      await tick();
      return hyd(sorted(rows.filter((r) => matches(ctx.hydrate(name, r), where)), orderBy)[0]);
    },
    async findMany({ where, orderBy, take }: { where?: Row; orderBy?: unknown; take?: number } = {}) {
      await tick();
      const list = sorted(rows.filter((r) => matches(ctx.hydrate(name, r), where)), orderBy).map((r) => hyd(r)!);
      return take ? list.slice(0, take) : list;
    },
    async count({ where }: { where?: Row } = {}) {
      await tick();
      return rows.filter((r) => matches(ctx.hydrate(name, r), where)).length;
    },
    async create({ data }: { data: Row }) {
      await tick();
      for (const key of ctx.unique[name] ?? []) {
        if (data[key] != null && rows.some((r) => r[key] === data[key])) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002", meta: { target: [key] } });
        }
      }
      const row: Row = { id: `${name}_${++ctx.seq.n}`, createdAt: new Date(), ...data };
      for (const [k, v] of Object.entries(row)) if (v && typeof v === "object" && !(v instanceof Date) && !Array.isArray(v) && ("create" in (v as Row) || "connect" in (v as Row))) delete row[k];
      rows.push(row);
      return hyd(row);
    },
    async update({ where, data }: { where: Row; data: Row }) {
      await tick();
      const row = rows.find((r) => matches(r, where));
      if (!row) throw Object.assign(new Error(`${name} not found`), { code: "P2025" });
      applyData(row, data);
      return hyd(row);
    },
    async updateMany({ where, data }: { where?: Row; data: Row }) {
      await tick();
      const hit = rows.filter((r) => matches(ctx.hydrate(name, r), where));
      for (const key of ctx.unique[name] ?? []) {
        if (data[key] != null && rows.some((r) => !hit.includes(r) && r[key] === data[key])) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002", meta: { target: [key] } });
        }
      }
      for (const r of hit) applyData(r, data);
      return { count: hit.length };
    },
    async upsert({ where, create, update }: { where: Row; create: Row; update: Row }) {
      const row = rows.find((r) => matches(r, where));
      if (row) {
        applyData(row, update);
        return row;
      }
      const created: Row = { id: `${name}_${++ctx.seq.n}`, createdAt: new Date(), ...create };
      rows.push(created);
      return created;
    },
    async deleteMany({ where }: { where?: Row } = {}) {
      const keep = rows.filter((r) => !matches(r, where));
      const n = rows.length - keep.length;
      rows.splice(0, rows.length, ...keep);
      return { count: n };
    },
    async aggregate() {
      return { _sum: {}, _count: { _all: 0 } };
    },
    async groupBy() {
      return [];
    },
  };
}

export function makeTestDb(
  seed: Record<string, Row[]> = {},
  opts: { unique?: Record<string, string[]>; hydrate?: (name: string, row: Row, tables: Record<string, Table>) => Row } = {},
) {
  const tables: Record<string, Table> = {};
  const locks = new Map<string, Promise<void>>();
  const ctx = {
    unique: {
      instantConsult: ["activeKey", "idempotencyKey"],
      carePlanSubscription: ["activeKey"],
      couponRedemption: ["paymentId"],
      referral: ["inviteeUserId"],
      referralCode: ["userId", "code"],
      carePlanPayout: ["instantConsultId"],
      carePlanUsage: ["instantConsultId"],
      payment: ["idempotencyKey"],
      ...opts.unique,
    },
    hydrate: (name: string, row: Row) => (opts.hydrate ? opts.hydrate(name, row, tables) : row),
    seq: { n: 0 },
  };
  const get = (name: string) => (tables[name] ??= makeTable(name, seed[name] ?? [], ctx));
  for (const name of Object.keys(seed)) get(name);

  function client(held: string[] | null): unknown {
    return new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === "$transaction") {
            return async (fn: (tx: unknown) => Promise<unknown>) => {
              const mine: string[] = [];
              try {
                return await fn(client(mine));
              } finally {
                for (const k of mine) {
                  const release = (locks.get(k) as unknown as { release?: () => void })?.release;
                  locks.delete(k);
                  release?.();
                }
              }
            };
          }
          if (prop === "$executeRaw") {
            return async (strings: TemplateStringsArray, ...values: unknown[]) => {
              if (!strings.join("?").includes("pg_advisory_xact_lock") || !held) return 1;
              const key = String(values[0]);
              if (held.includes(key)) return 1;
              while (locks.has(key)) await locks.get(key);
              let release!: () => void;
              const p = new Promise<void>((r) => (release = r)) as Promise<void> & { release?: () => void };
              p.release = release;
              locks.set(key, p);
              held.push(key);
              return 1;
            };
          }
          if (prop === "then") return undefined;
          return get(prop);
        },
      },
    );
  }
  return { db: client(null) as PrismaClient, t: new Proxy({}, { get: (_t, p: string) => get(p) }) as Record<string, Table> };
}
