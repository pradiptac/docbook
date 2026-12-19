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
  modality?: string;
  paymentStatus?: string;
  startsAt: string;
  endsAt: string;
  expiresAt: string | null;
  feePaise: number | null;
  practiceLocationId?: string | null;
  associationId?: string | null;
  videoJoinUrl?: string | null;
  videoRoomId?: string | null;
  videoProvider?: string | null;
  doctor?: {
    id: string;
    slug: string;
    displayName: string | null;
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
  doctor?: {
    id: string;
    slug: string;
    displayName: string | null;
    consultationFeePaise: number | null;
    offersTelemedicine: boolean;
  };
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

export type WaitlistDto = {
  id: string;
  preferredDate: string;
  practiceLocationId: string | null;
  associationId: string | null;
  startsAtPref: string | null;
  endsAtPref: string | null;
  notifiedAt: string | null;
  createdAt: string;
  doctor: { id: string; slug: string; displayName: string | null };
};

/** Matches createFamilyMemberSchema in @docbook/validation. */
export const FAMILY_RELATIONSHIPS = ["PARENT", "SPOUSE", "CHILD", "OTHER"] as const;
export type FamilyRelationship = (typeof FAMILY_RELATIONSHIPS)[number];

export type FamilyMemberDto = {
  id: string;
  fullName: string;
  /** Stored values also include "SELF" (familyRelationshipSchema). */
  relationship: FamilyRelationship | "SELF" | (string & {});
  /** YYYY-MM-DD or null. */
  dateOfBirth: string | null;
};

export type SupportTicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export type SupportTicketDto = {
  id: string;
  userId: string | null;
  email: string;
  subject: string;
  body: string;
  status: SupportTicketStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaymentDto = {
  id: string;
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amountPaise: number;
  currency: string;
  status: string;
  purpose: string;
  appointmentId: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type DoctorMeDto = {
  id: string;
  slug: string;
  displayName: string;
  verificationStatus: string;
};

export type QueueAppointmentDto = AppointmentDto & {
  source?: string;
  tokenNumber?: number | null;
  patient?: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  clinicBranch?: { id: string; name: string } | null;
  practiceLocation?: { id: string; name: string } | null;
};

export type ClinicOpdContext = {
  clinic: { id: string; name: string; slug: string };
  membershipRole: string;
  branches: Array<{
    id: string;
    name: string;
    city: string;
    state: string;
    isPrimary: boolean;
  }>;
  walkInTargets: Array<{
    kind: "association";
    id: string;
    doctorProfileId: string;
    label: string;
  }>;
};

export type PaymentCheckoutResult = {
  payment: {
    id: string;
    status: string;
    amountPaise: number;
    currency: string;
    purpose: string;
  };
  order: {
    orderId: string;
    publicKey: string;
    amountPaise: number;
    currency: string;
    provider: string;
  };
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
      // Native clients (getCookie supplied) send the SecureStore cookie header
      // themselves; "include" would also attach the platform cookie store and
      // send two competing session cookies. Browsers keep using "include".
      credentials: init.credentials ?? (options.getCookie ? "omit" : "include"),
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

    async updatePreferredLocale(locale: string): Promise<MeResponse> {
      return request<MeResponse>("/api/v1/me/locale", {
        method: "PATCH",
        body: JSON.stringify({ locale }),
      });
    },

    async login(input: { email: string; password: string }) {
      return request<{ user: { id: string; name: string; email: string } }>(
        "/api/v1/auth/login",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async register(input: {
      name: string;
      email: string;
      password: string;
      phone?: string;
    }) {
      return request<{ user: { id: string; name: string; email: string } }>(
        "/api/v1/auth/register",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async requestOtp(input: {
      phone: string;
      purpose?: "login" | "register";
    }) {
      return request<{
        phone: string;
        purpose: "login" | "register";
        expiresAt: string;
        /** Dev/console SMS provider only. */
        debugCode?: string;
      }>(
        "/api/v1/auth/otp/request",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async verifyOtp(input: {
      phone: string;
      code: string;
      purpose?: "login" | "register";
      name?: string;
    }) {
      return request<{
        user: {
          id: string;
          email: string;
          name: string;
          phone: string | null;
        };
        verified: boolean;
        sessionToken?: string;
        sessionCookieName?: string;
        sessionCookieValue?: string;
        sessionMaxAge?: number;
      }>("/api/v1/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify(input),
      });
    },

    async logout() {
      return request<void>("/api/v1/auth/logout", { method: "POST" });
    },

    async searchDoctors(params: {
      q?: string;
      city?: string;
      speciality?: string;
      limit?: number;
      offset?: number;
    }) {
      const qs = new URLSearchParams();
      if (params.q) qs.set("q", params.q);
      if (params.city) qs.set("city", params.city);
      if (params.speciality) qs.set("speciality", params.speciality);
      if (params.limit) qs.set("limit", String(params.limit));
      if (params.offset != null) qs.set("offset", String(params.offset));
      const suffix = qs.toString() ? `?${qs}` : "";
      return request<{
        results: DoctorSearchResult[];
        total: number;
        limit: number;
        offset: number;
      }>(`/api/v1/doctors${suffix}`);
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
      modality?: "IN_PERSON" | "TELEMEDICINE";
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
      relationship: FamilyRelationship;
      /** YYYY-MM-DD */
      dateOfBirth?: string;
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

    async getClinicOpdContext(params?: { branchId?: string }) {
      const qs = new URLSearchParams();
      if (params?.branchId) qs.set("branchId", params.branchId);
      const suffix = qs.toString() ? `?${qs}` : "";
      return request<ClinicOpdContext>(`/api/v1/clinics/me/opd-context${suffix}`);
    },

    async listClinicDayQueue(params?: { date?: string; branchId?: string }) {
      const qs = new URLSearchParams();
      if (params?.date) qs.set("date", params.date);
      if (params?.branchId) qs.set("branchId", params.branchId);
      const suffix = qs.toString() ? `?${qs}` : "";
      return request<{ date?: string; results: QueueAppointmentDto[] }>(
        `/api/v1/clinics/me/appointments${suffix}`,
      );
    },

    async createWalkIn(input: {
      doctorProfileId: string;
      associationId?: string;
      practiceLocationId?: string;
      patientName?: string;
      patientEmail?: string;
      patientPhone?: string;
      idempotencyKey: string;
    }) {
      return request<QueueAppointmentDto>("/api/v1/appointments/walk-ins", {
        method: "POST",
        body: JSON.stringify(input),
      });
    },

    async queueTransition(
      id: string,
      action: "check_in" | "start_consult" | "complete" | "no_show",
    ) {
      return request<QueueAppointmentDto>(
        `/api/v1/appointments/${encodeURIComponent(id)}/queue`,
        { method: "POST", body: JSON.stringify({ action }) },
      );
    },

    async checkoutAppointment(input: {
      appointmentId: string;
      idempotencyKey: string;
    }) {
      return request<PaymentCheckoutResult>(
        "/api/v1/payments/appointments/checkout",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async getPayment(paymentId: string) {
      return request<PaymentDto>(
        `/api/v1/payments/${encodeURIComponent(paymentId)}`,
      );
    },

    async simulatePaymentCapture(paymentId: string) {
      return request<{ payment: { id: string; status: string } }>(
        `/api/v1/payments/${encodeURIComponent(paymentId)}/simulate-capture`,
        { method: "POST" },
      );
    },

    async getAdminOverview() {
      return request<{
        pendingDoctors: number;
        pendingClinics: number;
        approvedDoctors: number;
        approvedClinics: number;
        activeSubscriptions: number;
        users: number;
        paymentsToday: number;
        appointmentsToday: number;
      }>("/api/v1/admin/overview");
    },

    async getAdminJobs() {
      return request<{
        enabled: boolean;
        queues: Array<{
          name: string;
          available: boolean;
          counts: Record<string, number> | null;
        }>;
      }>("/api/v1/admin/jobs");
    },

    /** Newest 100 tickets, optionally filtered by status. */
    async listAdminTickets(params?: { status?: SupportTicketStatus }) {
      const qs = params?.status
        ? `?status=${encodeURIComponent(params.status)}`
        : "";
      return request<{ results: SupportTicketDto[] }>(
        `/api/v1/admin/support-tickets${qs}`,
      );
    },

    async joinWaitlist(input: {
      doctorSlug: string;
      preferredDate: string;
      practiceLocationId?: string;
      associationId?: string;
    }) {
      return request<{ id: string; preferredDate: string }>(
        "/api/v1/waitlist",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async leaveWaitlist(id: string) {
      return request<void>(`/api/v1/waitlist/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    },

    async listMyWaitlist() {
      return request<{ results: WaitlistDto[] }>("/api/v1/waitlist");
    },

    async rescheduleAppointment(
      id: string,
      input: {
        startsAt: string;
        idempotencyKey: string;
        practiceLocationId?: string;
        associationId?: string;
        reason?: string;
      },
    ) {
      return request<AppointmentDto>(
        `/api/v1/appointments/${encodeURIComponent(id)}/reschedule`,
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    async joinVideo(appointmentId: string) {
      return request<{
        id: string;
        videoRoomId: string | null;
        videoJoinUrl: string | null;
        videoProvider: string | null;
        accessToken: string | null;
      }>(
        `/api/v1/appointments/${encodeURIComponent(appointmentId)}/video/join`,
        { method: "POST" },
      );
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

    /* ---- Engagement (mobile parity) ---- */

    async listInbox(input: { limit?: number; before?: string | null } = {}) {
      const qs = new URLSearchParams();
      if (input.limit) qs.set("limit", String(input.limit));
      if (input.before) qs.set("before", input.before);
      const q = qs.toString();
      return request<{ items: InboxItem[]; unread: number }>(`/api/v1/me/notifications${q ? `?${q}` : ""}`);
    },

    async unreadInboxCount() {
      return request<{ unread: number }>("/api/v1/me/notifications?count=1");
    },

    async markInboxRead(ids?: string[]) {
      return request<{ marked: number }>("/api/v1/me/notifications", {
        method: "PATCH",
        body: JSON.stringify(ids ? { ids } : {}),
      });
    },

    async listHealthRecords() {
      return request<{
        records: HealthRecordItem[];
        usedBytes: number;
        quotaBytes: number;
        vitals: unknown[];
      }>("/api/v1/me/health-records");
    },

    /** Absolute URL of a record file (open it in a signed-in browser session). */
    healthRecordUrl(path: string) {
      return `${baseUrl}${path}`;
    },

    async medicineDashboard() {
      return request<{
        reminders: { id: string; medicineName: string; dosage: string | null; times: string[]; active: boolean }[];
        today: DoseSlotItem[];
        adherence7d: number | null;
      }>("/api/v1/me/medicines");
    },

    async logDose(input: { reminderId: string; slot: string; status: "taken" | "skipped" | "undo" }) {
      return request<unknown>("/api/v1/me/medicines/dose", { method: "POST", body: JSON.stringify(input) });
    },

    async vaccinePlans() {
      return request<{ subjects: VaccineSubject[]; needDob: { key: string; name: string }[] }>("/api/v1/me/vaccines");
    },

    async markVaccine(input: { subjectKey: string; vaccineKey: string; givenOn: string | null }) {
      return request<{ subjects: VaccineSubject[] }>("/api/v1/me/vaccines", { method: "PUT", body: JSON.stringify(input) });
    },
  };
}

export type InboxItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
};

export type HealthRecordItem = {
  id: string;
  kind: string;
  title: string;
  recordDate: string;
  contentType: string;
  sizeBytes: number;
  source: string;
  sharedWithDoctors: boolean;
  familyMemberId: string | null;
  url: string;
};

export type DoseSlotItem = {
  reminderId: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  time: string;
  status: "taken" | "skipped" | "due" | "upcoming" | "missed";
};

export type VaccineSubject = {
  key: string;
  name: string;
  dob: string;
  age: string;
  items: {
    key: string;
    label: string;
    group: string;
    dueOn: string;
    givenOn: string | null;
    state: "given" | "overdue" | "due" | "upcoming";
  }[];
  counts: { given: number; overdue: number; due: number; upcoming: number };
};

export type ApiClient = ReturnType<typeof createApiClient>;
