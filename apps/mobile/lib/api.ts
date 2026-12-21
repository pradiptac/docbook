import { createApiClient } from "@docbook/api-client";
import { authClient } from "./auth-client";
import { API_BASE_URL } from "./config";

export const api = createApiClient({
  baseUrl: API_BASE_URL,
  // Signed-out visitors (and the web preview, which has no cookie store) send none.
  getCookie: async () => {
    try {
      return typeof authClient.getCookie === "function" ? await authClient.getCookie() : "";
    } catch {
      return "";
    }
  },
});
