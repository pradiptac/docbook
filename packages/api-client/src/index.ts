import type { HealthStatus } from "@docbook/shared-types";

export type ApiClientOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
};

export function createApiClient(options: ApiClientOptions) {
  const fetchImpl = options.fetch ?? fetch;
  const baseUrl = options.baseUrl.replace(/\/$/, "");

  return {
    async getHealth(deep = false): Promise<HealthStatus> {
      const url = new URL(`${baseUrl}/api/v1/health`);
      if (deep) url.searchParams.set("deep", "1");
      const res = await fetchImpl(url);
      if (!res.ok) {
        throw new Error(`health check failed: ${res.status}`);
      }
      return (await res.json()) as HealthStatus;
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
