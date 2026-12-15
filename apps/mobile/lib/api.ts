import { createApiClient } from "@docbook/api-client";
import { authClient } from "./auth-client";
import { API_BASE_URL } from "./config";

export const api = createApiClient({
  baseUrl: API_BASE_URL,
  getCookie: () => authClient.getCookie(),
});
