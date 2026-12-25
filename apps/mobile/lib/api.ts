import { createApiClient } from "@docbook/api-client";
import { authClient } from "./auth-client";
import { API_BASE_URL } from "./config";

/**
 * Plan H3: on a weak signal a request can hang for minutes. Give up after a
 * while so screens fall back to their saved copy and actions to the queue.
 * Uploads (FormData) get longer.
 */
const timedFetch: typeof fetch = (input, init = {}) => {
  const ms = typeof FormData !== "undefined" && init.body instanceof FormData ? 120_000 : 25_000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const outer = init.signal;
  if (outer) {
    if (outer.aborted) ctrl.abort();
    else outer.addEventListener("abort", () => ctrl.abort(), { once: true });
  }
  return fetch(input, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
};

export const api = createApiClient({
  baseUrl: API_BASE_URL,
  fetch: timedFetch,
  // Signed-out visitors (and the web preview, which has no cookie store) send none.
  getCookie: async () => {
    try {
      return typeof authClient.getCookie === "function" ? await authClient.getCookie() : "";
    } catch {
      return "";
    }
  },
});
