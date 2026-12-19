"use client";

import { useSyncExternalStore } from "react";

function noopSubscribe() {
  return () => {};
}

/**
 * False during SSR and hydration, true afterwards — without a post-mount
 * setState. Use it to render clock/relative-time text only on the client.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
