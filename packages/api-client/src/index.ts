import type { ApiErrorBody, HealthStatus, MeResponse } from "@docbook/shared-types";

export type ApiClientOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
  /** Async cookie header for Expo SecureStore sessions. */
  getCookie?: () => Promise<string | null | undefined> | string | null | undefined;
};

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.message ?? `Request failed (${status})`);
    this.name = "ApiClientError";
    this.status = status;
    this.code = body?.code ?? "REQUEST_FAILED";
    this.details = body?.details;
  }
}

export type DoctorSearchResult = {
  id: string;
  slug: string;
  displayName: string | null;
  specialities: Array<{ id: string; name: string; slug: string }>;
  consultationFeePaise?: number | null;
  nextAvailableAt?: string | null;
  primaryLocation?: {
    id: string;
    name: string;
    city: string;
    state: string;
  } | null;
  bio?: string | null;
};

export type AppointmentDto = {
  id: string;
  status: string;
  paymentStatus?: string;
  startsAt: string;
  endsAt: string;
  expiresAt: string | null;
  feePaise: number | null;
  doctor?: {
    id: string;
    slug: string;
    displayName: string;
  } | null;
};

export type AvailabilityResponse = {
  timezone: string;
  durationMin: number;
  feePaise: number | null;
  practiceLocationId: string | null;
  associationId: string | null;
  clinicBranchId: string | null;
  slots: Array<{ startsAt: string; endsAt: string; feePaise: number | null }>;
};

export type BookingContexts = {
  locations: Array<{
    id: string;
    name: string;
    city: string;
    state: string;
    isPrimary: boolean;
    kind: "practice";
  }>;
  associations: Array<{
    id: string;
    kind: "clinic";
    clinicName: string;
    clinicSlug: string;
    branch: { id: string; name: string; city: string; state: string };
    hasSchedule: boolean;
  }>;
};

export type FamilyMemberDto = {
  id: string;
  fullName: string;
  relationship: string;
};

export type DoctorMeDto = {
  id: string;
  slug: string;
  displayName: string;
  verificationStatus: string;
};

async function parseError(res: Response): Promise<ApiErrorBody | null> {
  try {
    return (await res.json()) as ApiErrorBody;
  } catch {
    return null;
  }
}

export function createApiClient(options: ApiClientOptions) {
  const fetchImpl = options.fetch ?? fetch;
  const baseUrl = options.baseUrl.replace(/\/$/, "");

  async function request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    const cookie = await options.getCookie?.();
    if (cookie) headers.set("cookie", cookie);

    const res = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers,
      credentials: init.credentials ?? "include",
    });

    if (!res.ok) {
      throw new ApiClientError(res.status, await parseError(res));
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    async getHealth(deep = false): Promise<HealthStatus> {
      const qs = deep ? "?deep=1" : "";
      return request<HealthStatus>(`/api/v1/health${qs}`);
    },

    async getMe(): Promise<MeResponse> {
      return request<MeResponse>("/api/v1/me");
    },

    async login(input: { email: string; password: string }) {
      return request<{ user: { id: string; name: string; email: string } }>(
        "/api/v1/auth/login",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async register(input: { name: string; email: string; password: string }) {
      return request<{ user: { id: string; name: string; email: string } }>(
        "/api/v1/auth/register",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async logout() {
      return request<void>("/api/v1/auth/logout", { method: "POST" });
    },

    async searchDoctors(params: {
      q?: string;
      city?: string;
      speciality?: string;
      limit?: number;
    }) {
      const qs = new URLSearchParams();
      if (params.q) qs.set("q", params.q);
      if (params.city) qs.set("city", params.city);
      if (params.speciality) qs.set("speciality", params.speciality);
      if (params.limit) qs.set("limit", String(params.limit));
      const suffix = qs.toString() ? `?${qs}` : "";
      return request<{ results: DoctorSearchResult[] }>(
        `/api/v1/doctors${suffix}`,
      );
    },

    async getDoctor(slug: string) {
      return request<DoctorSearchResult & { bio?: string | null }>(
        `/api/v1/doctors/${encodeURIComponent(slug)}`,
      );
    },

    async getBookingContexts(slug: string) {
      return request<BookingContexts>(
        `/api/v1/doctors/${encodeURIComponent(slug)}/booking-contexts`,
      );
    },

    async getAvailability(
      slug: string,
      params: {
        date: string;
        locationId?: string | null;
        associationId?: string | null;
      },
    ) {
      const qs = new URLSearchParams({ date: params.date });
      if (params.locationId) qs.set("locationId", params.locationId);
      if (params.associationId) qs.set("associationId", params.associationId);
      return request<AvailabilityResponse>(
        `/api/v1/doctors/${encodeURIComponent(slug)}/availability?${qs}`,
      );
    },

    async createHold(input: {
      doctorSlug: string;
      startsAt: string;
      practiceLocationId?: string;
      associationId?: string;
      familyMemberId?: string;
      idempotencyKey: string;
    }) {
      return request<AppointmentDto>("/api/v1/appointments/holds", {
        method: "POST",
        body: JSON.stringify(input),
      });
    },

    async confirmHold(id: string) {
      return request<AppointmentDto>(
        `/api/v1/appointments/holds/${encodeURIComponent(id)}/confirm`,
        { method: "POST" },
      );
    },

    async listMyAppointments() {
      return request<AppointmentDto[]>("/api/v1/appointments/me");
    },

    async cancelAppointment(id: string, reason?: string) {
      return request<AppointmentDto>(
        `/api/v1/appointments/${encodeURIComponent(id)}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        },
      );
    },

    async listFamilyMembers() {
      return request<FamilyMemberDto[]>("/api/v1/patients/me/family");
    },

    async createFamilyMember(input: {
      fullName: string;
      relationship: string;
    }) {
      return request<FamilyMemberDto>("/api/v1/patients/me/family", {
        method: "POST",
        body: JSON.stringify(input),
      });
    },

    async getDoctorMe() {
      return request<DoctorMeDto>("/api/v1/doctors/me");
    },

    async listDoctorAppointments() {
      return request<AppointmentDto[]>("/api/v1/doctors/me/appointments");
    },

    async registerDevice(input: {
      token: string;
      platform: "ios" | "android" | "web" | "unknown";
      appVersion?: string;
    }) {
      return request<{ id: string; platform: string; token: string }>(
        "/api/v1/devices",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async unregisterDevice(token: string) {
      return request<void>("/api/v1/devices", {
        method: "DELETE",
        body: JSON.stringify({ token }),
      });
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
