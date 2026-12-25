import { useEffect, useState } from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";
import { ApiClientError, type DiaryInput } from "@docbook/api-client";
import { api } from "./api";
import { readOffline, saveOffline } from "./offline-store";

/**
 * Plan H3: actions taken with no signal (ticking a dose, a diary entry, the
 * "how are you feeling" check-in) wait here and are sent, in order, once the
 * phone is back online.
 */
export type OutboxAction =
  | {
      kind: "dose";
      input: {
        reminderId: string;
        slot: string;
        status: "taken" | "skipped" | "undo";
      };
    }
  | { kind: "diary"; input: DiaryInput }
  | { kind: "feeling"; visitId: string; feeling: "better" | "same" | "worse" };

export type OutboxItem = OutboxAction & {
  id: string;
  at: string;
  label: string;
};

type State = {
  pending: OutboxItem[];
  failed: { label: string; reason: string }[];
};

const KEY = "outbox";
let state: State = { pending: [], failed: [] };
let loaded = false;
let flushing: Promise<void> | null = null;
const listeners = new Set<(s: State) => void>();

function emit() {
  for (const l of listeners) l(state);
}

async function load() {
  if (loaded) return;
  const saved = await readOffline<State>(KEY);
  state = saved?.data ?? { pending: [], failed: [] };
  loaded = true;
  emit();
}

async function persist() {
  await saveOffline(KEY, state);
  emit();
}

/** Forget what was loaded for the previous account (sign-out or a new sign-in). */
export function resetOutbox() {
  state = { pending: [], failed: [] };
  loaded = false;
  emit();
}

/** No answer at all, or a gateway that could not reach the server. */
export function isConnectionError(err: unknown) {
  if (err instanceof ApiClientError)
    return (
      err.status === 408 ||
      err.status === 502 ||
      err.status === 503 ||
      err.status === 504
    );
  return true;
}

async function deviceOffline() {
  try {
    const s = await Network.getNetworkStateAsync();
    return s.isConnected === false || s.isInternetReachable === false;
  } catch {
    return false;
  }
}

function send(item: OutboxItem) {
  switch (item.kind) {
    case "dose":
      return api.logDose({ ...item.input, at: item.at });
    case "diary":
      return api.saveDiary(item.input);
    case "feeling":
      return api.answerFeeling(item.visitId, item.feeling);
  }
}

/**
 * Sends now when there is signal; otherwise, or when the request cannot get
 * through, keeps the action to send later. Errors from the server itself
 * (such as a dose that no longer exists) are thrown as usual.
 */
export async function sendOrQueue(
  action: OutboxAction,
  label: string,
): Promise<"sent" | "queued"> {
  await load();
  const item = {
    ...action,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    label,
  } as OutboxItem;
  if (!(await deviceOffline())) {
    try {
      // Anything already waiting goes first, so the server sees actions in order.
      if (state.pending.length) await flushOutbox();
      if (!state.pending.length) {
        await send(item);
        return "sent";
      }
    } catch (err) {
      if (!isConnectionError(err)) throw err;
    }
  }
  state = { ...state, pending: [...state.pending, item] };
  await persist();
  return "queued";
}

/** Sends what is waiting, oldest first; stops at the first connection failure. */
export function flushOutbox(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    await load();
    while (state.pending.length) {
      const [next, ...rest] = state.pending;
      try {
        await send(next!);
        state = { ...state, pending: rest };
      } catch (err) {
        if (isConnectionError(err)) break;
        // The server said no (a dose that was removed, a diary day too old): drop it and say so.
        const reason =
          err instanceof ApiClientError ? err.message : "Could not be saved.";
        state = {
          pending: rest,
          failed: [...state.failed, { label: next!.label, reason }].slice(-5),
        };
      }
      await persist();
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

export async function dismissOutboxFailures() {
  await load();
  state = { ...state, failed: [] };
  await persist();
}

/** Live view of the queue for banners and screens. */
export function useOutbox(): State {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    void load().then(() => setS(state));
    return () => {
      listeners.delete(setS);
    };
  }, []);
  return s;
}

/** Mounted once while signed in: sends the queue on start, on reconnect and on return to the app. */
export function useOutboxSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const run = () => void flushOutbox().catch(() => null);
    run();
    const net = Network.addNetworkStateListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) run();
    });
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") run();
    });
    return () => {
      net.remove();
      app.remove();
    };
  }, [enabled]);
}
