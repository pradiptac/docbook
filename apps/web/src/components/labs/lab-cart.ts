"use client";

import { useSyncExternalStore } from "react";

/** One lab per order: the cart remembers that lab and the chosen test ids. */
export type LabCart = { labSlug: string; labName: string; ids: string[] };

const KEY = "docbook.labCart";
const EMPTY: LabCart = { labSlug: "", labName: "", ids: [] };
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: LabCart } = { raw: null, value: EMPTY };

function read(): LabCart {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY);
  if (raw === cached.raw) return cached.value;
  let value = EMPTY;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<LabCart>) : null;
    if (v && typeof v.labSlug === "string" && Array.isArray(v.ids)) {
      value = { labSlug: v.labSlug, labName: String(v.labName ?? ""), ids: v.ids.filter((x): x is string => typeof x === "string").slice(0, 30) };
    }
  } catch {
    value = EMPTY;
  }
  cached = { raw, value };
  return value;
}

function write(next: LabCart) {
  if (next.ids.length === 0) window.localStorage.removeItem(KEY);
  else window.localStorage.setItem(KEY, JSON.stringify(next));
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLabCart(): LabCart {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const labCart = {
  add(lab: { slug: string; name: string }, id: string) {
    const cur = read();
    const base = cur.labSlug === lab.slug ? cur : { labSlug: lab.slug, labName: lab.name, ids: [] };
    if (base.ids.includes(id)) return;
    write({ ...base, ids: [...base.ids, id].slice(0, 30) });
  },
  remove(id: string) {
    const cur = read();
    write({ ...cur, ids: cur.ids.filter((x) => x !== id) });
  },
  replace(next: LabCart) {
    write(next);
  },
  clear() {
    write(EMPTY);
  },
};
