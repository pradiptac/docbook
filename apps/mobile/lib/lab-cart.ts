import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

/** One lab per order: the cart holds that lab and the chosen test ids. */
export type LabCartState = { labSlug: string; labName: string; ids: string[] };

const STORE_KEY = "docbook.labCart";
const EMPTY: LabCartState = { labSlug: "", labName: "", ids: [] };
let state: LabCartState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function emit(next: LabCartState) {
  state = next;
  for (const l of listeners) l();
  void SecureStore.setItemAsync(STORE_KEY, JSON.stringify(next)).catch(() => null);
}

function load() {
  if (loaded) return;
  loaded = true;
  void SecureStore.getItemAsync(STORE_KEY)
    .then((raw) => {
      if (!raw) return;
      const v = JSON.parse(raw) as Partial<LabCartState>;
      if (typeof v.labSlug === "string" && Array.isArray(v.ids) && state.ids.length === 0) {
        state = { labSlug: v.labSlug, labName: String(v.labName ?? ""), ids: v.ids.filter((x): x is string => typeof x === "string").slice(0, 20) };
        for (const l of listeners) l();
      }
    })
    .catch(() => null);
}

export const labCart = {
  get: () => state,
  /** Adds a test; returns false when the cart holds another lab's tests. */
  add(test: { id: string; lab: { slug: string; name: string } }): boolean {
    if (state.ids.length && state.labSlug !== test.lab.slug) return false;
    if (state.ids.includes(test.id)) return true;
    emit({ labSlug: test.lab.slug, labName: test.lab.name, ids: [...state.ids, test.id] });
    return true;
  },
  remove(id: string) {
    const ids = state.ids.filter((x) => x !== id);
    emit(ids.length ? { ...state, ids } : EMPTY);
  },
  replace(next: LabCartState) {
    emit(next.ids.length ? next : EMPTY);
  },
  clear() {
    emit(EMPTY);
  },
};

export function useLabCart(): LabCartState {
  load();
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}
