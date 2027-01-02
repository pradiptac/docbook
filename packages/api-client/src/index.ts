import type { ApiErrorBody, HealthStatus, MeResponse } from "@docbook/shared-types";
import type { PhoneDay, PhoneKind } from "@docbook/validation";
import { tourismMethods } from "./tourism";

export type * from "./tourism";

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
  /** Own chambers plus linked clinics. */
  placeCount?: number;
  bio?: string | null;
  /** Shown only when 5 or more (null otherwise). */
  consultsDone?: number | null;
  responseMin?: number | null;
};

/** A place the doctor practises: own chamber or a linked clinic. */
export type DoctorPlaceDto = {
  kind: "chamber" | "clinic";
  id: string;
  name: string;
  clinic: { name: string; slug: string } | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pinCode: string;
  mapsUrl: string | null;
  hours: string | null;
  feePaise: number | null;
  bookable: boolean;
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
  source?: string;
  tokenNumber?: number | null;
  cancellationReason?: string | null;
  checkedInAt?: string | null;
  completedAt?: string | null;
  familyMember?: { id: string; fullName: string } | null;
  practiceLocation?: { id: string; name: string; city?: string } | null;
  clinicBranch?: { id: string; name: string; city?: string } | null;
};

export type AvailabilityResponse = {
  timezone: string;
  durationMin: number;
  feePaise: number | null;
  practiceLocationId: string | null;
  associationId: string | null;
  clinicBranchId: string | null;
  /** Doctor's / clinic's rule for paying the fee. */
  paymentMode?: "ONLINE" | "ONLINE_OR_IN_HAND" | "IN_HAND";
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
  instantConsultId?: string | null;
  /** The trip whose coordination fee this is. */
  tourismCaseId?: string | null;
  carePlanSubscriptionId?: string | null;
  providerSubscriptionId?: string | null;
  discountPaise?: number;
  creditPaise?: number;
  couponCode?: string | null;
  paidAt: string | null;
  createdAt: string;
};

/** Coupon code and referral credit sent with a checkout. */
export type CheckoutOffers = { couponCode?: string | null; useCredit?: boolean };

export type OfferQuote = {
  ok: boolean;
  error: { code: string; message: string } | null;
  listPaise: number;
  extraPaise: number;
  discountPaise: number;
  creditPaise: number;
  payablePaise: number;
  taxPaise: number;
  creditBalancePaise: number;
  creditBlockedByCoupon: boolean;
  combineAllowed: boolean;
  coupon: { code: string; description: string | null } | null;
};

export type CarePlanPeriod = "MONTHLY" | "QUARTERLY" | "YEARLY";

export type CarePlan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  pricePaise: number;
  period: CarePlanPeriod;
  membersCovered: number;
  consultsPerMonth: number;
  consultsPerDay: number;
  specialityIds: string[];
  specialities: string[];
  isActive: boolean;
  sortOrder: number;
};

export type MyCarePlan = {
  enabled: boolean;
  plans: CarePlan[];
  family: Array<{ id: string; name: string; relationship: string }>;
  subscription: {
    id: string;
    status: "PENDING" | "ACTIVE" | "CANCELLED" | "EXPIRED";
    plan: CarePlan;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    renews: boolean;
    coveredMemberIds: string[];
    usage: { month: number; day: number; monthLeft: number; dayLeft: number };
    recent: Array<{ consultId: string; topic: string; status: string; counted: boolean; createdAt: string }>;
  } | null;
};

export type CreditLedgerItem = {
  id: string;
  kind: "EARN" | "SPEND" | "EXPIRE" | "REVERSE";
  amountPaise: number;
  note: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type ReferralSummary = {
  enabled: boolean;
  code: string | null;
  invitePath: string | null;
  creditPaise: number;
  expiryDays: number;
  combineWithCoupon: boolean;
  wallet: { balancePaise: number; nextExpiry: { at: string; paise: number } | null; ledger: CreditLedgerItem[] };
  referredBy: string | null;
  canClaim: boolean;
  invites: Array<{ id: string; name: string; status: string; createdAt: string; rewardedAt: string | null }>;
  counts: { invited: number; rewarded: number };
};

export type CarePlanCheckout = {
  payment: { id: string; status: string; amountPaise: number };
  order: {
    orderId: string;
    providerSubscriptionId: string | null;
    publicKey: string;
    amountPaise: number;
    currency: string;
    provider: string;
  };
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

  /** Builds `?a=1&b=2` from defined, non-empty values. */
  function query(params: Record<string, string | number | null | undefined>) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v != null && v !== "") qs.set(k, String(v));
    }
    const out = qs.toString();
    return out ? `?${out}` : "";
  }

  const enc = encodeURIComponent;
  const json = (method: string, body?: unknown): RequestInit => ({
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  async function request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const headers = new Headers(init.headers);
    // Multipart (FormData) bodies set their own boundary header.
    if (typeof init.body === "string" && !headers.has("content-type")) {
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
    ...tourismMethods(request, json),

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
      /** A friend's invite code. */
      referralCode?: string;
    }) {
      return request<{ user: { id: string; name: string; email: string } }>(
        "/api/v1/auth/register",
        { method: "POST", body: JSON.stringify(input) },
      );
    },

    /** Before signing up: one code by email, another by SMS. `needed` says which ones to ask for. */
    async requestSignUpCodes(input: { email: string; phone?: string }) {
      return request<{ needed: { email: boolean; phone: boolean }; debugEmailCode?: string; debugPhoneCode?: string }>(
        "/api/v1/auth/register/code",
        json("POST", input),
      );
    },

    async registerWithCodes(input: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      emailCode?: string;
      phoneCode?: string;
    }) {
      return request<{ user: { id: string } }>("/api/v1/auth/register", json("POST", input));
    },

    /** Forgotten password. `login` is an email or a verified mobile number. */
    async requestPasswordReset(login: string) {
      return request<{ by: "email" | "phone"; debugCode?: string }>("/api/v1/auth/password-reset", json("POST", { login }));
    },

    async resetPassword(input: { login: string; code: string; password: string }) {
      return request<{ ok: true }>("/api/v1/auth/password-reset", json("PUT", input));
    },

    /** Own photo; a doctor passes `doctor` to change the one patients see. */
    async setMyPhoto(form: FormData, doctor = false) {
      return request<unknown>(doctor ? "/api/v1/doctors/me/photo" : "/api/v1/me/photo", { method: "PUT", body: form });
    },

    async removeMyPhoto(doctor = false) {
      return request<unknown>(doctor ? "/api/v1/doctors/me/photo" : "/api/v1/me/photo", { method: "DELETE" });
    },

    /** Code to prove the account's email or a mobile number, then the code back. */
    async requestContactCode(kind: "email" | "phone", value: string) {
      return request<{ email?: string; phone?: string; debugCode?: string }>(`/api/v1/me/${kind}`, json("POST", { [kind]: value }));
    },

    async confirmContact(kind: "email" | "phone", value: string, code: string) {
      return request<unknown>(`/api/v1/me/${kind}`, json("PUT", { [kind]: value, code }));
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

    /**
     * One-time link (60 s, single use) that opens a DoctorX page signed in, in
     * an in-app browser. The server sets the HttpOnly session cookie itself.
     */
    async createWebHandoff(next: string) {
      return request<{ url: string; expiresInMs: number }>("/api/v1/auth/web-handoff", json("POST", { next }));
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
        /** Problem or body area read from `q` ("daant dard" → tooth pain → dentistry). */
        matchedConcern?: { slug: string; name: string; speciality: { slug: string; name: string } };
      }>(`/api/v1/doctors${suffix}`);
    },

    async getDoctor(slug: string) {
      return request<DoctorSearchResult & { bio?: string | null; places?: DoctorPlaceDto[] }>(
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
      modality?: "IN_PERSON" | "TELEMEDICINE" | "HOME_VISIT";
      /** HOME_VISIT only. */
      visitAddress?: string;
      visitPincode?: string;
      /** Patient's choice when the doctor takes the fee online or in hand. */
      payMode?: "online" | "in_hand";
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

    /* ---- Plans and offers ---- */

    /** Price preview with a coupon and/or credit (server-checked again at checkout). */
    async quoteOffers(input: {
      kind: "appointment" | "instant_consult";
      appointmentId?: string;
      doctorSlug?: string;
      feePaise?: number | null;
      concernSlug?: string;
      specialitySlug?: string;
    } & CheckoutOffers) {
      return request<OfferQuote>("/api/v1/offers/quote", json("POST", input));
    },

    /** Public list of care plans on sale (`enabled: false` when the feature is off). */
    async listCarePlans() {
      return request<{ enabled: boolean; plans: CarePlan[] }>("/api/v1/care-plans");
    },

    async getMyCarePlan() {
      return request<MyCarePlan>("/api/v1/me/care-plan");
    },

    /** Starts buying a plan: pay `payment.id` on the pay page. */
    async buyCarePlan(input: { planCode: string; idempotencyKey: string }) {
      return request<CarePlanCheckout>("/api/v1/me/care-plan/checkout", json("POST", input));
    },

    /** Stops renewal at the end of the paid period. */
    async cancelCarePlan() {
      return request<MyCarePlan>("/api/v1/me/care-plan/cancel", { method: "POST" });
    },

    /* ---- Lab tests ---- */

    /** Partner lab tests and packages (`enabled: false` when lab tests are off). */
    async listLabTests(params: { q?: string; concern?: string; city?: string; lab?: string; kind?: "TEST" | "PACKAGE"; limit?: number; offset?: number } = {}) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
      return request<LabCatalogue>(`/api/v1/lab-tests${qs.size ? `?${qs}` : ""}`);
    },

    /** Lab test guide: every test, and one test's page. */
    async getTestGuide() {
      return request<TestGuideList>("/api/v1/test-guide");
    },

    async getTestGuideEntry(slug: string) {
      return request<TestGuidePage>(`/api/v1/test-guide/${encodeURIComponent(slug)}`);
    },

    /** Concerns that have tests and the cities partner labs are in. */
    async getLabFilters() {
      return request<LabFilters>("/api/v1/lab-tests/filters");
    },

    async getLabTestsByIds(ids: string[]) {
      return request<{ results: LabTestCard[] }>(`/api/v1/lab-tests/by-ids?ids=${encodeURIComponent(ids.join(","))}`);
    },

    /** Bookable windows at a lab on one IST day, plus the days that can be booked. */
    async getLabSlots(params: { clinicSlug: string; mode: LabMode; date: string }) {
      const qs = new URLSearchParams(params);
      return request<{ date: string; days: string[]; slots: LabSlot[] }>(`/api/v1/lab-tests/slots?${qs}`);
    },

    async checkLabPincode(params: { clinicSlug: string; pincode: string }) {
      const qs = new URLSearchParams(params);
      return request<{ pincode: string; served: boolean; collectionFeePaise: number }>(`/api/v1/lab-tests/pincode?${qs}`);
    },

    /** Price preview for a lab cart with a coupon and/or credit. */
    async quoteLabOrder(input: { testIds: string[]; mode: LabMode } & CheckoutOffers) {
      return request<OfferQuote>("/api/v1/offers/quote", json("POST", { kind: "lab_order", ...input }));
    },

    /** Orders tests from one lab, pay first: pay `checkout.payment.id`. */
    async createLabBooking(input: {
      testIds: string[];
      mode: LabMode;
      slotStart: string;
      idempotencyKey: string;
      addressLine?: string;
      pincode?: string;
      contactPhone?: string;
      suggestionToken?: string;
    } & CheckoutOffers) {
      return request<{ booking: LabBooking; checkout: LabCheckout | null }>("/api/v1/me/lab-bookings", json("POST", input));
    },

    /** A doctor's suggested tests, for the one-tap cart (only the patient it was made for). */
    async getLabSuggestion(token: string) {
      return request<LabSuggestion>(`/api/v1/me/lab-suggestions/${encodeURIComponent(token)}`);
    },

    async listMyLabBookings() {
      return request<LabBooking[]>("/api/v1/me/lab-bookings");
    },

    async getMyLabBooking(id: string) {
      return request<LabBooking>(`/api/v1/me/lab-bookings/${encodeURIComponent(id)}`);
    },

    async cancelMyLabBooking(id: string) {
      return request<LabBooking>(`/api/v1/me/lab-bookings/${encodeURIComponent(id)}/cancel`, { method: "POST" });
    },

    /* ---- Wellness reminders ---- */

    async getWellnessReminders() {
      return request<WellnessReminders>("/api/v1/me/wellness");
    },

    async saveWellnessReminders(input: WellnessSettings) {
      return request<WellnessReminders>("/api/v1/me/wellness", json("PUT", input));
    },

    async setCarePlanMembers(memberIds: string[]) {
      return request<MyCarePlan>("/api/v1/me/care-plan/members", json("PUT", { memberIds }));
    },

    async getReferral() {
      return request<ReferralSummary>("/api/v1/me/referral");
    },

    async claimReferral(code: string) {
      return request<{ status: string }>("/api/v1/me/referral/claim", json("POST", { code }));
    },

    /** "Send me the app" SMS (public, rate limited). */
    async sendAppLinkSms(phone: string) {
      return request<{ sent: boolean }>("/api/v1/app-link/sms", json("POST", { phone }));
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
      /** Plan F1: for children's growth charts. */
      sex?: ChildSex;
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
    } & CheckoutOffers) {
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

    /** Whether online payment is available right now (else pay in hand). */
    async getPaymentsStatus() {
      return request<{ available: boolean; provider: string | null; message: string | null }>("/api/v1/payments/status");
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

    /** Admin → Analytics summary for the last `days` days (first-party counts). */
    async getAdminAnalyticsReport(days = 7) {
      type Row = { key: string; count: number };
      return request<{
        range: { from: string; to: string; days: number };
        totals: {
          views: number;
          visitors: number;
          sessions: number;
          signups: number;
          bookings: number;
          revenuePaise: number;
          conversion: number;
          bounceRate: number;
        };
        change: Record<"views" | "visitors" | "signups" | "bookings" | "revenue", number | null>;
        series: Array<{ date: string; visitors: number; views: number; bookings: number }>;
        devices: Row[];
        referrers: Row[];
        topSearches: Array<Row & { zero: number }>;
        funnel: Row[];
      }>(`/api/v1/admin/analytics/report?days=${encodeURIComponent(String(days))}`);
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
        reminders: ReminderItem[];
        today: DoseSlotItem[];
        adherence7d: number | null;
      }>("/api/v1/me/medicines");
    },

    /* ---- Plan H4: Simple mode, dose chart ---- */

    async getSimpleMode() {
      return request<SimpleModeState>("/api/v1/me/simple-mode");
    },

    async setSimpleMode(on: boolean) {
      return request<SimpleModeState>("/api/v1/me/simple-mode", json("PUT", { on }));
    },

    /* ---- Colour theme, shared by web and mobile (ids like "docbook-teal") ---- */
    async getMyColorTheme() {
      return request<{ colorTheme: string; saved: boolean; options: string[] }>("/api/v1/me/color-theme");
    },

    async setMyColorTheme(colorTheme: string) {
      return request<{ colorTheme: string }>("/api/v1/me/color-theme", json("PATCH", { colorTheme }));
    },

    /* ---- Plan I: daily tip, quiz, challenges, moments, check-ups, your week ---- */
    async getDailyTip(lang = "en") {
      return request<DailyTipView>(`/api/v1/me/daily-tip?lang=${enc(lang)}`);
    },
    async markTipHelpful(tipId: string, helpful: boolean | null) {
      return request<{ helpful: boolean | null }>("/api/v1/me/daily-tip/helpful", json("POST", { tipId, helpful }));
    },
    async answerQuiz(tipId: string, choice: boolean, lang = "en") {
      return request<QuizAnswerResult>("/api/v1/me/daily-tip/quiz", json("POST", { tipId, choice, lang }));
    },
    async getChallenges(lang = "en") {
      return request<ChallengesView>(`/api/v1/me/challenges?lang=${enc(lang)}`);
    },
    async startChallenge(input: { templateKey: string; days: number; startDate?: string }) {
      return request<{ id: string; joinCode: string | null }>("/api/v1/me/challenges", json("POST", input));
    },
    async joinChallenge(input: { code?: string; challengeId?: string }) {
      return request<{ id: string }>("/api/v1/me/challenges/join", json("POST", input));
    },
    async challengeCheckIn(id: string, input: { day?: "today" | "yesterday"; undo?: boolean } = {}) {
      return request<ChallengeCheckInResult>(`/api/v1/me/challenges/${enc(id)}/checkin`, json("POST", input));
    },
    async cheerChallengeMember(id: string, toUserId: string) {
      return request<{ cheered: true }>(`/api/v1/me/challenges/${enc(id)}/cheer`, json("POST", { toUserId }));
    },
    async leaveChallenge(id: string) {
      return request<{ left: true }>(`/api/v1/me/challenges/${enc(id)}/leave`, json("POST", {}));
    },
    async getMoments(lang = "en") {
      return request<{ moments: MomentView[] }>(`/api/v1/me/moments?lang=${enc(lang)}`);
    },
    async dismissMoment(key: string) {
      return request<unknown>("/api/v1/me/moments/dismiss", json("POST", { key }));
    },
    async getCheckups(lang = "en") {
      return request<CheckupsView>(`/api/v1/me/checkups?lang=${enc(lang)}`);
    },
    async markCheckup(subjectKey: string, itemKey: string, done: boolean) {
      return request<{ done: boolean }>("/api/v1/me/checkups", json("POST", { subjectKey, itemKey, done }));
    },
    async getMyWeek(which: "auto" | "this" | "last" = "auto") {
      return request<MyWeekView>(`/api/v1/me/week${which === "auto" ? "" : `?which=${which}`}`);
    },
    async closeWeekCard(start: string) {
      return request<unknown>("/api/v1/me/week/close", json("POST", { start }));
    },
    // Plan G2: health risk and mood checks.
    async getHealthChecks(lang = "en") {
      return request<HealthChecksView>(`/api/v1/me/health-checks?lang=${enc(lang)}`);
    },
    async saveHealthCheck(input: { kind: HealthCheckKind; answers: number[]; share?: boolean; lang?: string }) {
      return request<HealthCheckResultView>("/api/v1/me/health-checks", json("POST", input));
    },
    async shareHealthCheck(id: string, shared: boolean) {
      return request<{ shared: boolean }>(`/api/v1/me/health-checks/${enc(id)}/share`, json("POST", { shared }));
    },
    async setHeight(heightCm: number | null) {
      return request<{ heightCm: number | null }>("/api/v1/me/health-checks/height", json("PUT", { heightCm }));
    },
    // Plan J: procedures — getting ready, recovery at home, doctor and clinic boards.
    /* Plan L1–L3: home exercise and diet plans. */
    async getMyExercises(lang = "en") {
      return request<MyExercisesView>(`/api/v1/me/exercises?lang=${enc(lang)}`);
    },
    /** Today's log: tick `{ itemId, done }`, and/or `{ pain: 0-10 | null, hurt, hurtItem, note }`. */
    async logExerciseDay(planId: string, body: ExerciseLogInput) {
      return request<ExerciseLogResult>(`/api/v1/me/exercises/${enc(planId)}/log`, json("POST", body));
    },
    async getMyDiet(lang = "en") {
      return request<MyDietView>(`/api/v1/me/diet?lang=${enc(lang)}`);
    },
    /** Today's log: tick `{ mealId, done }`, and/or `{ plate, water, avoided, weightKg, note }`. */
    async logDietDay(planId: string, body: DietLogInput) {
      return request<DietLogResult>(`/api/v1/me/diet/${enc(planId)}/log`, json("POST", body));
    },
    async getPlanCertificate(planId: string) {
      return request<PlanCertificateView>(`/api/v1/me/plan-certificate/${enc(planId)}`);
    },
    async getDoctorExercisePlans() {
      return request<{ plans: DoctorExercisePlanView[] }>("/api/v1/doctors/me/exercises");
    },
    async setExercisePlanStatus(planId: string, status: "done" | "stopped") {
      return request<{ plan: DoctorExercisePlanView }>(`/api/v1/doctors/me/exercises/${enc(planId)}/status`, json("POST", { status }));
    },
    async getDoctorDietPlans() {
      return request<{ plans: DoctorDietPlanView[] }>("/api/v1/doctors/me/diet");
    },
    async setDietPlanStatus(planId: string, status: "done" | "stopped") {
      return request<{ plan: DoctorDietPlanView }>(`/api/v1/doctors/me/diet/${enc(planId)}/status`, json("POST", { status }));
    },
    async getClinicHomePlans() {
      return request<ClinicHomePlansView>("/api/v1/clinics/me/home-plans");
    },
    // Plan M4: care for older parents at home.
    async getMyCheckin() {
      return request<CheckinView>("/api/v1/me/check-in");
    },
    async dailyCheckIn(body: { status: "ok" | "unwell"; feelings?: CheckinFeeling[]; note?: string }) {
      return request<CheckinView>("/api/v1/me/check-in", json("POST", body));
    },
    async setMyCheckin(body: { active?: boolean; dueMinute?: number }) {
      return request<CheckinView>("/api/v1/me/check-in", json("PUT", body));
    },
    async getMyFalls() {
      return request<FallsView>("/api/v1/me/falls");
    },
    async updateMyFalls(body: FallsAction) {
      return request<FallsView>("/api/v1/me/falls", json("POST", body));
    },
    async getDoctorOlderCare() {
      return request<DoctorOlderCareView>("/api/v1/doctors/me/older-patients");
    },
    async logOlderCareCall(body: { patientUserId: string; outcome: OlderCallOutcome; note?: string }) {
      return request<DoctorOlderCareView>("/api/v1/doctors/me/older-patients", json("POST", body));
    },
    async getClinicOlderCare() {
      return request<ClinicOlderCareView>("/api/v1/clinics/me/older-patients");
    },
    // Plan N4: quit tobacco companion.
    async getMyQuit() {
      return request<QuitView>("/api/v1/me/quit");
    },
    async updateMyQuit(body: QuitAction) {
      return request<QuitView>("/api/v1/me/quit", json("POST", body));
    },
    async getDoctorQuitCare() {
      return request<DoctorQuitCareView>("/api/v1/doctors/me/quit-support");
    },
    async updateDoctorQuitCare(body: DoctorQuitAction) {
      return request<DoctorQuitCareView>("/api/v1/doctors/me/quit-support", json("POST", body));
    },
    async getClinicQuitCare() {
      return request<ClinicQuitCareView>("/api/v1/clinics/me/quit-support");
    },
    async getMyBreathe() {
      return request<BreatheView>("/api/v1/me/breathe");
    },
    async updateMyBreathe(body: BreatheAction) {
      return request<BreatheView>("/api/v1/me/breathe", json("POST", body));
    },
    async getDoctorBreatheCare() {
      return request<DoctorBreatheCareView>("/api/v1/doctors/me/breathing");
    },
    async updateDoctorBreatheCare(body: DoctorBreatheAction) {
      return request<DoctorBreatheCareView>(
        "/api/v1/doctors/me/breathing",
        json("POST", body),
      );
    },
    async getClinicBreatheCare() {
      return request<ClinicBreatheCareView>("/api/v1/clinics/me/breathing");
    },
    async getMyMind() {
      return request<MindView>("/api/v1/me/mind");
    },
    async updateMyMind(body: MindAction) {
      return request<MindView>("/api/v1/me/mind", json("POST", body));
    },
    async getDoctorMindCare() {
      return request<DoctorMindCareView>("/api/v1/doctors/me/mind");
    },
    async updateDoctorMindCare(body: DoctorMindAction) {
      return request<DoctorMindCareView>(
        "/api/v1/doctors/me/mind",
        json("POST", body),
      );
    },
    async getClinicMindCare() {
      return request<ClinicMindCareView>("/api/v1/clinics/me/mind");
    },
    async getMySugar() {
      return request<SugarView>("/api/v1/me/sugar");
    },
    async updateMySugar(body: SugarAction) {
      return request<SugarView>("/api/v1/me/sugar", json("POST", body));
    },
    async getDoctorSugarCare() {
      return request<DoctorSugarCareView>("/api/v1/doctors/me/sugar");
    },
    async updateDoctorSugarCare(body: DoctorSugarAction) {
      return request<DoctorSugarCareView>(
        "/api/v1/doctors/me/sugar",
        json("POST", body),
      );
    },
    async getClinicSugarCare() {
      return request<ClinicSugarCareView>("/api/v1/clinics/me/sugar");
    },
    async getMyJoints() {
      return request<JointsView>("/api/v1/me/joints");
    },
    async updateMyJoints(body: JointsAction) {
      return request<JointsView>("/api/v1/me/joints", json("POST", body));
    },
    async getDoctorJointCare() {
      return request<DoctorJointCareView>("/api/v1/doctors/me/joints");
    },
    async updateDoctorJointCare(body: DoctorJointAction) {
      return request<DoctorJointCareView>(
        "/api/v1/doctors/me/joints",
        json("POST", body),
      );
    },
    async getClinicJointCare() {
      return request<ClinicJointCareView>("/api/v1/clinics/me/joints");
    },
    async getMyProcedures(lang = "en") {
      return request<MyProceduresView>(`/api/v1/me/procedures?lang=${enc(lang)}`);
    },
    async checkProcedureStep(id: string, stepId: string, done: boolean) {
      return request<unknown>(`/api/v1/me/procedures/${enc(id)}/check`, json("POST", { stepId, done }));
    },
    async acknowledgeProcedure(id: string) {
      return request<unknown>(`/api/v1/me/procedures/${enc(id)}/acknowledge`, json("POST", {}));
    },
    async saveProcedureCheckin(id: string, input: ProcedureCheckinInput, lang = "en") {
      return request<ProcedureCheckinResult>(
        `/api/v1/me/procedures/${enc(id)}/checkin?lang=${enc(lang)}`,
        json("POST", input),
      );
    },
    /** FormData with a `file` field (JPG, PNG or WebP up to 5 MB). Save today's check-in first. */
    async uploadCheckinPhoto(id: string, form: FormData, lang = "en") {
      return request<{ checkin: ProcedureCheckinView }>(`/api/v1/me/procedures/${enc(id)}/photo?lang=${enc(lang)}`, {
        method: "POST",
        body: form,
      });
    },
    async getDoctorProcedures() {
      return request<DoctorProceduresView>("/api/v1/doctors/me/procedures");
    },
    async getDoctorProcedureBoard() {
      return request<ProcedureBoardView>("/api/v1/doctors/me/procedures/board");
    },
    async setProcedureStatus(id: string, status: "done" | "cancelled") {
      return request<unknown>(`/api/v1/doctors/me/procedures/${enc(id)}/status`, json("POST", { status }));
    },
    async getClinicProcedures() {
      return request<ClinicProceduresView>("/api/v1/clinics/me/procedures");
    },
    // Plan K: health camps, talks and classes.
    async getHealthEvents(filters: { city?: string; kind?: string; topic?: string } = {}) {
      return request<HealthEventsList>(`/api/v1/events${query(filters)}`);
    },
    async getHealthEvent(slug: string) {
      return request<HealthEventDetailView>(`/api/v1/events/${enc(slug)}`);
    },
    /** `who`: "self" or a family member id. With no seats left you join the waitlist. */
    async bookHealthEvent(slug: string, who: string) {
      return request<{ status: EventSignupStatus; people: EventPersonView[] }>(
        `/api/v1/events/${enc(slug)}/signup`,
        json("POST", { who }),
      );
    },
    /** Your bookings; `qr` holds a PNG data URL of each upcoming booking code. */
    async getMyHealthEvents() {
      return request<MyHealthEventsView>("/api/v1/me/events?qr=1");
    },
    async cancelEventBooking(signupId: string) {
      return request<unknown>(`/api/v1/me/events/signups/${enc(signupId)}/cancel`, json("POST", {}));
    },
    async sendEventFeedback(slug: string, input: { rating: number; recommend: boolean | null; comment: string }) {
      return request<{ feedback: EventFeedbackMine }>(`/api/v1/events/${enc(slug)}/feedback`, json("POST", input));
    },
    async getEventCertificate(signupId: string) {
      return request<EventCertificateView>(`/api/v1/me/events/signups/${enc(signupId)}/certificate`);
    },
    /** Host side: `side` is "doctors" or "clinics". */
    async getHostEvents(side: EventHostSide) {
      return request<HostEventsList>(`/api/v1/${side}/me/events`);
    },
    async getCampDesk(side: EventHostSide, eventId: string) {
      return request<CampDeskView>(`/api/v1/${side}/me/events/${enc(eventId)}/desk`);
    },
    async campCheckIn(side: EventHostSide, eventId: string, by: { code: string } | { signupId: string }) {
      return request<{ attendee: DeskAttendee; already: boolean }>(
        `/api/v1/${side}/me/events/${enc(eventId)}/check-in`,
        json("POST", by),
      );
    },
    async addCampWalkIn(side: EventHostSide, eventId: string, input: { name: string; phone: string; age: number | null }) {
      return request<{ attendee: DeskAttendee }>(
        `/api/v1/${side}/me/events/${enc(eventId)}/walk-ins`,
        json("POST", input),
      );
    },
    async saveCampReading(side: EventHostSide, eventId: string, signupId: string, input: CampReadingInput) {
      return request<{ attendee: DeskAttendee }>(
        `/api/v1/${side}/me/events/${enc(eventId)}/readings/${enc(signupId)}`,
        json("PUT", input),
      );
    },
    async getEventResults(side: EventHostSide, eventId: string) {
      return request<EventResultsView>(`/api/v1/${side}/me/events/${enc(eventId)}/results`);
    },
    async setEventCallBack(side: EventHostSide, eventId: string, signupId: string, input: { status: CallStatus; note: string }) {
      return request<{ row: CallBackRow }>(
        `/api/v1/${side}/me/events/${enc(eventId)}/call-back/${enc(signupId)}`,
        json("PUT", input),
      );
    },
    async sendEventThankYou(side: EventHostSide, eventId: string, input: { note: string; leaflets: string[] }) {
      return request<EventResultsView>(`/api/v1/${side}/me/events/${enc(eventId)}/thank-you`, json("POST", input));
    },
    // Plan G3: the doctor's voice message on a visit.
    async getVisitVoice(appointmentId: string) {
      return request<{ voice: VisitVoiceView | null }>(`/api/v1/me/visit-voice/${enc(appointmentId)}`);
    },
    async markVoiceHeard(appointmentId: string) {
      return request<{ heard: true }>(`/api/v1/me/visit-voice/${enc(appointmentId)}/heard`, json("POST", {}));
    },
    /** Path of the voice message audio (send the session cookie with it). */
    visitVoicePath(appointmentId: string) {
      return `/api/v1/visits/${enc(appointmentId)}/voice`;
    },
    async getSimpleHome() {
      return request<SimpleHomeView>("/api/v1/me/simple-home");
    },

    /** `lang` words the food timing in that language. */
    async getDoseChart(prescriptionId: string, lang = "en") {
      return request<DoseChartView>(`/api/v1/prescriptions/${enc(prescriptionId)}/dose-chart${query({ lang })}`);
    },

    /** `at`: when the dose was marked, for one sent later from the offline queue. */
    async logDose(input: { reminderId: string; slot: string; status: "taken" | "skipped" | "undo"; at?: string }) {
      return request<unknown>("/api/v1/me/medicines/dose", { method: "POST", body: JSON.stringify(input) });
    },

    /* ---- Visit details, changes and after-visit (patient) ---- */

    async getAppointment(id: string) {
      return request<AppointmentDto>(`/api/v1/appointments/${enc(id)}`);
    },

    async visitChangeInfo(id: string) {
      return request<VisitChangeInfo>(`/api/v1/appointments/${enc(id)}/change-info`);
    },

    async visitChangeSlots(id: string, date: string) {
      return request<{
        date: string;
        current: string;
        slots: Array<{ startsAt: string; endsAt: string }>;
      }>(`/api/v1/appointments/${enc(id)}/change-slots${query({ date })}`);
    },

    /** Move a visit in place under the visit-change policy. */
    async moveVisit(id: string, input: { startsAt: string; reason?: string }) {
      return request<{ appointment: AppointmentDto; by: string }>(
        `/api/v1/appointments/${enc(id)}/move`,
        json("POST", input),
      );
    },

    /** Cancel under the visit-change policy; returns the refund started. */
    async cancelVisit(id: string, input: { reason?: string; reasonCode?: CancelReasonCode } = {}) {
      return request<
        AppointmentDto & {
          refund: { refundedPaise: number; pending: boolean; failed: boolean };
          refundPercent: number;
          cancelledBy: string;
        }
      >(`/api/v1/appointments/${enc(id)}/cancel`, json("POST", input));
    },

    async visitSummary(id: string) {
      return request<VisitSummary>(`/api/v1/me/visits/${enc(id)}`);
    },

    async visitQueuePosition(id: string) {
      return request<{
        queue: { ahead: number; etaMin: number; runningLateMin: number | null } | null;
      }>(`/api/v1/me/visits/${enc(id)}?queue=1`);
    },

    async answerFeeling(id: string, feeling: "better" | "same" | "worse") {
      return request<{ ok: true }>(`/api/v1/me/visits/${enc(id)}`, json("POST", { feeling }));
    },

    async getIntake(id: string) {
      return request<{
        appointmentId: string;
        startsAt: string;
        status: string;
        doctorName: string;
        intake: (IntakeInput & { id: string }) | null;
      }>(`/api/v1/me/check-in/${enc(id)}`);
    },

    async saveIntake(id: string, input: IntakeInput) {
      return request<IntakeInput & { id: string }>(`/api/v1/me/check-in/${enc(id)}`, json("PUT", input));
    },

    async getFeedback(id: string) {
      return request<{
        appointmentId: string;
        startsAt: string;
        doctorName: string;
        clinicName: string | null;
        answer: { score: number; comment: string | null } | null;
      }>(`/api/v1/me/feedback/${enc(id)}`);
    },

    async submitFeedback(id: string, input: { score: number; comment?: string }) {
      return request<unknown>(`/api/v1/me/feedback/${enc(id)}`, json("PUT", input));
    },

    async listReviewable() {
      return request<{ results: ReviewableVisit[] }>("/api/v1/reviews");
    },

    async createReview(input: {
      appointmentId: string;
      rating: number;
      comment?: string;
      target: "doctor" | "clinic";
    }) {
      return request<{ id: string }>("/api/v1/reviews", json("POST", input));
    },

    async listFollowUps() {
      return request<{ followUps: Array<{ id: string; dueDate: string; note: string | null } & Record<string, unknown>> }>(
        "/api/v1/me/follow-ups",
      );
    },

    /* ---- Instant consults ---- */

    /** Public: concerns and specialities with their instant consult price. */
    async listConsultOptions() {
      return request<ConsultOptions>("/api/v1/consults/options");
    },

    async listMyConsults() {
      return request<{ results: ConsultListItem[] }>("/api/v1/consults");
    },

    /** Starts a consult; pay `checkout.payment.id` (null checkout = free, already queued). */
    async createConsult(input: {
      concernSlug?: string;
      specialitySlug?: string;
      familyMemberId?: string;
      symptoms?: string;
      idempotencyKey: string;
      /** Use the patient's care plan: no payment when covered. */
      useCarePlan?: boolean;
    } & CheckoutOffers) {
      return request<{
        consult: { id: string; status: ConsultStatus };
        checkout: {
          payment: { id: string; status: string; amountPaise: number };
          order: { orderId: string; publicKey: string | null; amountPaise: number; currency: string; provider: string };
        } | null;
      }>("/api/v1/consults", json("POST", input));
    },

    async getConsult(id: string) {
      return request<ConsultRoom>(`/api/v1/consults/${enc(id)}`);
    },

    async postConsultMessage(id: string, body: string) {
      return request<unknown>(`/api/v1/consults/${enc(id)}/messages`, json("POST", { body }));
    },

    /** FormData with a `file` field (JPG, PNG, WebP or PDF, up to 10 MB). */
    async uploadConsultAttachment(id: string, form: FormData) {
      return request<unknown>(`/api/v1/consults/${enc(id)}/attachments`, { method: "POST", body: form });
    },

    async cancelConsult(id: string) {
      return request<unknown>(`/api/v1/consults/${enc(id)}/cancel`, { method: "POST" });
    },

    /** Doctor: take a waiting consult (409 ALREADY_TAKEN if someone was faster). */
    async acceptConsult(id: string) {
      return request<{ id: string }>(`/api/v1/consults/${enc(id)}/accept`, { method: "POST" });
    },

    /** Doctor: upgrade to an audio or video call. */
    async startConsultCall(id: string, mode: "audio" | "video") {
      return request<{ appointmentId: string; joinUrl: string | null; roomId: string | null; accessToken: string | null }>(
        `/api/v1/consults/${enc(id)}/call`,
        json("POST", { mode }),
      );
    },

    /** Doctor: end with a summary and optional prescription items. */
    async endConsult(
      id: string,
      input: {
        summary: string;
        advice?: string;
        items?: Array<{ medicineName: string; dosage: string; frequency: string; duration: string; instructions?: string }>;
      },
    ) {
      return request<unknown>(`/api/v1/consults/${enc(id)}/end`, json("POST", input));
    },

    /** Doctor: settings, waiting queue, active and follow-up chats. */
    async getDoctorInstantQueue() {
      return request<DoctorInstantQueue>("/api/v1/doctors/me/instant-consults");
    },

    async updateDoctorInstantSettings(input: Partial<{
      enabled: boolean;
      onlineHours: number;
      startMin: number | null;
      endMin: number | null;
      minFeePaise: number | null;
      followUpFreeDays: number;
    }>) {
      return request<DoctorInstantSettings>("/api/v1/doctors/me/instant-consults/settings", json("PUT", input));
    },

    /* ---- Visit messages ---- */

    async getVisitThread(appointmentId: string) {
      return request<VisitThread>(`/api/v1/me/messages/${enc(appointmentId)}`);
    },

    async postVisitMessage(appointmentId: string, body: string) {
      return request<VisitThread>(`/api/v1/me/messages/${enc(appointmentId)}`, json("POST", { body }));
    },

    /** Doctor: visit threads with unread counts. */
    async listDoctorThreads() {
      return request<DoctorThread[]>("/api/v1/me/messages");
    },

    /* ---- Prescriptions & invoices ---- */

    /** Doctors get the prescriptions they wrote; patients get their own. */
    async listPrescriptions() {
      return request<{ results: PrescriptionDto[] }>("/api/v1/prescriptions");
    },

    async listInvoices() {
      return request<{ results: InvoiceDto[] }>("/api/v1/invoices");
    },

    /** Absolute URL of an invoice PDF (send the session cookie). */
    invoicePdfUrl(id: string) {
      return `${baseUrl}/api/v1/invoices/${enc(id)}/pdf`;
    },

    /* ---- Health record ---- */

    /** `member`: "all" (default), "self" or a family member id. */
    async getHealthRecord(member?: string) {
      return request<{
        records: HealthRecordItem[];
        usedBytes: number;
        quotaBytes: number;
        timeline: HealthTimelineItem[];
        vitals: VitalDto[];
      }>(`/api/v1/me/health-records${query({ member })}`);
    },

    /** Multipart: file, title, kind, recordDate, familyMemberId. */
    async uploadHealthRecord(form: FormData) {
      return request<HealthRecordItem>("/api/v1/me/health-records", { method: "POST", body: form });
    },

    async updateHealthRecord(id: string, patch: { title?: string; kind?: string; sharedWithDoctors?: boolean }) {
      return request<HealthRecordItem>(`/api/v1/me/health-records/${enc(id)}`, json("PATCH", patch));
    },

    async deleteHealthRecord(id: string) {
      return request<{ ok: true }>(`/api/v1/me/health-records/${enc(id)}`, { method: "DELETE" });
    },

    async addVital(input: {
      type: VitalType;
      value: number;
      value2?: number | null;
      context?: string | null;
      note?: string | null;
      familyMemberId?: string | null;
    }) {
      return request<VitalDto>("/api/v1/me/vitals", json("POST", input));
    },

    async deleteVital(id: string) {
      return request<{ ok: true }>(`/api/v1/me/vitals/${enc(id)}`, { method: "DELETE" });
    },

    /* ---- Medicine reminders ---- */

    async addReminder(input: { medicineName: string; dosage?: string | null; times: string[]; days?: number | null }) {
      return request<ReminderItem>("/api/v1/me/medicines", json("POST", input));
    },

    /** Adds a reminder for every line of a prescription. */
    async remindersFromPrescription(prescriptionId: string) {
      return request<{ created: number; skipped: number }>("/api/v1/me/medicines", json("POST", { prescriptionId }));
    },

    async updateReminder(id: string, patch: { active?: boolean; times?: string[] }) {
      return request<ReminderItem>(`/api/v1/me/medicines/${enc(id)}`, json("PATCH", patch));
    },

    async deleteReminder(id: string) {
      return request<{ ok: true }>(`/api/v1/me/medicines/${enc(id)}`, { method: "DELETE" });
    },

    /* ---- Account: privacy, notifications, ABHA ---- */

    async listPrivacyRequests() {
      return request<{ requests: PrivacyRequestDto[] }>("/api/v1/privacy/requests");
    },

    /** Address of a prepared data copy (JSON file). Signed-in owner only. */
    dataCopyUrl(id: string) {
      return `${baseUrl}/api/v1/privacy/requests/${encodeURIComponent(id)}/download`;
    },

    async requestDataExport() {
      return request<PrivacyRequestDto>("/api/v1/privacy/export", { method: "POST" });
    },

    async requestDataErasure() {
      return request<PrivacyRequestDto>("/api/v1/privacy/erasure", { method: "POST" });
    },

    /** Problems and body areas for the "find by problem" screen. */
    async listHealthConcerns() {
      return request<{ items: HealthConcernDto[] }>("/api/v1/health-concerns");
    },

    /** Signed-in doctor's profile details (education, experience, memberships, awards, FAQs). */
    async getMyProfileDetails() {
      return request<DoctorProfileDetails>("/api/v1/me/profile-details");
    },

    /** Replace the signed-in doctor's profile details; every list is replaced (up to 5 FAQs). */
    async updateMyProfileDetails(input: DoctorProfileDetails) {
      return request<DoctorProfileDetails>("/api/v1/me/profile-details", json("PUT", input));
    },

    async getNotificationPrefs() {
      return request<NotificationPrefs>("/api/v1/me/notification-preferences");
    },

    async updateNotificationPrefs(patch: Partial<NotificationPrefs>) {
      return request<NotificationPrefs>("/api/v1/me/notification-preferences", json("PUT", patch));
    },

    async getAbha() {
      return request<AbhaDto>("/api/v1/patients/me/abha");
    },

    async linkAbha(input: { abhaNumber?: string; abhaAddress?: string }) {
      return request<AbhaDto>("/api/v1/patients/me/abha", json("PUT", input));
    },

    async unlinkAbha() {
      return request<AbhaDto>("/api/v1/patients/me/abha", { method: "DELETE" });
    },

    /* ---- Doctor: day, breaks, schedule exceptions, reviews ---- */

    /** Day queue (with tokens and patients) for an IST date. */
    async listDoctorDayQueue(params: { date: string }) {
      return request<{ date?: string; results: QueueAppointmentDto[] }>(
        `/api/v1/doctors/me/appointments${query({ date: params.date })}`,
      );
    },

    /** `doctorProfileId` for a clinic acting on its doctor. */
    async getBreak(doctorProfileId?: string) {
      return request<{ doctorProfileId: string; break: BreakState | null }>(
        `/api/v1/me/break${query({ doctorProfileId })}`,
      );
    },

    async startBreak(input: { minutes: BreakMinutes | null; reason?: BreakReason | null; doctorProfileId?: string }) {
      return request<{ break: BreakState; notified: number; affected: Array<{ id: string; name: string; startsAt: string }> }>(
        "/api/v1/me/break",
        json("POST", input),
      );
    },

    async endBreak(doctorProfileId?: string) {
      return request<{ ended: boolean; notified: number }>(`/api/v1/me/break${query({ doctorProfileId })}`, {
        method: "DELETE",
      });
    },

    /** Current "running late" notice (minutes null when on time). */
    async getRunningLate() {
      return request<{ runningLate: { minutes: number | null; until: string | null } }>("/api/v1/me/doctor-day");
    },
    /** `minutes: null` clears "running late". */
    async setRunningLate(minutes: number | null) {
      return request<{ minutes: number | null; notified: number }>("/api/v1/me/doctor-day", json("POST", { action: "late", minutes }));
    },

    async quickBlock(preset: QuickBlockPreset, reason?: string) {
      return request<{ dates: string[]; affectedAppointments: number }>(
        "/api/v1/me/doctor-day",
        json("POST", { action: "block", preset, reason }),
      );
    },

    async listScheduleExceptions() {
      return request<{ exceptions: ScheduleExceptionDto[] }>("/api/v1/doctors/me/schedule-exceptions");
    },

    async saveScheduleException(input: {
      id?: string;
      date: string;
      isClosed: boolean;
      startMinute?: number | null;
      endMinute?: number | null;
      reason?: string | null;
    }) {
      return request<ScheduleExceptionDto>("/api/v1/doctors/me/schedule-exceptions", json("POST", input));
    },

    async deleteScheduleException(id: string) {
      return request<unknown>(`/api/v1/doctors/me/schedule-exceptions/${enc(id)}`, { method: "DELETE" });
    },

    /** Reviews of my doctor profile or my clinic. */
    async listOwnReviews(kind: "doctor" | "clinic") {
      return request<{ averageRating: number | null; count: number; unanswered: number; items: ProviderReviewDto[] }>(
        `/api/v1/me/reviews${query({ kind })}`,
      );
    },

    /** Empty text removes the reply. */
    async replyToReview(id: string, input: { kind: "doctor" | "clinic"; text: string }) {
      return request<unknown>(`/api/v1/me/reviews/${enc(id)}`, json("PUT", input));
    },

    /* ---- Clinic: front desk, roster, lab orders, registry ---- */

    async getFrontDesk() {
      return request<FrontDeskBoard>("/api/v1/clinics/me/front-desk");
    },

    async callNextToken(doctorProfileId: string) {
      return request<{ called: string | null; token: number | null; notifiedNext: boolean; finished: string | null }>(
        "/api/v1/clinics/me/front-desk/call",
        json("POST", { doctorProfileId }),
      );
    },

    async getRosterWeek(week?: string) {
      return request<RosterWeek>(`/api/v1/clinics/me/roster${query({ week })}`);
    },

    async saveShift(input: {
      id?: string;
      staffUserId: string;
      date: string;
      startMin: number;
      endMin: number;
      branchId?: string | null;
      note?: string | null;
    }) {
      return request<{ id: string }>("/api/v1/clinics/me/roster", json("POST", input));
    },

    async deleteShift(id: string) {
      return request<{ ok: true }>(`/api/v1/clinics/me/roster/${enc(id)}`, { method: "DELETE" });
    },

    /* ---- Engagement: programmes, referrals, year in review, care points ---- */

    async listMyPrograms() {
      return request<ProgramDto[]>("/api/v1/me/programs");
    },

    async listDoctorPrograms() {
      return request<ProgramDto[]>("/api/v1/doctors/me/programs");
    },

    async listMyReferrals() {
      return request<PatientReferralDto[]>("/api/v1/me/referrals");
    },

    async listDoctorReferrals() {
      return request<DoctorReferrals>("/api/v1/doctors/me/referrals");
    },

    async respondReferral(id: string, action: "accept" | "decline", note?: string) {
      return request<unknown>(`/api/v1/doctors/me/referrals/${enc(id)}`, json("POST", { action, note }));
    },

    async getYearReview(scope: "patient" | "doctor" | "clinic", year?: number) {
      const base = scope === "patient" ? "/api/v1/me" : scope === "doctor" ? "/api/v1/doctors/me" : "/api/v1/clinics/me";
      return request<YearReview>(`${base}/year${query({ y: year ? String(year) : undefined })}`);
    },

    async getCarePoints() {
      return request<CarePointsView>("/api/v1/me/points");
    },

    async redeemCarePoints() {
      return request<{ code: string; valuePaise: number }>("/api/v1/me/points/redeem", { method: "POST" });
    },

    /* ---- Practice tools: recall, no-shows, open slots (doctor or clinic) ---- */

    async getRecallList(scope: PracticeScope, reason?: string) {
      return request<RecallList>(`${practiceBase(scope)}/recall${query({ reason })}`);
    },

    async sendRecallReminder(scope: PracticeScope, appointmentId: string) {
      return request<{ sentAt: string }>(`${practiceBase(scope)}/recall`, json("POST", { appointmentId }));
    },

    async previewRecallCampaign(scope: PracticeScope, reason?: string | null) {
      return request<{ reach: number; skipped: number }>(
        `${practiceBase(scope)}/recall/campaigns${query({ preview: "1", reason: reason ?? undefined })}`,
      );
    },

    async listRecallCampaigns(scope: PracticeScope) {
      return request<RecallCampaignDto[]>(`${practiceBase(scope)}/recall/campaigns`);
    },

    async sendRecallCampaign(scope: PracticeScope, input: { reason: string | null; message: string }) {
      return request<{ sent: number; skipped: number }>(`${practiceBase(scope)}/recall/campaigns`, json("POST", input));
    },

    async getVisitsAtRisk(scope: PracticeScope) {
      return request<RiskVisit[]>(`${practiceBase(scope)}/no-show`);
    },

    async sendConfirmNudge(scope: PracticeScope, appointmentId: string) {
      return request<{ nudgedAt: string }>(`${practiceBase(scope)}/no-show`, json("POST", { appointmentId }));
    },

    async getOpenSlots(scope: PracticeScope) {
      return request<OpenSlotDay[]>(`${practiceBase(scope)}/open-slots`);
    },

    async offerOpenSlot(scope: PracticeScope, waitlistId: string, startsAt: string) {
      return request<unknown>(`${practiceBase(scope)}/open-slots`, json("POST", { waitlistId, startsAt }));
    },

    /* ---- Clinic: reorder list, attendance, day close ---- */

    async getReorderPlan() {
      return request<ReorderRow[]>("/api/v1/clinics/me/inventory/reorder");
    },

    async markInventoryOrdered(id: string, qty: number) {
      return request<unknown>(`/api/v1/clinics/me/inventory/${enc(id)}/order`, json("POST", { qty }));
    },

    async receiveInventory(id: string, qty: number) {
      return request<unknown>(`/api/v1/clinics/me/inventory/${enc(id)}`, json("PATCH", { delta: qty, reason: "received" }));
    },

    async getMyAttendance() {
      return request<MyAttendance>("/api/v1/clinics/me/attendance/me");
    },

    async checkInOut(action: "in" | "out") {
      return request<MyAttendance>("/api/v1/clinics/me/attendance/me", json("POST", { action }));
    },

    async listLabOrders() {
      return request<{ orders: LabOrderDto[] }>("/api/v1/clinics/me/lab-orders");
    },

    async listLabPatients() {
      return request<{ patients: LabPatient[] }>("/api/v1/clinics/me/lab-orders/patients");
    },

    async createLabOrder(input: {
      patientUserId: string;
      appointmentId?: string;
      tests: Array<{ code: string; name: string }>;
      notes?: string;
    }) {
      return request<LabOrderDto>("/api/v1/clinics/me/lab-orders", json("POST", input));
    },

    async updateLabOrderStatus(id: string, status: LabOrderStatus) {
      return request<{ id: string; status: LabOrderStatus }>(`/api/v1/clinics/me/lab-orders/${enc(id)}`, json("PATCH", { status }));
    },

    async getClinicRegistry(params: { q?: string; page?: number } = {}) {
      return request<ClinicRegistry>(`/api/v1/clinics/me/registry${query(params)}`);
    },

    async vaccinePlans() {
      return request<{ subjects: VaccineSubject[]; needDob: { key: string; name: string }[] }>("/api/v1/me/vaccines");
    },

    async markVaccine(input: { subjectKey: string; vaccineKey: string; givenOn: string | null }) {
      return request<{ subjects: VaccineSubject[] }>("/api/v1/me/vaccines", { method: "PUT", body: JSON.stringify(input) });
    },

    /* ---- Plan D: diary, goals, emergency card ---- */

    async getDiary() {
      return request<DiaryView>("/api/v1/me/diary");
    },

    async saveDiary(input: DiaryInput) {
      return request<{ entry: DiaryEntry; redFlag: boolean }>("/api/v1/me/diary", json("PUT", input));
    },

    async setDiaryShared(shared: boolean) {
      return request<{ shared: boolean }>("/api/v1/me/diary/settings", json("PUT", { shared }));
    },

    async getGoals() {
      return request<GoalsView>("/api/v1/me/goals?activity=1");
    },

    /** Health tracker. Answers 404 while an admin keeps it switched off. */
    async getActivity(input: { days?: 7 | 30 | 90; member?: string | null } = {}) {
      const q = new URLSearchParams({ days: String(input.days ?? 7), ...(input.member ? { member: input.member } : {}) });
      return request<ActivityView>(`/api/v1/me/activity?${q.toString()}`);
    },

    async saveActivityDay(input: {
      date: string;
      steps?: string;
      distanceKm?: string;
      calories?: string;
      member?: string | null;
    }) {
      return request<{ ok: true }>("/api/v1/me/activity", json("PUT", input));
    },

    async addWorkout(input: { date: string; kind: string; minutes: number; effort: number; member?: string | null }) {
      return request<{ id: string }>("/api/v1/me/activity/sessions", json("POST", input));
    },

    async shareActivity(doctorId: string, share: boolean) {
      return request<{ sharing: boolean }>("/api/v1/me/activity/doctors", json("PUT", { doctorId, share }));
    },

    async dropActivityTarget(doctorId: string) {
      return request<{ ok: true }>(`/api/v1/me/activity/doctors?doctor=${encodeURIComponent(doctorId)}`, json("DELETE"));
    },

    async getPhoneHealth() {
      return request<PhoneHealthView>("/api/v1/me/activity/phone");
    },

    async connectPhoneHealth(input: { platform: string; deviceId: string; kinds: PhoneKind[] }) {
      return request<NonNullable<PhoneHealthView["link"]>>("/api/v1/me/activity/phone", json("PUT", input));
    },

    /** With `data`, also deletes everything the phone sent. */
    async disconnectPhoneHealth(data: boolean) {
      return request<{ ok: true }>(`/api/v1/me/activity/phone${data ? "?data=1" : ""}`, json("DELETE"));
    },

    async syncPhoneHealth(input: { deviceId: string; days: PhoneDay[] }) {
      return request<{ days: number }>("/api/v1/me/activity/sync", json("POST", input));
    },

    async deleteWorkout(id: string) {
      return request<{ ok: true }>(`/api/v1/me/activity/sessions/${enc(id)}`, json("DELETE"));
    },

    async createGoal(input: { kind: GoalKind; target: number; target2?: number | null; current?: number | null }) {
      return request<{ id: string }>("/api/v1/me/goals", json("POST", input));
    },

    async endGoal(id: string) {
      return request<{ ok: true }>(`/api/v1/me/goals/${enc(id)}`, json("DELETE"));
    },

    async getEmergencyCards() {
      return request<{ people: EmergencyPerson[] }>("/api/v1/me/emergency-cards");
    },

    /* ---- Plan D: after the visit ---- */

    async answerFeelingNote(id: string, note: string) {
      return request<{ ok: true }>(`/api/v1/me/visits/${enc(id)}`, json("POST", { feeling: "worse", note }));
    },

    async visitQuestions(id: string) {
      return request<VisitQuestion[]>(`/api/v1/me/visits/${enc(id)}/questions`);
    },

    async addVisitQuestion(id: string, text: string) {
      return request<VisitQuestion>(`/api/v1/me/visits/${enc(id)}/questions`, json("POST", { text }));
    },

    async setVisitQuestionDone(questionId: string, done: boolean) {
      return request<unknown>(`/api/v1/me/visit-questions/${enc(questionId)}`, json("PATCH", { done }));
    },

    async deleteVisitQuestion(questionId: string) {
      return request<unknown>(`/api/v1/me/visit-questions/${enc(questionId)}`, json("DELETE"));
    },

    async visitThanks(id: string) {
      return request<{ note: ThankYouNote | null }>(`/api/v1/me/visits/${enc(id)}/thanks`);
    },

    async sendVisitThanks(id: string, input: { body: string; publicOk: boolean; showName: boolean }) {
      return request<ThankYouNote>(`/api/v1/me/visits/${enc(id)}/thanks`, json("POST", input));
    },

    /* ---- Plan D: doctor tools ---- */

    /** Your patients, upcoming visits first. */
    async listMyPatients() {
      return request<DoctorPatients>("/api/v1/doctors/me/patients");
    },

    async getMyPatient(key: string) {
      return request<DoctorPatientFile>(`/api/v1/doctors/me/patients/${enc(key)}`);
    },

    async getPatientProgress(key: string) {
      return request<PatientProgressView>(`/api/v1/doctors/me/patients/${enc(key)}/progress`);
    },

    async getPatientActivity(key: string) {
      return request<{ activity: PatientActivityView | null }>(`/api/v1/doctors/me/patients/${enc(key)}/activity`);
    },

    /** Both numbers empty takes the target away. */
    async setPatientActivityTarget(key: string, input: { steps: string; active: string; note: string }) {
      return request<{ target: PatientActivityTarget | null }>(`/api/v1/doctors/me/patients/${enc(key)}/activity`, json("PUT", input));
    },

    async getPatientBook(key: string) {
      return request<PatientBookView>(`/api/v1/doctors/me/patients/${enc(key)}/book`);
    },

    async savePatientBook(key: string, input: { tags?: string[]; note?: string }) {
      return request<unknown>(`/api/v1/doctors/me/patients/${enc(key)}/book`, json("PUT", input));
    },

    /** Summaries to read before each visit of the day. */
    async getDoctorPrep(day: "today" | "tomorrow") {
      return request<{ date: string; briefs: VisitBriefView[] }>(`/api/v1/doctors/me/prep${query({ day })}`);
    },

    async getVisitBrief(appointmentId: string) {
      return request<VisitBriefView>(`/api/v1/doctors/me/visit-brief${query({ appointmentId })}`);
    },

    /** Every certificate you have issued, newest first. */
    async listMyCertificates() {
      return request<DoctorCertificateView[]>("/api/v1/doctors/me/certificates");
    },

    async listVisitCertificates(appointmentId: string) {
      return request<CertificateView[]>(`/api/v1/doctors/me/certificates${query({ appointmentId })}`);
    },

    async issueCertificate(input: CertificateInput) {
      return request<CertificateView>("/api/v1/doctors/me/certificates", json("POST", input));
    },

    async withdrawCertificate(id: string) {
      return request<unknown>(`/api/v1/doctors/me/certificates/${enc(id)}`, { method: "DELETE" });
    },

    certificatePdfUrl(id: string) {
      return `${baseUrl}/api/v1/certificates/${enc(id)}/pdf`;
    },

    async listDoctorOpinions() {
      return request<{ items: DoctorOpinionView[] }>("/api/v1/doctors/me/opinions");
    },

    async getDoctorOpinion(id: string) {
      return request<DoctorOpinionView>(`/api/v1/doctors/me/opinions/${enc(id)}`);
    },

    async answerOpinion(id: string, input: { answer: string; suggestVisit: boolean }) {
      return request<DoctorOpinionView>(`/api/v1/doctors/me/opinions/${enc(id)}/answer`, json("POST", input));
    },

    /** The patient is refunded in full. */
    async declineOpinion(id: string, reason: string) {
      return request<DoctorOpinionView>(`/api/v1/doctors/me/opinions/${enc(id)}/decline`, json("POST", { reason }));
    },

    async getOpinionSettings() {
      return request<OpinionSettingsView>("/api/v1/doctors/me/opinions/settings");
    },

    /** Null stops offering second opinions. */
    async setOpinionFee(feePaise: number | null) {
      return request<OpinionSettingsView>("/api/v1/doctors/me/opinions/settings", json("PUT", { feePaise }));
    },

    async morningBrief() {
      return request<MorningBrief>("/api/v1/doctors/me/morning-brief");
    },

    async setMorningBrief(enabled: boolean) {
      return request<{ enabled: boolean }>("/api/v1/doctors/me/morning-brief", json("PATCH", { enabled }));
    },

    async quickReplies() {
      return request<{ replies: QuickReply[]; starters: Array<{ title: string; body: string }> }>("/api/v1/doctors/me/quick-replies");
    },

    async createQuickReply(input: { title: string; body: string }) {
      return request<QuickReply>("/api/v1/doctors/me/quick-replies", json("POST", input));
    },

    async deleteQuickReply(id: string) {
      return request<unknown>(`/api/v1/doctors/me/quick-replies/${enc(id)}`, json("DELETE"));
    },

    async recordQuickReplyUse(id: string) {
      return request<unknown>(`/api/v1/doctors/me/quick-replies/${enc(id)}/use`, json("POST"));
    },

    /* ---- Plan E: between visits ---- */

    /** Patient: reports sent to a doctor for a look, and doctors who can be asked. */
    async myReportReviews() {
      return request<MyReportReviews>("/api/v1/me/report-reviews");
    },

    async askReportReview(input: { recordId: string; doctorProfileId: string; question?: string | null }) {
      return request<unknown>("/api/v1/me/report-reviews", json("POST", input));
    },

    async withdrawReportReview(id: string) {
      return request<unknown>(`/api/v1/me/report-reviews/${enc(id)}`, json("DELETE"));
    },

    /** Doctor: reports waiting for a look (oldest first) and the last answered. */
    async doctorReportReviews() {
      return request<DoctorReportReviews>("/api/v1/doctors/me/report-reviews");
    },

    async answerReportReview(id: string, input: { verdict: string; reply?: string | null }) {
      return request<unknown>(`/api/v1/doctors/me/report-reviews/${enc(id)}`, json("POST", input));
    },

    /** A photo in the after-visit thread: multipart `file` plus optional `body`. */
    async postVisitPhoto(appointmentId: string, form: FormData) {
      return request<VisitThread>(`/api/v1/me/messages/${enc(appointmentId)}/photos`, { method: "POST", body: form });
    },

    /** Medicines kept at home, expired and expiring first. */
    async medicineCabinet() {
      return request<MedicineCabinet>("/api/v1/me/medicine-cabinet");
    },

    async addCabinetItem(input: {
      name: string;
      strength?: string | null;
      form?: string | null;
      quantity?: string | null;
      /** "yyyy-mm" (month on the strip) or "yyyy-mm-dd". */
      expiresOn?: string | null;
      note?: string | null;
    }) {
      return request<MedicineCabinet>("/api/v1/me/medicine-cabinet", json("POST", input));
    },

    async removeCabinetItem(id: string) {
      return request<MedicineCabinet>(`/api/v1/me/medicine-cabinet/${enc(id)}`, json("DELETE"));
    },

    async removeExpiredCabinetItems() {
      return request<MedicineCabinet>("/api/v1/me/medicine-cabinet/expired", json("DELETE"));
    },

    /** Health and medicine-list share links. */
    async listShareLinks() {
      return request<{ results: ShareLinkItem[] }>("/api/v1/me/share-links");
    },

    async createShareLink(input: { member: string; expiry: "24h" | "3d" | "7d" | "30d"; kind?: "health" | "medicines"; label?: string | null }) {
      return request<{ token: string; link: ShareLinkItem }>("/api/v1/me/share-links", json("POST", input));
    },

    async revokeShareLink(id: string) {
      return request<unknown>(`/api/v1/me/share-links/${enc(id)}`, json("DELETE"));
    },

    /** Public page for a share token. */
    shareLinkUrl(kind: "health" | "medicines", token: string) {
      return `${baseUrl}/share/${kind}/${enc(token)}`;
    },

    /* ---- Plan F: care for every stage of life ---- */

    /** Children under 18 with a date of birth, and members who still need one. */
    async listChildren() {
      return request<ChildList>("/api/v1/me/children");
    },

    async childHealth(id: string) {
      return request<ChildHealth>(`/api/v1/me/children/${enc(id)}`);
    },

    async setChildSex(id: string, sex: ChildSex) {
      return request<ChildHealth>(`/api/v1/me/children/${enc(id)}`, json("PATCH", { sex }));
    },

    /** A home reading. `measuredOn` is YYYY-MM-DD; give at least one of the values. */
    async addGrowthMeasurement(
      id: string,
      input: { measuredOn: string; weightKg?: number | null; heightCm?: number | null; headCm?: number | null },
    ) {
      return request<ChildHealth>(`/api/v1/me/children/${enc(id)}/growth`, json("POST", input));
    },

    async deleteGrowthMeasurement(id: string, measurementId: string) {
      return request<ChildHealth>(`/api/v1/me/children/${enc(id)}/growth/${enc(measurementId)}`, json("DELETE"));
    },

    async setMilestone(id: string, milestoneKey: string, checked: boolean) {
      return request<ChildHealth>(`/api/v1/me/children/${enc(id)}/milestones`, json("PUT", { milestoneKey, checked }));
    },

    /** Pregnancies the account follows, and who one can be started for. */
    async pregnancies() {
      return request<PregnancyList>("/api/v1/me/pregnancy");
    },

    /** From the last period (`lmpDate`) or the due date (`dueDate`), YYYY-MM-DD. `member` is "self" or a family member id. */
    async startPregnancy(input: { member?: string; lmpDate?: string; dueDate?: string }) {
      return request<PregnancyList>("/api/v1/me/pregnancy", json("POST", input));
    },

    async updatePregnancy(id: string, input: { dueDate: string } | { outcome: "born" | "ended" }) {
      return request<PregnancyList>(`/api/v1/me/pregnancy/${enc(id)}`, json("PATCH", input));
    },

    async setPregnancyItem(id: string, itemKey: string, done: boolean) {
      return request<PregnancyList>(`/api/v1/me/pregnancy/${enc(id)}/items`, json("PUT", { itemKey, done }));
    },

    async addKickCount(id: string, input: { kicks: number; minutes: number }) {
      return request<PregnancyList>(`/api/v1/me/pregnancy/${enc(id)}/kicks`, json("POST", input));
    },

    /** Own periods, averages and predictions (private unless shared). */
    async cycle() {
      return request<CycleView>("/api/v1/me/cycle");
    },

    async setCycleSharing(shareWithDoctors: boolean) {
      return request<CycleView>("/api/v1/me/cycle", json("PATCH", { shareWithDoctors }));
    },

    async logPeriod(input: { startOn: string; endOn?: string | null; flow?: string | null; symptoms?: string[]; note?: string | null }) {
      return request<CycleView>("/api/v1/me/cycle/periods", json("POST", input));
    },

    async editPeriod(id: string, input: { startOn?: string; endOn?: string | null; flow?: string | null; symptoms?: string[]; note?: string | null }) {
      return request<CycleView>(`/api/v1/me/cycle/periods/${enc(id)}`, json("PATCH", input));
    },

    async removePeriod(id: string) {
      return request<CycleView>(`/api/v1/me/cycle/periods/${enc(id)}`, json("DELETE"));
    },

    /** Leaflets doctors gave at the account's visits (self and family). */
    async myHandouts(appointmentId?: string) {
      return request<{ handouts: HandoutItem[] }>(
        `/api/v1/me/handouts${appointmentId ? `?appointmentId=${enc(appointmentId)}` : ""}`,
      );
    },

    /** One leaflet as blocks; the first open marks it read. */
    async handout(id: string) {
      return request<HandoutDetail>(`/api/v1/me/handouts/${enc(id)}`);
    },

    async doctorOutcomes(days: 30 | 90 | 180 = 90) {
      return request<DoctorOutcomes>(`/api/v1/doctors/me/outcomes?days=${days}`);
    },

    async markFeelingSeen(appointmentId: string, seen: boolean) {
      return request<{ seen: boolean }>(`/api/v1/doctors/me/outcomes/${enc(appointmentId)}`, json("PATCH", { seen }));
    },

    async doctorThankYous() {
      return request<DoctorThankYous>("/api/v1/doctors/me/thank-you-notes");
    },

    async setShowThankYous(enabled: boolean) {
      return request<{ enabled: boolean }>("/api/v1/doctors/me/thank-you-notes", json("PATCH", { enabled }));
    },

    async setThankYouHidden(id: string, hidden: boolean) {
      return request<{ hidden: boolean }>(`/api/v1/doctors/me/thank-you-notes/${enc(id)}`, json("PATCH", { hidden }));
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

export type ChangeBlock = "state" | "policy" | "cutoff" | "limit" | null;

export type VisitChangeInfo = {
  policy: {
    patientCanCancel: boolean;
    patientCanReschedule: boolean;
    changeCutoffHours: number;
    maxReschedules: number;
    fullRefundHours: number;
    lateRefundPercent: number;
    paymentMode: string;
    source: "doctor" | "clinic";
  };
  options: {
    canCancel: boolean;
    canReschedule: boolean;
    cancelBlock: ChangeBlock;
    rescheduleBlock: ChangeBlock;
    /** Percent of the amount paid that a cancel now would refund. */
    refundPercent: number;
    refundPaise: number;
    paidPaise: number;
    fullRefundUntil: string | null;
    changesCloseAt: string;
    freeChange: boolean;
    reschedulesLeft: number;
  };
};

/** Same codes as CANCEL_REASONS in business-logic. */
export const CANCEL_REASON_LABELS = {
  patient_asked: "Change of plans",
  emergency: "Medical emergency",
  other: "Other",
} as const;
export type CancelReasonCode =
  | "doctor_unavailable"
  | "emergency"
  | "clinic_closed"
  | "patient_asked"
  | "other";

export type IntakeInput = {
  symptoms?: string | null;
  sinceWhen?: string | null;
  allergies?: string | null;
  currentMedicines?: string | null;
  notes?: string | null;
};

export type PrescriptionItemDto = {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string | null;
  genericName?: string | null;
  form?: string | null;
  route?: string | null;
  timing?: string | null;
  quantity?: string | null;
  sortOrder: number;
};

export type VisitSummary = {
  id: string;
  status: string;
  startsAt: string;
  patientName: string | null;
  place: { name: string; city: string } | null;
  doctor: { slug: string; name: string; speciality: string | null };
  note: {
    chiefComplaint: string | null;
    assessment: string | null;
    plan: string | null;
    vitals: Record<string, string | number> | null;
  } | null;
  prescription: { id: string; notes: string | null; items: PrescriptionItemDto[] } | null;
  remindersOn: boolean;
  followUp: { dueDate: string; note: string | null } | null;
  reviewed: boolean;
  feeling: string | null;
  /** What the patient wrote when they felt worse. */
  feelingNote?: string | null;
  /** "In short": the visit in plain words (completed visits only). */
  plain?: PlainVisitSummary | null;
  /** Plan E3: prescribed medicines already in the home cabinet, keyed by the prescribed name. */
  atHome?: Record<string, AtHomeMatch>;
};

export type PlainVisitSummary = {
  why: string | null;
  found: string | null;
  todo: string[];
  watchFor: string | null;
  empty: boolean;
};

export type ReviewableVisit = {
  id: string;
  startsAt: string;
  doctor: { id: string; slug: string; displayName: string | null } | null;
  clinic: { id: string; name: string; slug?: string } | null;
  canReviewDoctor: boolean;
  canReviewClinic: boolean;
};

export type VisitThread = {
  appointmentId: string;
  role: "patient" | "doctor";
  doctorName: string;
  patientName: string;
  visitAt: string;
  enabled: boolean;
  hours: string | null;
  windowEndsAt: string;
  canWrite: boolean;
  reason: string | null;
  remaining: number;
  messages: Array<{ id: string; fromDoctor: boolean; body: string; at: string; read: boolean; photoUrl?: string | null }>;
};

export type DoctorThread = {
  appointmentId: string;
  patient: string;
  visitAt: string;
  last: { body: string; fromDoctor: boolean; at: string } | null;
  unread: number;
};

export type PrescriptionDto = {
  id: string;
  appointmentId: string;
  notes: string | null;
  diagnosis?: string | null;
  advice?: string | null;
  testsAdvised?: string | null;
  followUpDate?: string | null;
  /** e.g. RX-2026-000123, set once signed. */
  rxNumber?: string | null;
  /** "/rx/<code>": public verify page to share with a pharmacy. */
  verifyPath?: string | null;
  version?: number;
  signedAt?: string | null;
  /** Signed PDF on the clinic's or doctor's letterhead (needs the signed-in session). */
  pdfUrl?: string;
  createdAt: string;
  doctor: { id?: string; slug?: string; displayName?: string | null } | null;
  appointment: { id: string; startsAt: string; status: string; modality: string };
  items: PrescriptionItemDto[];
};

export type InvoiceDto = {
  id: string;
  invoiceNumber: string;
  amountPaise: number;
  taxPaise: number;
  currency: string;
  status: string;
  billingName: string | null;
  pdfAvailable: boolean;
  issuedAt: string;
  payment: {
    id: string;
    purpose: string;
    status: string;
    appointmentId: string | null;
    subscriptionId: string | null;
    paidAt: string | null;
  };
  lines: Array<{ id: string; kind: string; description: string; quantity: number; amountPaise: number }>;
};

export const HEALTH_RECORD_KINDS = ["lab_report", "scan", "prescription", "bill", "discharge", "other"] as const;
export type HealthRecordKind = (typeof HEALTH_RECORD_KINDS)[number];

export type HealthTimelineItem = {
  id: string;
  at: string;
  type: "visit" | "prescription" | "record" | "lab";
  title: string;
  subtitle: string | null;
  href: string | null;
  familyMemberId: string | null;
};

export const VITAL_SPECS = {
  bp: { label: "Blood pressure", unit: "mmHg", min: 40, max: 260 },
  sugar: { label: "Blood sugar", unit: "mg/dL", min: 20, max: 700 },
  weight: { label: "Weight", unit: "kg", min: 1, max: 350 },
  pulse: { label: "Pulse", unit: "bpm", min: 20, max: 250 },
  temp: { label: "Temperature", unit: "°F", min: 90, max: 110 },
  spo2: { label: "Oxygen (SpO2)", unit: "%", min: 50, max: 100 },
} as const;
export type VitalType = keyof typeof VITAL_SPECS;

export type VitalDto = {
  id: string;
  type: VitalType;
  value: number;
  value2: number | null;
  context: string | null;
  note: string | null;
  takenAt: string;
  familyMemberId: string | null;
};

export type ReminderItem = {
  id: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  times: string[];
  startDate: string;
  endDate: string | null;
  active: boolean;
  daysLeft: number | null;
};

export type PrivacyRequestDto = {
  id: string;
  type: "EXPORT" | "ERASURE" | (string & {});
  status: string;
  completedAt?: string | null;
  /** Until when a data copy can be downloaded; null: nothing to download. */
  availableUntil?: string | null;
  /** Why a declined request was declined. */
  declineReason?: string | null;
  createdAt: string;
};

export type NotificationPrefs = {
  email: boolean;
  sms: boolean;
  push: boolean;
  whatsapp: boolean;
  announcements: boolean;
  /** IST minutes from midnight; both null = no quiet hours. */
  quietStartMin: number | null;
  quietEndMin: number | null;
};

export type AbhaDto = {
  abhaNumber: string | null;
  abhaAddress: string | null;
  abhaLinkedAt: string | null;
  abhaVerified: boolean;
};

export const BREAK_MINUTES = [10, 15, 30, 45, 60] as const;
export type BreakMinutes = (typeof BREAK_MINUTES)[number];
export const BREAK_REASON_LABELS = {
  emergency: "Emergency",
  ward: "Called to ward / OT",
  personal: "Personal",
  lunch: "Lunch / tea",
} as const;
export type BreakReason = keyof typeof BREAK_REASON_LABELS;
export type BreakState = {
  startedAt: string;
  /** null = until the doctor is back. */
  until: string | null;
  reason: BreakReason | null;
  reasonLabel: string | null;
};

export const RUNNING_LATE_CHOICES = [15, 30, 45, 60, 90] as const;
export type QuickBlockPreset = "rest_of_today" | "today" | "tomorrow" | "next_7_days";

export type ScheduleExceptionDto = {
  id: string;
  doctorProfileId: string;
  practiceLocationId: string | null;
  associationId: string | null;
  /** YYYY-MM-DD */
  date: string;
  isClosed: boolean;
  startMinute: number | null;
  endMinute: number | null;
  reason: string | null;
};

export type ProviderReviewDto = {
  id: string;
  kind: "doctor" | "clinic";
  rating: number;
  comment: string | null;
  patientName: string;
  createdAt: string;
  hidden: boolean;
  replyText: string | null;
  repliedAt: string | null;
};

export type FrontDeskRow = {
  id: string;
  status: string;
  token: number | null;
  startsAt: string;
  name: string;
  phone: string | null;
  walkIn: boolean;
  checkedInForm: boolean;
  branch: string | null;
  late: boolean;
};

export type FrontDeskBoard = {
  clinic: { name: string; slug: string };
  doctors: Array<{
    doctor: { id: string; slug: string; name: string; runningLateMin: number | null; onBreak: BreakState | null };
    current: FrontDeskRow | null;
    waiting: FrontDeskRow[];
    booked: FrontDeskRow[];
    done: number;
    noShow: number;
    waitMin: number;
  }>;
  totals: { waiting: number; inConsult: number; booked: number; done: number; noShow: number };
  lobby: Array<{ name: string; href: string }>;
  onDuty: Array<{ name: string; startMin: number; endMin: number; branch: string | null } & Record<string, unknown>>;
  at: string;
};

export type RosterWeek = {
  clinic: { name: string };
  canEdit: boolean;
  weekStart: string;
  prevWeek: string;
  nextWeek: string;
  today: string;
  days: string[];
  staff: Array<{ userId: string; name: string; role: string }>;
  branches: Array<{ id: string; name: string }>;
  counters: Array<{ id: string; name: string; branchId: string | null }>;
  shifts: Array<{
    id: string;
    userId: string;
    date: string;
    startMin: number;
    endMin: number;
    branchId: string | null;
    counterId: string | null;
    note: string | null;
  }>;
};

export const LAB_ORDER_STATUSES = [
  "ORDERED",
  "SAMPLE_COLLECTED",
  "IN_PROGRESS",
  "RESULT_READY",
  "COMPLETED",
  "CANCELLED",
] as const;
export type LabOrderStatus = (typeof LAB_ORDER_STATUSES)[number];

export type LabOrderDto = {
  id: string;
  status: LabOrderStatus;
  patientUserId: string;
  appointmentId: string | null;
  tests: unknown;
  notes: string | null;
  createdAt: string;
};

export type LabPatient = {
  userId: string;
  appointmentId: string;
  name: string;
  phone: string | null;
  lastVisit: string;
};

export type ClinicRegistry = {
  clinic: { name: string };
  canMerge: boolean;
  total: number;
  matched: number;
  page: number;
  pages: number;
  patients: Array<{
    key: string;
    name: string;
    phone: string | null;
    dob: string | null;
    visits: number;
    noShows: number;
    upcoming: number;
    lastVisit: string | null;
    firstVisit: string | null;
    doctors: string[];
    branches: string[];
    merged: number;
  }>;
};

export type HealthConcernDto = {
  slug: string;
  name: string;
  hindiName: string | null;
  kind: "PROBLEM" | "BODY_AREA";
  icon: string | null;
  speciality: { slug: string; name: string };
};

export type DoctorProfileDetails = {
  educations: Array<{ degree: string; institution: string; startYear: number | null; endYear: number | null }>;
  experiences: Array<{
    role: string;
    organisation: string;
    city: string | null;
    startYear: number;
    /** Null means "present". */
    endYear: number | null;
  }>;
  memberships: string[];
  awards: Array<{ title: string; awardedBy: string | null; year: number | null }>;
  faqs: Array<{ question: string; answer: string }>;
};

export type ApiClient = ReturnType<typeof createApiClient>;

export type ConsultStatus = "PENDING_PAYMENT" | "QUEUED" | "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELLED";

export type ConsultOption = {
  kind: "concern" | "speciality";
  slug: string;
  name: string;
  hindiName: string | null;
  icon: string | null;
  speciality: { slug: string; name: string };
  feePaise: number;
  doctorsOnline: number;
};

export type ConsultOptions = {
  enabled: boolean;
  acceptTimeoutMin: number;
  doctorsOnline: number;
  options: ConsultOption[];
};

export type ConsultListItem = {
  id: string;
  status: ConsultStatus;
  topic: string;
  feePaise: number;
  /** Paid from the patient's care plan (no charge). */
  coveredByPlan?: boolean;
  doctorName: string | null;
  createdAt: string;
  endedAt: string | null;
  followUpOpen: boolean;
  unread: number;
};

export type ConsultMessage = {
  id: string;
  kind: "text" | "file" | "system";
  fromDoctor: boolean;
  body: string | null;
  file: { name: string; contentType: string; sizeBytes: number; url: string } | null;
  read: boolean;
  at: string;
};

export type ConsultRoom = {
  id: string;
  role: "patient" | "doctor" | "admin";
  status: ConsultStatus;
  topic: string;
  speciality: { name: string; slug: string };
  symptoms: string | null;
  feePaise: number;
  patientName: string | null;
  forFamily: { name: string; relationship: string } | null;
  doctor: { slug: string; name: string; yearsExperience: number | null; photoUrl: string | null } | null;
  queuedAt: string | null;
  expiresAt: string | null;
  acceptedAt: string | null;
  endedAt: string | null;
  followUpUntil: string | null;
  followUpOpen: boolean;
  summary: string | null;
  cancelReason: string | null;
  appointmentId: string | null;
  call: { active: boolean } | null;
  prescription: {
    id: string;
    notes: string | null;
    items: Array<{ medicineName: string; dosage: string; frequency: string; duration: string; instructions: string | null }>;
  } | null;
  payment: { id: string; status: string; refundedPaise: number } | null;
  canWrite: boolean;
  writeReason: string | null;
  canCancel: boolean;
  canEnd: boolean;
  messages: ConsultMessage[];
};

export type DoctorInstantSettings = {
  enabled: boolean;
  online: boolean;
  onlineUntil: string | null;
  startMin: number | null;
  endMin: number | null;
  minFeePaise: number | null;
  followUpFreeDays: number;
  approved: boolean;
  specialities: string[];
};

export type DoctorInstantItem = {
  id: string;
  status: ConsultStatus;
  topic: string;
  speciality: string;
  symptoms: string | null;
  feePaise: number;
  doctorSharePaise: number;
  patientName: string;
  forFamily: boolean;
  queuedAt: string | null;
  expiresAt: string | null;
  acceptedAt: string | null;
  endedAt: string | null;
  followUpUntil: string | null;
  lastMessage: { body: string; fromDoctor: boolean; at: string } | null;
  unread: number;
};

export type DoctorInstantQueue = {
  settings: DoctorInstantSettings;
  queue: DoctorInstantItem[];
  active: DoctorInstantItem[];
  followUps: DoctorInstantItem[];
};

/* ---- Lab tests ---- */

export type LabMode = "HOME" | "LAB_VISIT";

export type LabStatus = "PENDING_PAYMENT" | "BOOKED" | "SAMPLE_COLLECTED" | "PROCESSING" | "REPORT_READY" | "COMPLETED" | "CANCELLED";

export type LabTestCard = {
  id: string;
  slug: string;
  kind: "TEST" | "PACKAGE";
  name: string;
  description: string | null;
  pricePaise: number;
  turnaroundHours: number;
  sampleType: string;
  homeCollection: boolean;
  preparation: string | null;
  includes: string[];
  lab: { slug: string; name: string; city: string | null };
};

export type LabCatalogue = {
  enabled: boolean;
  results: LabTestCard[];
  total: number;
  concern: { slug: string; name: string } | null;
};

export type TestGuideCard = {
  slug: string;
  name: string;
  aka: string[];
  group: string;
  groupLabel: string;
  sample: string;
  measures: string;
  reviewed: boolean;
};

export type TestGuideList = { tests: TestGuideCard[]; groups: { key: string; label: string; count: number }[] };

export type TestGuidePage = Omit<TestGuideCard, "reviewed"> & {
  prepare: string;
  why: string[];
  ranges: { who: string; value: string }[];
  high: string[];
  low: string[];
  /** The result is positive or negative: `high` means positive and `low` negative. */
  yesNo?: boolean;
  seeDoctor: string;
  sources: string[];
  review: { doctor: string; slug: string; reviewedAt: string } | null;
  specialityInfo: { slug: string; name: string } | null;
  bookingSearch: string | null;
  trackable: boolean;
  related: TestGuideCard[];
  updatedAt: string | null;
};

export type LabFilters = {
  concerns: Array<{ slug: string; name: string; hindiName: string | null; icon: string | null; count: number }>;
  cities: string[];
};

export type LabSlot = { windowId: string; start: string; end: string; left: number };

export type LabBooking = {
  id: string;
  status: LabStatus;
  mode: LabMode;
  slotStart: string;
  slotEnd: string;
  lab: { name: string; slug: string; phone: string | null; address: string | null };
  patient: { id: string; name: string | null; phone: string | null };
  items: Array<{ id: string; labTestId: string | null; name: string; kind: string; pricePaise: number }>;
  itemsPaise: number;
  collectionFeePaise: number;
  discountPaise: number;
  creditPaise: number;
  totalPaise: number;
  couponCode: string | null;
  addressLine: string | null;
  pincode: string | null;
  notes: string | null;
  reportRecordId: string | null;
  cancelReason: string | null;
  cancelledBy: string | null;
  payment: { id: string; status: string } | null;
  paidPaise: number;
  refundedPaise: number;
  canCancel: boolean;
  cancelRefundPercent: number;
  cancelRefundPaise: number;
  history: Array<{ status: LabStatus; at: string; note: string | null }>;
  createdAt: string;
};

export type LabSuggestion = {
  token: string;
  doctorName: string;
  lab: { name: string; slug: string };
  note: string | null;
  familyMemberId: string | null;
  testIds: string[];
  unavailable: number;
  bookingId: string | null;
};

export type LabCheckout = {
  payment: { id: string; status: string; amountPaise: number };
  order: { orderId: string | null; publicKey: string | null; amountPaise: number; currency: string; provider: string };
};

/* ---- Wellness reminders ---- */

export type WellnessSettings = {
  waterOn: boolean;
  waterEveryMin: number;
  moveOn: boolean;
  moveEveryMin: number;
  dayStartMin: number;
  dayEndMin: number;
  checkupOn: boolean;
  checkupEveryMonths: number;
  quietStartMin: number | null;
  quietEndMin: number | null;
};

export type WellnessReminders = {
  enabled: boolean;
  settings: WellnessSettings;
  lastVisitAt: string | null;
  checkupDue: string | null;
};

/* ---- Engagement and practice tools ---- */

export type PracticeScope = "doctor" | "clinic";
function practiceBase(scope: PracticeScope) {
  return scope === "doctor" ? "/api/v1/doctors/me" : "/api/v1/clinics/me";
}

export type ProgramMetric = {
  metric: string;
  label: string;
  target: string;
  readings: number;
  inTarget: number;
  inTargetPct: number | null;
  last: { at: string; text: string; ok: boolean | null } | null;
  points: number[];
};

export type ProgramDto = {
  id: string;
  kind: string;
  label: string;
  logs: string;
  logEveryDays: number;
  note: string | null;
  startDate: string;
  doctorName: string;
  patientName: string;
  familyMemberId: string | null;
  metrics: ProgramMetric[];
  lastLoggedAt: string | null;
  due: boolean;
  status: "on_track" | "off_target" | "not_logging" | "new";
  appointmentId?: string | null;
};

export type ReferralStatus = "sent" | "accepted" | "declined" | "booked" | "seen" | "cancelled";

export type PatientReferralDto = {
  id: string;
  patient: string;
  fromDoctor: string;
  toDoctor: string;
  toSlug: string;
  toSpecialities: string[];
  reason: string;
  urgency: "routine" | "soon" | "urgent";
  status: ReferralStatus;
  createdAt: string;
  bookedFor: string | null;
};

export type DoctorReferralDto = {
  id: string;
  direction: "in" | "out";
  patient: string;
  otherDoctor: string;
  otherSlug: string;
  otherSpecialities: string[];
  reason: string;
  note: string | null;
  urgency: "routine" | "soon" | "urgent";
  status: ReferralStatus;
  replyNote: string | null;
  createdAt: string;
  bookedFor: string | null;
};

export type DoctorReferrals = { incoming: DoctorReferralDto[]; outgoing: DoctorReferralDto[]; waiting: number };

export type YearReview = {
  year: number;
  hasData: boolean;
  stats: Array<{ key: string; label: string; value: number | string; hint?: string }>;
  monthly: number[];
  busiestMonth: string | null;
  busiestWeekday?: string | null;
  topSpeciality?: string | null;
  doctors?: string[];
  next?: { title: string; body: string; href: string };
};

export type CarePointsView = {
  enabled: boolean;
  balance: number;
  earnedThisYear: number;
  redeemPoints: number;
  redeemValuePaise: number;
  readingDaysPerMonth: number;
  history: Array<{ id: string; points: number; reason: string; label: string; at: string }>;
  rewards: Array<{ code: string; valuePaise: number; endsAt: string | null; used: boolean; expired: boolean }>;
};

export type RecallReason = "follow_up" | "feeling_worse" | "medicines_ending";

export type RecallRow = {
  appointmentId: string;
  patientName: string;
  phone: string | null;
  doctorName: string;
  doctorSlug: string;
  lastVisitAt: string;
  reasons: Array<{ reason: RecallReason; date: string; detail: string }>;
  remindedAt: string | null;
};

export type RecallList = { counts: Record<RecallReason | "all", number>; results: RecallRow[] };

export type RecallCampaignDto = {
  id: string;
  createdAt: string;
  reason: RecallReason | null;
  doctorName: string | null;
  message: string | null;
  sent: number;
  skipped: number;
  booked: number;
  bookedPct: number | null;
};

export type RiskVisit = {
  appointmentId: string;
  startsAt: string;
  patientName: string;
  phone: string | null;
  doctorName: string;
  score: number;
  level: "low" | "medium" | "high";
  reasons: string[];
  confirmed: boolean;
  nudgedAt: string | null;
};

export type OpenSlotDay = {
  doctorName: string;
  doctorSlug: string;
  associationId: string | null;
  date: string;
  free: number;
  slots: string[];
  waitlist: Array<{ id: string; patientName: string; offeredAt: string | null; offeredFor: string | null }>;
  recallCount: number;
};

export type ReorderRow = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  quantityOnHand: number;
  reorderLevel: number;
  usedPerDay: number | null;
  daysLeft: number | null;
  suggestQty: number;
  why: string;
  orderedAt: string | null;
  orderedQty: number | null;
};

export type MyAttendance = {
  date: string;
  shifts: Array<{ startMin: number; endMin: number }>;
  checkInAt: string | null;
  checkOutAt: string | null;
};

/* ---- Plan D: diary, goals, emergency card, after-visit, doctor tools ---- */

export type DiaryEntry = {
  date: string;
  mood: number;
  energy: number | null;
  sleepHours: number | null;
  pain: number | null;
  symptoms: string[];
  note: string | null;
};

export type DiaryInput = {
  date?: string;
  mood: number;
  energy?: number | null;
  sleepHours?: number | null;
  pain?: number | null;
  symptoms?: string[];
  note?: string | null;
};

export type DiarySummary = {
  days: number;
  avgMood: number | null;
  maxPain: number | null;
  avgSleep: number | null;
  topSymptoms: Array<{ key: string; label: string; days: number }>;
  redFlags: Array<{ date: string; label: string }>;
};

export type DiaryView = {
  today: string;
  yesterday: string;
  todayEntry: DiaryEntry | null;
  yesterdayEntry: DiaryEntry | null;
  streak: number;
  week: DiarySummary;
  month: DiarySummary;
  entries: DiaryEntry[];
  shared: boolean;
  symptoms: Array<{ key: string; label: string }>;
};

export type GoalKind = "weight" | "bp" | "sugar" | "diary" | "steps" | "active";

export type ActivityPoint = {
  date: string;
  steps: number | null;
  distanceKm: number | null;
  calories: number | null;
  minutes: number;
  fromPhone?: boolean;
};
export type ActivityDoctor = {
  id: string;
  name: string;
  sharing: boolean;
  target: { steps: number | null; active: number | null; note: string | null; setAt: string } | null;
};
export type PhoneHealthView = {
  enabled: boolean;
  link: { platform: string; kinds: PhoneKind[]; connectedAt: string; lastSyncAt: string | null } | null;
  hasData: boolean;
};
type ActivitySummary = { avgSteps: number | null; stepDays: number; totalMinutes: number; activeDays: number };
export type ActivityView = {
  days: number;
  today: string;
  member: string | null;
  people: Array<{ id: string; name: string }>;
  workoutTypes: string[];
  todayPoint: ActivityPoint;
  points: ActivityPoint[];
  summary: ActivitySummary;
  before: ActivitySummary;
  sessions: Array<{ id: string; date: string; kind: string; minutes: number; effort: number | null; fromPhone?: boolean }>;
  readings: Array<{ type: string; date: string; value: number; value2: number | null }>;
  saved: Array<{ date: string; steps: number | null; distanceKm: number | null; calories: number | null }>;
  suggested: { steps: number; active: number } | null;
  phone?: PhoneHealthView | null;
  doctors?: ActivityDoctor[] | null;
  restingUp?: boolean;
};

export type Goal = {
  id: string;
  kind: GoalKind;
  label: string;
  unit: string;
  targetText: string;
  currentText: string | null;
  progress: number;
  onTrack: boolean;
  hint: string;
  weeks: Array<{ start: string; met: boolean }>;
  streak: number;
  startedAt: string;
  achievedAt: string | null;
  endedAt: string | null;
};

/** The server adds more fields; the app reads these. */
export type GoalsView = {
  active: Goal[];
  ended: Goal[];
  kinds: Array<{ kind: GoalKind; label: string; taken: boolean }>;
};

export type EmergencyPerson = {
  familyMemberId: string | null;
  name: string;
  relationship: string;
  age: number | null;
  allergies: string[];
  medicines: string[];
  card: {
    bloodGroup: string | null;
    conditions: string[];
    contacts: Array<{ name: string; relation: string; phone: string }>;
    notes: string | null;
    token: string;
    enabled: boolean;
    viewCount: number;
    lastViewedAt: string | null;
    updatedAt: string;
  } | null;
};

export type VisitQuestion = { id: string; text: string; done: boolean; createdAt: string };

export type ThankYouNote = { id: string; body: string; publicOk: boolean; showName: boolean; at: string };

/* ---- Plan S4: the doctor's patients, visit prep, certificates, second opinions ---- */

export type DoctorPatientState = "upcoming" | "due" | "overdue" | "lapsed" | "active";
export type DoctorPatientRow = {
  key: string;
  name: string;
  phone: string | null;
  visits: number;
  lastVisit: string | null;
  nextVisit: string | null;
  followUpDue: string | null;
  state: DoctorPatientState;
  tags: string[];
};
export type DoctorPatients = {
  patients: DoctorPatientRow[];
  counts: Record<"all" | Exclude<DoctorPatientState, "active">, number>;
  tags: { tag: string; count: number }[];
};
export type DoctorPatientVisit = {
  id: string;
  at: string;
  status: string;
  modality: string;
  token: number | null;
  place: string | null;
  symptoms: string | null;
  chiefComplaint: string | null;
  assessment: string | null;
  plan: string | null;
  medicines: string[];
};
export type DoctorPatientFile = {
  key: string;
  name: string;
  bookedBy: string | null;
  relationship: string | null;
  age: number | null;
  phone: string | null;
  email: string | null;
  abhaLinked: boolean;
  allergies: string | null;
  currentMedicines: string | null;
  completed: number;
  noShows: number;
  followUps: { dueDate: string; note: string | null }[];
  upcoming: DoctorPatientVisit[];
  past: DoctorPatientVisit[];
};
export type PatientProgressView = {
  visits: number;
  series: {
    type: string;
    label: string;
    unit: string;
    first: number | null;
    latest: number | null;
    latest2: number | null;
    change: number | null;
    trend: "better" | "worse" | "steady" | null;
    goal: string | null;
  }[];
  adherence: { pct30: number | null } | null;
};
export type PatientActivityTarget = { steps: number | null; active: number | null; note: string | null; setAt: string };
type ActivityWeekHalf = {
  avgSteps: number | null;
  totalMinutes: number;
  activeDays: number;
  resting: number | null;
  sleepHours: number | null;
};
export type PatientActivityView = {
  sharing: boolean;
  summary: {
    from: string;
    to: string;
    week: ActivityWeekHalf;
    before: ActivityWeekHalf;
    readings: { total: number; outside: number; targets: "doctor" | "patient" } | null;
  } | null;
  target: PatientActivityTarget | null;
  canSetTarget: boolean;
};
export type PatientBookView = {
  tags: string[];
  note: string | null;
  updatedAt: string | null;
  known: { tag: string; count: number }[];
  suggested: string[];
};
export type VisitBriefView = {
  appointmentId: string;
  patientKey: string;
  patient: string;
  startsAt: string;
  status: string;
  visitNumber: number;
  headline: string;
  points: { key: string; tone: "info" | "warn" | "good"; text: string; href?: string }[];
};
export type CertificateKind = "SICK_LEAVE" | "FITNESS";
export type CertificateView = {
  id: string;
  appointmentId: string;
  kind: CertificateKind;
  title: string;
  certNumber: string;
  restFrom: string | null;
  restTo: string | null;
  fitFrom: string | null;
  days: number | null;
  diagnosis: string | null;
  remarks: string | null;
  createdAt: string;
  revokedAt: string | null;
};
export type DoctorCertificateView = CertificateView & { patient: string; visitAt: string };
export type CertificateInput = {
  appointmentId: string;
  kind: CertificateKind;
  restFrom?: string;
  restTo?: string;
  fitFrom?: string;
  diagnosis?: string;
  remarks?: string;
};
export type DoctorOpinionView = {
  id: string;
  status: string;
  question: string;
  answer: string | null;
  suggestVisit: boolean;
  declineReason: string | null;
  feePaise: number;
  doctorSharePaise: number;
  createdAt: string;
  dueAt: string | null;
  answeredAt: string | null;
  patientName: string;
  records: { id: string; title: string; kind: string; recordDate: string; contentType: string }[];
};
export type OpinionSettingsView = { feePaise: number | null; enabled: boolean; doctorSharePct: number; replyHours: number };

export type MorningBrief = {
  date: string;
  enabled: boolean;
  visits: number;
  video: number;
  newPatients: number;
  firstAt: string | null;
  lastAt: string | null;
  attention: Array<{ appointmentId: string; at: string; patient: string; reasons: string[] }>;
  inbox: Array<{ key: "worse" | "messages" | "reports" | "refills" | "opinions" | "reviews"; count: number; label: string; href: string }>;
};

export type QuickReply = { id: string; title: string; body: string; uses: number };

/** Puts the patient's first name and the doctor's name into a saved reply. */
export function fillQuickReply(body: string, names: { patient?: string | null; doctor?: string | null }): string {
  const first = (names.patient ?? "").trim().split(/\s+/)[0] || "there";
  return body.replace(/\{patient\}/g, first).replace(/\{doctor\}/g, (names.doctor ?? "").trim() || "your doctor");
}

export type OutcomeShares = {
  answered: number;
  better: number;
  same: number;
  worse: number;
  betterPct: number | null;
  samePct: number | null;
  worsePct: number | null;
};

export type DoctorOutcomes = {
  days: number;
  completed: number;
  asked: number;
  responseRate: number | null;
  overall: OutcomeShares;
  months: Array<{ month: string; answered: number; betterPct: number | null }>;
  byType: Array<{ label: string; shares: OutcomeShares }>;
  needsLook: Array<{
    appointmentId: string;
    patient: string;
    patientKey: string;
    visitAt: string;
    answeredAt: string;
    note: string | null;
    seen: boolean;
    followUpBooked: boolean;
  }>;
  minSample: number;
};

export type DoctorThankYous = {
  enabled: boolean;
  total: number;
  onProfile: number;
  notes: Array<{
    id: string;
    from: string;
    body: string;
    at: string;
    visitAt: string;
    publicOk: boolean;
    hidden: boolean;
    isNew: boolean;
  }>;
};

/* ---- Plan E: between visits ---- */

export type ReviewVerdictKey = "normal" | "discuss" | "change_medicine" | "repeat_test";

export type MyReportReview = {
  id: string;
  recordId: string;
  recordTitle: string;
  recordKind: string;
  recordDate: string;
  recordUrl: string;
  doctorName: string;
  doctorSlug: string;
  question: string | null;
  status: "requested" | "answered" | "withdrawn";
  verdict: ReviewVerdictKey | null;
  verdictLabel: string | null;
  reply: string | null;
  askedAt: string;
  answeredAt: string | null;
  isNew: boolean;
};

export type MyReportReviews = {
  reviews: MyReportReview[];
  doctors: Array<{
    doctorProfileId: string;
    name: string;
    slug: string;
    speciality: string | null;
    lastVisitAt: string;
    accepts: boolean;
  }>;
  openCount: number;
  openLimit: number;
  verdicts: Array<{ key: ReviewVerdictKey; label: string }>;
};

export type DoctorReportReview = {
  id: string;
  patient: string;
  recordTitle: string;
  recordKind: string;
  recordDate: string;
  recordUrl: string;
  contentType: string;
  question: string | null;
  askedAt: string;
  status: "requested" | "answered";
  verdict: ReviewVerdictKey | null;
  verdictLabel: string | null;
  reply: string | null;
  answeredAt: string | null;
};

export type DoctorReportReviews = {
  waiting: DoctorReportReview[];
  answered: DoctorReportReview[];
  verdicts: Array<{ key: ReviewVerdictKey; label: string }>;
};

export type CabinetStatus = "expired" | "soon" | "ok" | "unknown";

export type CabinetItem = {
  id: string;
  name: string;
  strength: string | null;
  form: string | null;
  quantity: string | null;
  note: string | null;
  expiresOn: string | null;
  usableUntil: string | null;
  status: CabinetStatus;
  daysLeft: number | null;
};

export type MedicineCabinet = {
  items: CabinetItem[];
  counts: { total: number; expired: number; soon: number };
  forms: string[];
};

export type AtHomeMatch = { name: string; status: CabinetStatus; usableUntil: string | null; quantity: string | null };

export type ShareLinkItem = {
  id: string;
  kind: "health" | "medicines";
  personKey: string;
  personName: string;
  label: string | null;
  expiresAt: string;
  createdAt: string;
  viewCount: number;
  lastViewedAt: string | null;
  state: "active" | "expired" | "revoked";
};

/* ---- Plan F: care for every stage of life ---- */

export type ChildSex = "female" | "male";
export type GrowthMeasure = "weight" | "height" | "head";

export type ChildList = {
  children: Array<{ key: string; name: string; age: string; sex: ChildSex | null }>;
  needDob: Array<{ key: string; name: string }>;
};

export type GrowthPoint = { on: string; months: number; value: number; z: number; percentile: number; source: string };

export type GrowthSeries = {
  available: boolean;
  window: [number, number] | null;
  curves: Array<{ p: number; points: [number, number][] }>;
  points: GrowthPoint[];
  latest: { on: string; value: number; percentile: number | null } | null;
  flags: Array<{ tone: "watch" | "info"; text: string }>;
};

export type MilestoneDomain = "social" | "talk" | "move" | "think";

export type ChildHealth = {
  key: string;
  name: string;
  dob: string;
  age: string;
  ageMonths: number;
  sex: ChildSex | null;
  measurements: Array<{
    id: string;
    measuredOn: string;
    weightKg: number | null;
    heightCm: number | null;
    headCm: number | null;
    /** "home" (parent) or "doctor". */
    source: string;
  }>;
  growth: Record<GrowthMeasure, GrowthSeries>;
  milestones: Array<{
    key: string;
    months: number;
    domain: MilestoneDomain;
    label: string;
    checkedOn: string | null;
    state: "done" | "not_yet" | "now" | "later";
  }>;
  vaccines: VaccineSubject;
  summary: { growthWatch: number; milestonesNotYet: number; vaccinesOverdue: number; vaccinesDue: number };
};

export type PregnancyItemKind = "visit" | "test" | "scan" | "vaccine" | "plan" | "habit";

export type Pregnancy = {
  id: string;
  familyMemberId: string | null;
  name: string | null;
  lmpDate: string;
  dueDate: string;
  week: number;
  day: number;
  trimester: 1 | 2 | 3;
  daysLeft: number;
  progress: number;
  babySize: string | null;
  items: Array<{
    key: string;
    label: string;
    hint: string;
    kind: PregnancyItemKind;
    fromWeek: number;
    toWeek: number;
    fromDate: string;
    toDate: string;
    doneOn: string | null;
    state: "done" | "now" | "missed" | "later" | "habit";
  }>;
  kicks: Array<{ id: string; startedAt: string; minutes: number; kicks: number; needsDoctor: boolean }>;
  kickCounterOpen: boolean;
  counts: { done: number; now: number; missed: number; total: number };
  warningSigns: string[];
};

export type PregnancyList = { pregnancies: Pregnancy[]; people: Array<{ key: string; name: string }> };

export type CycleSummary = {
  cycleDays: number;
  periodDays: number;
  cyclesCounted: number;
  reliable: boolean;
  lastStart: string | null;
  cycleDay: number | null;
  nextStart: string | null;
  lateDays: number;
  upcoming: string[];
  fertileWindow: { from: string; to: string; ovulation: string } | null;
  notes: string[];
  shortest: number | null;
  longest: number | null;
};

export type CycleView = {
  summary: CycleSummary;
  logs: Array<{
    id: string;
    startOn: string;
    endOn: string | null;
    days: number | null;
    flow: string | null;
    symptoms: string[];
    note: string | null;
  }>;
  shareWithDoctors: boolean;
  flows: string[];
  symptoms: string[];
};

export type HandoutItem = {
  id: string;
  key: string;
  title: string;
  titleHi: string | null;
  hasHindi: boolean;
  readAt: string | null;
  createdAt: string;
  appointmentId: string;
  visitOn: string;
  doctorName: string;
  forName: string | null;
};

export type HandoutBlock = { kind: "h" | "li" | "p"; text: string };

export type HandoutDetail = {
  id: string;
  title: string;
  titleHi: string | null;
  en: HandoutBlock[];
  hi: HandoutBlock[] | null;
  appointmentId: string;
  visitOn: string;
  doctorName: string;
  forName: string | null;
};

/* ---- Plan H4 ---- */

export type SimpleModeState = { on: boolean; by: "self" | "caregiver" | null };

export type SimpleHomeView = {
  nextVisit: {
    id: string;
    doctorName: string;
    forName: string | null;
    startsAt: string;
    place: string | null;
    video: boolean;
  } | null;
  call: { phone: string; place: string } | null;
  doses: { left: number; total: number; nextTime: string | null };
};

export type DoseSlotKey = "morning" | "afternoon" | "evening" | "night";
export type DoseFormKind = "tablet" | "capsule" | "liquid" | "drops" | "injection" | "inhaler" | "cream" | "sachet" | "other";

export type DoseChartRowView = {
  name: string;
  generic: string | null;
  form: DoseFormKind;
  strength: string;
  amounts: Record<DoseSlotKey, string | null>;
  whenNeeded: boolean;
  weekly: boolean;
  unread: string | null;
  timing: string | null;
  /** Food timing in the requested language. */
  timingText: string | null;
  days: number | null;
  instructions: string | null;
};

export type DoseChartView = {
  patientName: string;
  doctorName: string;
  visitDate: string;
  rxNumber: string | null;
  rows: DoseChartRowView[];
  gridDays: number;
};

/* ---- Plan I: healthy habits ---- */
export type TipTopicKey =
  | "heart" | "sugar" | "food" | "water" | "move" | "sleep" | "mind"
  | "child" | "pregnancy" | "elder" | "season" | "medicine" | "hygiene" | "general";

export type DailyTipView = {
  tip: {
    id: string;
    title: string;
    body: string;
    topic: TipTopicKey;
    lang: "en" | "hi";
    from: string | null;
    helpful: boolean | null;
  } | null;
  quiz: {
    id: string;
    statement: string;
    topic: TipTopicKey;
    lang: "en" | "hi";
    points: number;
    answered: null | { choice: boolean; correct: boolean; explanation: string };
  } | null;
};

export type QuizAnswerResult = { correct: boolean; answer: boolean; explanation: string; points: number };

export type ChallengeDotState = "done" | "missed" | "today" | "open" | "future";

export type ChallengeCardView = {
  id: string;
  templateKey: string;
  topic: TipTopicKey;
  title: string;
  action: string;
  days: number;
  startDate: string;
  endDate: string;
  kind: "family" | "clinic";
  from: string | null;
  joinCode: string | null;
  started: boolean;
  ended: boolean;
  me: {
    done: number;
    need: number;
    len: number;
    streak: number;
    finished: boolean;
    dots: { day: string; state: ChallengeDotState }[];
    canYesterday: boolean;
    joinedOn: string;
  };
  members: {
    userId: string;
    name: string;
    done: number;
    streak: number;
    finished: boolean;
    isMe: boolean;
    cheered: boolean;
  }[];
  rank: { rank: number; of: number } | null;
  cheersToday: number;
};

export type ChallengesView = {
  active: ChallengeCardView[];
  past: ChallengeCardView[];
  clinicOpen: {
    id: string;
    templateKey: string;
    topic: TipTopicKey;
    title: string;
    action: string;
    days: number;
    startDate: string;
    endDate: string;
    from: string | null;
    members: number;
  }[];
  templates: { key: string; topic: TipTopicKey; title: string; action: string; days: number[]; suggested: boolean }[];
  badges: { key: "first" | "streak7" | "finisher" | "champion21" | "team" | "cheer"; earned: boolean }[];
  points: number;
  canStart: boolean;
  max: number;
};

export type ChallengeCheckInResult = {
  done: number;
  need: number;
  streak: number;
  finished: boolean;
  justFinished: boolean;
  points: number;
};

export type MomentView = {
  key: string;
  kind: "birthday" | "familyBirthday" | "anniversary" | "alert" | "checkups";
  topic: TipTopicKey | "birthday" | "anniversary";
  level: "info" | "watch";
  title: string;
  body: string;
  lang: "en" | "hi";
  href: string | null;
  points?: number;
};

export type CheckupRowView = {
  key: string;
  topic: TipTopicKey;
  title: string;
  why: string;
  everyYears: number;
  lastYear: number | null;
  doneThisYear: boolean;
  dueYear: number;
  search: string;
};

export type CheckupsView = {
  year: number;
  lang: "en" | "hi";
  people: {
    subjectKey: string;
    name: string;
    self: boolean;
    age: number | null;
    needsDetails: boolean;
    items: CheckupRowView[];
  }[];
  dueNow: number;
};

export type WeekStatsView = {
  diaryDays: number;
  dosesTaken: number;
  dosesPlanned: number;
  challengeDays: number;
  challengesFinished: number;
  quizAnswered: boolean;
  tipsRead: number;
  points: number;
  visits: number;
  checkupsDone: number;
};

export type WeekNoteView = { key: string; text: string; href: string | null; count?: number; last?: number };

export type MyWeekView = {
  name: string;
  start: string;
  end: string;
  through: string;
  current: boolean;
  stats: WeekStatsView;
  last: WeekStatsView;
  win: WeekNoteView | null;
  next: WeekNoteView;
  nextVisit: { id: string; at: string; doctor: string } | null;
  activeChallenges: number;
  checkupsDue: number;
  closed: boolean;
  homeCard: boolean;
  /** Plan L3: home exercise and diet plans that ran this week. */
  homePlans?: WeekHomePlanView[];
};

// ---------- Plan G2: health risk and mood checks ----------

export type HealthCheckKind = "idrs" | "phq9" | "gad7";
export type HealthCheckLevel = "low" | "medium" | "high" | "minimal" | "mild" | "moderate" | "modsevere" | "severe";
export type HealthTone = 0 | 1 | 2 | 3;

export type HealthCheckResultView = {
  id: string;
  kind: HealthCheckKind;
  score: number;
  max: number;
  level: HealthCheckLevel;
  levelName: string;
  tone: HealthTone;
  advice: string;
  href: string | null;
  selfHarm: boolean;
  shared: boolean;
  /** yyyy-mm-dd (IST) */
  date: string;
  dueAgain: string | null;
};

export type HealthCheckView = {
  kind: HealthCheckKind;
  title: string;
  intro: string;
  minutes: number;
  questions: { key: string; text: string; options: string[] }[];
  prefill: { age?: number | null };
  latest: HealthCheckResultView | null;
  history: { id: string; date: string; score: number; level: string; tone: HealthTone }[];
  due: boolean;
};

export type HealthChecksView = {
  lang: "en" | "hi";
  sex: string | null;
  helpline: { name: string; short: string; long: string };
  checks: HealthCheckView[];
  body: {
    bp: {
      sys: number;
      dia: number;
      readings: number;
      latest: { sys: number; dia: number; date: string };
      level: string;
      levelName: string;
      tone: HealthTone;
      advice: string;
    } | null;
    weight: { kg: number; date: string } | null;
    heightCm: number | null;
    bmi: { value: number; level: string; levelName: string; tone: HealthTone; advice: string } | null;
  };
};

// ---------- Plan G3: doctor voice messages ----------

export type VisitVoiceView = {
  id: string;
  durationSec: number;
  heardAt: string | null;
  createdAt: string;
  /** yyyy-mm-dd (IST) */
  date: string;
};


// ---------- Plan J: procedures and recovery ----------

export type ProcedureStepKind = "food" | "drink" | "medicine" | "bring" | "companion" | "other";

export type ProcedureStepView = {
  id: string;
  kind: ProcedureStepKind;
  text: string;
  hoursBefore: number;
  remind: boolean;
  at: string | null;
  atLabel: string | null;
  done: boolean;
};

export type ProcedureCheckinView = {
  id: string;
  day: number;
  /** dd/mm/yyyy */
  date: string;
  pain: number;
  fever: boolean;
  bleeding: "none" | "some" | "heavy" | string;
  swelling: "none" | "same" | "worse" | string;
  note: string | null;
  photoUrl: string | null;
  warn: boolean;
  reasons: string[];
};

export type ProcedureRecoveryView = {
  day: number;
  days: number;
  active: boolean;
  expectToday: string | null;
  today: ProcedureCheckinView | null;
  checkins: ProcedureCheckinView[];
  review: { label: string; date: string; daysLeft: number } | null;
};

export type MyProcedureView = {
  id: string;
  title: string;
  doctorName: string;
  forName: string | null;
  scheduledAt: string;
  whenLabel: string;
  place: string | null;
  cost: string | null;
  status: "planned" | "done" | "cancelled" | string;
  upcoming: boolean;
  steps: ProcedureStepView[];
  doneCount: number;
  next: { text: string; atLabel: string | null } | null;
  info: string;
  acknowledgedAt: string | null;
  recovery: ProcedureRecoveryView | null;
  phone: string | null;
  bookHref: string | null;
};

export type MyProceduresView = {
  lang: "en" | "hi";
  upcoming: MyProcedureView[];
  recovery: MyProcedureView[];
  past: MyProcedureView[];
};

export type ProcedureCheckinInput = {
  pain: number;
  fever: boolean;
  bleeding: "none" | "some" | "heavy";
  swelling: "none" | "same" | "worse";
  note?: string;
};

export type ProcedureCheckinResult = {
  checkin: ProcedureCheckinView;
  phone: string | null;
  doctorTold: boolean;
};

export type DoctorProcedurePlanView = {
  id: string;
  appointmentId: string | null;
  templateKey: string;
  title: string;
  scheduledAt: string;
  whenLabel: string;
  place: string | null;
  cost: string | null;
  status: "planned" | "done" | "cancelled" | string;
  steps: { id: string; kind: ProcedureStepKind; text: string; hoursBefore: number; remind: boolean }[];
  sentAt: string | null;
  acknowledgedAt: string | null;
  checkedCount: number;
  patientName: string;
  forName: string | null;
  past: boolean;
  recoveryDays: number;
  reviewAfterDays: number | null;
  reviewKind: string | null;
  recovery: {
    day: number | null;
    days: number;
    active: boolean;
    warnings: number;
    checkins: ProcedureCheckinView[];
  } | null;
};

export type DoctorProceduresView = {
  plans: DoctorProcedurePlanView[];
};

export type ProcedureCalendarItem = {
  id: string;
  at: string;
  title: string;
  patient: string;
  doctor: string;
  place: string | null;
  status: string;
  checked: number;
  total: number;
  read: boolean;
};

export type ProcedureOutcomesView = {
  days: number;
  total: number;
  cancelled: number;
  readPct: number | null;
  readyPct: number | null;
  checkedInPct: number | null;
  checkinDaysPct: number | null;
  warnPct: number | null;
  warned: number;
  followUp: { due: number; kept: number; pct: number | null };
  pain: { first: number | null; last: number | null; n: number } | null;
  byProcedure: { label: string; count: number; warnPct: number | null; followUpPct: number | null }[];
  minSample: number;
};

export type ProcedureBoardView = {
  upcoming: ProcedureCalendarItem[];
  outcomes: ProcedureOutcomesView;
};

export type ProcedureRecoveringItem = {
  id: string;
  title: string;
  patient: string;
  doctor: string;
  day: number;
  days: number;
  checkins: number;
  pains: { day: number; pain: number; warn: boolean }[];
  lastPain: number | null;
  checkedToday: boolean;
  warnings: number;
  lastWarning: { day: number; date: string; reasons: string[] } | null;
};

export type ClinicProceduresView = ProcedureBoardView & {
  recovering: ProcedureRecoveringItem[];
  byDoctor: {
    doctor: string;
    total: number;
    checkedInPct: number | null;
    warnPct: number | null;
    followUpPct: number | null;
  }[];
};

// ---------------------------------------------------------------------------
// Plan K: health camps, talks and classes (mirrors @docbook/business-logic).

export type EventKind = "camp" | "talk" | "class";
export type EventSignupStatus = "confirmed" | "waitlist" | "cancelled";
export type EventHostSide = "doctors" | "clinics";
export type EventSessionView = { id: string; startsAt: string; endsAt: string; topic?: string | null; label: string };

export type PublicEventCard = {
  slug: string;
  path: string;
  kind: EventKind;
  kindLabel: string;
  topic: string;
  topicLabel: string;
  title: string;
  summary: string;
  city: string;
  citySlug: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  whenLabel: string;
  sessionCount: number;
  seats: number;
  seatsLeft: number;
  waitlist: number;
  feeInr: number;
  hostName: string;
  hostPath: string;
  hostKind: "doctor" | "clinic";
};

export type HealthEventsList = {
  events: PublicEventCard[];
  cities: { city: string; citySlug: string; count: number }[];
  city: string | null;
  kinds: { key: EventKind; label: string }[];
  topics: { key: string; label: string }[];
};

export type EventPersonView = {
  who: string;
  name: string;
  signup: { id: string; status: EventSignupStatus; code: string; position: number | null } | null;
};

export type HealthEventDetailView = {
  event: PublicEventCard & {
    details: string;
    audience: string | null;
    language: string | null;
    mapUrl: string | null;
    sessions: EventSessionView[];
    status: "published" | "cancelled";
    cancelNote: string | null;
    open: boolean;
    ended: boolean;
  };
  /** Signed in: you and your family, with any places booked. */
  people: EventPersonView[] | null;
};

export type ReadingFlag = { kind: "bp" | "sugar" | "bmi"; tone: 1 | 2; label: string };

export type CampReadingView = {
  systolic: number | null;
  diastolic: number | null;
  sugar: number | null;
  sugarContext: "fasting" | "after_meal" | "random" | null;
  sugarContextLabel: string | null;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  note: string | null;
  flags: ReadingFlag[];
  consent: boolean;
  savedToRecord: boolean;
  takenByName: string;
  takenAt: string;
};

export type EventLeaflet = { key: string; title: string; titleHi: string | null; bodyEn: string; bodyHi: string | null };
export type EventFeedbackMine = { rating: number; recommend: boolean | null; comment: string | null };

export type EventAfterView = {
  thankYouNote: string | null;
  thankYouOn: string | null;
  leaflets: EventLeaflet[];
  feedbackOpen: boolean;
  myFeedback: EventFeedbackMine | null;
};

export type MyEventSignupView = {
  id: string;
  status: EventSignupStatus;
  code: string;
  attendeeName: string;
  who: string;
  position: number | null;
  checkedIn: boolean;
  reading: CampReadingView | null;
  after: EventAfterView | null;
  certificate: boolean;
  event: PublicEventCard & {
    sessions: EventSessionView[];
    mapUrl: string | null;
    status: "draft" | "published" | "cancelled";
    cancelNote: string | null;
    started: boolean;
    ended: boolean;
  };
};

export type MyHealthEventsView = {
  upcoming: MyEventSignupView[];
  past: MyEventSignupView[];
  qr?: Record<string, string>;
};

export type EventCertificateView = {
  name: string;
  title: string;
  hostName: string;
  venue: string;
  firstDay: string;
  lastDay: string;
  attended: number;
  sessionCount: number;
  code: string;
};

export type HostEventView = {
  id: string;
  slug: string;
  publicPath: string;
  kind: EventKind;
  kindLabel: string;
  topic: string;
  topicLabel: string;
  title: string;
  summary: string;
  venue: string;
  city: string;
  sessions: EventSessionView[];
  startsAt: string;
  endsAt: string;
  whenLabel: string;
  seats: number;
  feeInr: number;
  status: "draft" | "published" | "cancelled";
  cancelNote: string | null;
  confirmed: number;
  waitlist: number;
  seatsLeft: number;
  started: boolean;
  ended: boolean;
};

export type HostEventsList = {
  host: { as: "doctor" | "clinic"; name: string; approved: boolean };
  upcoming: HostEventView[];
  past: HostEventView[];
};

export type DeskAttendee = {
  id: string;
  name: string;
  phone: string | null;
  age: number | null;
  code: string;
  status: EventSignupStatus;
  walkIn: boolean;
  hasAccount: boolean;
  checkedInToday: boolean;
  checkedIn: boolean;
  attended: number;
  reading: CampReadingView | null;
};

export type CampDeskView = {
  event: {
    id: string;
    title: string;
    kind: EventKind;
    status: string;
    whenLabel: string;
    venue: string;
    publicPath: string;
    sessionCount: number;
  };
  today: { id: string; label: string; index: number } | null;
  readingsOpen: boolean;
  canCheckIn: boolean;
  note: string | null;
  attendees: DeskAttendee[];
  stats: { booked: number; checkedIn: number; walkIns: number; readings: number; followUp: number };
};

export type CampReadingInput = {
  systolic: number | null;
  diastolic: number | null;
  sugar: number | null;
  sugarContext: "fasting" | "after_meal" | "random" | null;
  heightCm: number | null;
  weightKg: number | null;
  note: string | null;
  consent: boolean;
};

export type CallStatus = "to_call" | "called" | "no_answer" | "booked" | "not_needed";

export type CallBackRow = {
  signupId: string;
  name: string;
  phone: string | null;
  age: number | null;
  walkIn: boolean;
  flags: ReadingFlag[];
  reading: string;
  savedToRecord: boolean;
  callStatus: CallStatus;
  callStatusLabel: string;
  callNote: string | null;
  callUpdated: string | null;
};

export type EventResultsView = {
  event: {
    id: string;
    title: string;
    kind: EventKind;
    status: string;
    whenLabel: string;
    venue: string;
    publicPath: string;
    sessionCount: number;
    started: boolean;
    ended: boolean;
  };
  totals: { booked: number; came: number; noShows: number; walkIns: number; readings: number; savedToRecord: number; followUp: number };
  flags: { bp: number; sugar: number; bmi: number };
  sessions: { label: string; came: number }[];
  feedback: {
    count: number;
    average: number | null;
    stars: [number, number, number, number, number];
    recommendPct: number | null;
    comments: { rating: number; recommend: boolean | null; comment: string; date: string }[];
  };
  callBack: CallBackRow[];
  thankYou: { sent: boolean; sentOn: string | null; note: string | null; leaflets: { key: string; title: string }[]; recipients: number };
  canThank: boolean;
  leafletChoices: { key: string; title: string; mine: boolean }[];
  callStatuses: { key: CallStatus; label: string }[];
};

/* ------------------------------------------------------------ Plan L: home plans */

export type HomePlanKind = "exercise" | "diet";

export type WeekHomePlanView = {
  id: string;
  kind: HomePlanKind;
  title: string;
  href: string;
  logged: number;
  days: number;
  forName: string | null;
};

export type HomePlanDayState = "full" | "partly" | "none" | "off";

export type HomePlanWeekDay = {
  day: string;
  label: string;
  dateLabel: string;
  state: HomePlanDayState;
};

type HomePlanBase = {
  id: string;
  title: string;
  doctorName: string;
  forName: string | null;
  startsOn: string;
  startsLabel: string;
  endsLabel: string;
  weeks: number;
  /** active | finished | done | stopped */
  status: string;
  running: boolean;
  started: boolean;
  dayNumber: number;
  week: HomePlanWeekDay[];
  /** Plan L3: finished with at least half its days logged. */
  certificate: boolean;
  note: string | null;
};

export type ExerciseItemView = {
  id: string;
  key: string;
  title: string;
  area: string;
  areaLabel: string;
  pose: string;
  focus: string;
  steps: string[];
  caution: string | null;
  reps: number;
  sets: number;
  holdSec: number;
  perDay: number;
  dose: string;
  note?: string | null;
};

export type ExerciseProgressView = {
  elapsed: number;
  totalDays: number;
  full: number;
  partly: number;
  target: number;
  week: { index: number; of: number; done: number; target: number };
  firstPain: number | null;
  lastPain: number | null;
  lastPainDay: string | null;
  pains: { day: string; pain: number }[];
};

export type ExerciseToday = {
  day: string;
  done: string[];
  pain: number | null;
  hurt: boolean;
  hurtItem: string | null;
  note: string | null;
};

export type MyExercisePlanView = HomePlanBase & {
  daysPerWeek: number;
  progress: ExerciseProgressView;
  items: ExerciseItemView[];
  today: ExerciseToday;
};

export type MyExercisesView = {
  lang: "en" | "hi";
  today: string;
  todayLabel: string;
  active: MyExercisePlanView[];
  past: MyExercisePlanView[];
};

export type ExerciseLogInput = {
  itemId?: string;
  done?: boolean;
  pain?: number | null;
  hurt?: boolean;
  hurtItem?: string | null;
  note?: string;
};

export type ExerciseLogResult = { today: ExerciseToday; allDone: boolean };

export type DietMealView = {
  id: string;
  slot: string;
  slotLabel: string;
  time: string;
  timeLabel: string;
  text: string;
};

export type DietProgressView = {
  elapsed: number;
  totalDays: number;
  logged: number;
  full: number;
  partly: number;
  avgWater: number | null;
  mealsPct: number | null;
  avoidedDays: number;
  slipDays: number;
  balancedDays: number;
  week: { index: number; of: number; done: number; target: number };
  firstWeight: number | null;
  lastWeight: number | null;
  weights: { day: string; kg: number }[];
  lastLogDay: string | null;
};

export type DietToday = {
  day: string;
  meals: string[];
  plate: string[];
  water: number;
  avoided: boolean | null;
  weightKg: number | null;
  note: string | null;
};

export type MyDietPlanView = HomePlanBase & {
  foodTypeLabel: string;
  progress: DietProgressView;
  meals: DietMealView[];
  avoid: { key: string; label: string }[];
  enjoy: { key: string; label: string }[];
  waterGlasses: number;
  today: DietToday;
};

export type MyDietView = {
  lang: "en" | "hi";
  today: string;
  todayLabel: string;
  plate: { key: string; label: string; hint: string }[];
  active: MyDietPlanView[];
  past: MyDietPlanView[];
};

export type DietLogInput = {
  mealId?: string;
  done?: boolean;
  plate?: string[];
  water?: number;
  avoided?: boolean | null;
  weightKg?: number | null;
  note?: string;
};

export type DietLogResult = {
  today: DietToday;
  state: "full" | "partly" | "none";
  allMeals: boolean;
  balanced: boolean;
};

export type PlanCertificateView = {
  id: string;
  kind: HomePlanKind;
  kindLabel: string;
  title: string;
  patientName: string;
  doctorName: string;
  startsLabel: string;
  endsLabel: string;
  days: number;
  logged: number;
  highlights: string[];
  issuedLabel: string;
};

type DoctorPlanBase = {
  id: string;
  appointmentId: string | null;
  title: string;
  weeks: number;
  startsOn: string;
  startsLabel: string;
  endsOn: string;
  endsLabel: string;
  /** active | done | stopped */
  status: string;
  finished: boolean;
  sentAt: string | null;
  patientName: string;
  forName: string | null;
  lastLogLabel: string | null;
};

export type DoctorExercisePlanView = DoctorPlanBase & {
  daysPerWeek: number;
  itemViews: ExerciseItemView[];
  progress: ExerciseProgressView;
  alert: {
    kind: "high" | "rising" | "hurt";
    label: string;
    day: string;
    dayLabel: string;
    pain: number | null;
    exercise: string | null;
    note: string | null;
  } | null;
};

export type DoctorDietPlanView = DoctorPlanBase & {
  foodTypeLabel: string;
  mealViews: DietMealView[];
  waterGlasses: number;
  progress: DietProgressView;
  quiet: boolean;
  lastNote: { day: string; dayLabel: string; text: string } | null;
};

export type ClinicHomePlanRowView = {
  id: string;
  kind: HomePlanKind;
  title: string;
  patient: string;
  doctor: string;
  startsLabel: string;
  endsLabel: string;
  dayNumber: number;
  totalDays: number;
  logged: number;
  adherence: number | null;
  lastLogLabel: string | null;
  quiet: boolean;
  status: "active" | "finished" | "done" | "stopped" | "upcoming";
};

export type ClinicHomePlansView = {
  today: string;
  todayLabel: string;
  totals: {
    running: number;
    exercise: number;
    diet: number;
    quiet: number;
    onTrack: number;
    adherence: number | null;
    finished: number;
  };
  byDoctor: {
    doctorProfileId: string;
    name: string;
    plans: number;
    running: number;
    exercise: number;
    diet: number;
    quiet: number;
    adherence: number | null;
  }[];
  plans: ClinicHomePlanRowView[];
};

// ---------------------------------------------------------------------------
// Plan M: care for older parents at home

export type CheckinFeeling =
  | "tired"
  | "dizzy"
  | "pain"
  | "fever"
  | "breathless"
  | "chest"
  | "low"
  | "sleep"
  | "fall";
export type CheckinState = "done" | "off" | "waiting" | "due" | "late";

export type CheckinView = {
  name: string;
  today: string;
  todayLabel: string;
  setup: {
    active: boolean;
    dueMinute: number;
    dueLabel: string;
    alertLabel: string;
    sinceLabel: string;
    setByHelper: boolean;
  } | null;
  state: CheckinState;
  todayCheckin: {
    status: "ok" | "unwell";
    feelings: CheckinFeeling[];
    note: string | null;
    timeLabel: string;
    byName: string | null;
    byMe: boolean;
  } | null;
  streak: number;
  days30: { day: string; label: string; state: "ok" | "unwell" | "open" | "missed" | "off" }[];
  checked30: number;
  of30: number;
  unwell: { day: string; dayLabel: string; feelings: CheckinFeeling[]; note: string | null }[];
  helpers: { name: string; relation: string }[];
  dueChoices: { value: number; label: string }[];
  feelings: CheckinFeeling[];
  urgent: CheckinFeeling[];
};

export type FallPlace = "bathroom" | "bedroom" | "stairs" | "kitchen" | "living" | "outside" | "other";
export type FallHurt = "none" | "minor" | "care";
export type SafetyAnswer = "yes" | "no" | "na";
export type SafetyRoom = "floors" | "bathroom" | "stairs" | "bedroom" | "kitchen" | "help";

export type FallsView = {
  name: string;
  firstName: string;
  self: boolean;
  today: string;
  todayLabel: string;
  falls: {
    id: string;
    day: string;
    dayLabel: string;
    timeLabel: string | null;
    place: FallPlace;
    placeLabel: string;
    hurt: FallHurt;
    hurtLabel: string;
    gotUp: boolean;
    note: string | null;
    byName: string | null;
    byMe: boolean;
  }[];
  fallsYear: number;
  safety: {
    answers: Record<string, SafetyAnswer>;
    answered: number;
    total: number;
    safe: number;
    of: number;
    toFix: string[];
    updatedLabel: string | null;
  };
  risk: {
    last: { score: number; atRisk: boolean; dayLabel: string; yes: string[] } | null;
    due: boolean;
    nextLabel: string | null;
    history: { score: number; dayLabel: string }[];
  };
  balance: {
    suggest: boolean;
    hasPlan: boolean;
    title: string;
    titleHi: string;
    exercises: { key: string; title: string; titleHi: string }[];
  };
  helpers: { name: string; relation: string }[];
  places: { key: FallPlace; label: string }[];
  hurts: { key: FallHurt; label: string }[];
  rooms: { key: SafetyRoom; label: string; labelHi: string }[];
  items: { key: string; room: SafetyRoom; text: string; textHi: string }[];
  questions: { key: string; points: number; text: string; textHi: string }[];
  riskCut: number;
};

export type FallsAction =
  | {
      action: "fall";
      fall: { day?: string; minute?: number | null; place: FallPlace; hurt?: FallHurt; gotUp?: boolean; note?: string };
    }
  | { action: "removeFall"; fallId: string }
  | { action: "safety"; answers: Record<string, SafetyAnswer> }
  | { action: "risk"; yes: string[] };

export type OlderCallOutcome = "fine" | "needs_visit" | "booked" | "no_answer" | "message";
export type OlderFlagKey = "fall" | "fallSerious" | "risk" | "unwell" | "missed" | "riskDue";

export type OlderPatientRow = {
  patientUserId: string;
  patientKey: string;
  name: string;
  phone: string | null;
  doctor: string;
  flags: { key: OlderFlagKey; text: string }[];
  weight: number;
  usesCheckin: boolean;
  lastCall: {
    outcome: OlderCallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

export type OlderCareCounts = {
  tracked: number;
  usingCheckin: number;
  flagged: number;
  falls30: number;
  highRisk: number;
  callsMonth: number;
};

export type DoctorOlderCareView = {
  todayLabel: string;
  flagged: OlderPatientRow[];
  called: OlderPatientRow[];
  counts: OlderCareCounts;
  byOutcome: { key: OlderCallOutcome; label: string; count: number }[];
  outcomes: { key: OlderCallOutcome; label: string }[];
};

export type ClinicOlderCareView = {
  monthLabel: string;
  counts: OlderCareCounts & { fallsMonth: number };
  byOutcome: { key: OlderCallOutcome; label: string; count: number }[];
  perDoctor: { doctor: string; tracked: number; flagged: number; calls: number }[];
  flagged: OlderPatientRow[];
};

// ---------------------------------------------------------------------------
// Plan N: quit tobacco

export type QuitProduct = "cigarette" | "bidi" | "smokeless" | "paan";
export type QuitReason = "family" | "child" | "money" | "breath" | "heart" | "mouth" | "fitness" | "doctor";
export type QuitTrigger = "tea" | "meals" | "waking" | "stress" | "friends" | "alcohol" | "boredom" | "work";
export type QuitStatus = "free" | "slip" | "used";
export type StayAnswer = "free" | "slips" | "using";

export type QuitView = {
  name: string;
  firstName: string;
  today: string;
  todayLabel: string;
  helpers: { name: string; relation: string }[];
  products: { key: QuitProduct; label: string }[];
  reasons: QuitReason[];
  triggers: QuitTrigger[];
  quitline: { number: string; tel: string };
  milestones: number[];
  plan: {
    products: QuitProduct[];
    productLabels: string[];
    perDay: number;
    costPerDay: number;
    quitDate: string;
    quitDateLabel: string;
    reasons: QuitReason[];
    status: "active" | "ended";
    attempt: number;
    familyNotes: boolean;
    slipAlerts: boolean;
    smokes: boolean;
  } | null;
  progress: {
    started: boolean;
    daysToGo: number;
    sinceQuit: number;
    freeDays: number;
    slips: number;
    usedDays: number;
    streak: number;
    moneySaved: number;
    moneyLabel: string;
    notUsed: number;
    milestone: number | null;
    next: number | null;
    nextIn: number | null;
  } | null;
  todayDay: { status: QuitStatus; cravings: number; triggers: QuitTrigger[]; note: string | null } | null;
  yesterdayOpen: boolean;
  last14: { day: string; label: string; state: "before" | "open" | "blank" | QuitStatus; cravings: number | null }[];
  topTriggers: { key: QuitTrigger; count: number }[];
  timeline: {
    key: string;
    day: number;
    when: string;
    whenHi: string;
    text: string;
    textHi: string;
    dateLabel: string;
    reached: boolean;
  }[];
  certificate: { reached: string; reachedLabel: string } | null;
  stayCheck: { checkpoint: 6 | 12; label: string } | null;
  stays: { checkpoint: number; answer: StayAnswer; answerLabel: string; dayLabel: string }[];
  points: number;
};

export type QuitAction =
  | {
      action: "setup";
      products: QuitProduct[];
      perDay: number;
      costPerDay: number;
      quitDate: string;
      reasons: QuitReason[];
    }
  | {
      action: "day";
      day?: string;
      status: QuitStatus;
      cravings?: number;
      triggers?: QuitTrigger[];
      note?: string;
    }
  | { action: "settings"; familyNotes?: boolean; slipAlerts?: boolean }
  | { action: "restart"; quitDate: string }
  | { action: "end" }
  | { action: "stay"; checkpoint: 6 | 12; answer: StayAnswer };

export type QuitState = "using" | "slipping" | "quiet" | "onTrack" | "notStarted" | "ended";
export type QuitCallOutcome = "well" | "hard" | "using" | "no_answer" | "message";
export type DependenceLevel = "veryLow" | "low" | "medium" | "high" | "veryHigh";

export type QuitPatientRow = {
  patientUserId: string;
  name: string;
  phone: string | null;
  products: string[];
  perDay: number;
  quitDateLabel: string;
  attempt: number;
  state: QuitState;
  stateLabel: string;
  weight: number;
  sinceQuit: number;
  daysToGo: number;
  freeDays: number;
  streak: number;
  slips14: number;
  dependence: { score: number; level: DependenceLevel; label: string; dayLabel: string | null } | null;
  startedByYou: boolean;
  stay: { checkpoint: number; answer: StayAnswer; label: string } | null;
  lastCall: {
    outcome: QuitCallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

export type DoctorQuitCareView = {
  todayLabel: string;
  today: string;
  needCall: QuitPatientRow[];
  others: QuitPatientRow[];
  counts: {
    trying: number;
    onTrack: number;
    needCall: number;
    startedByYou: number;
    callsMonth: number;
    quit30: number | null;
    eligible30: number;
  };
  startable: { patientUserId: string; name: string; visitLabel: string; hasPlan: boolean }[];
  products: { key: QuitProduct; label: string }[];
  reasons: QuitReason[];
  questions: { key: string; text: string; options: string[] }[];
  outcomes: { key: QuitCallOutcome; label: string }[];
};

export type DoctorQuitAction =
  | {
      action: "start";
      patientUserId: string;
      products: QuitProduct[];
      perDay: number;
      costPerDay: number;
      quitDate: string;
      reasons: QuitReason[];
      answers?: Record<string, number>;
    }
  | { action: "dependence"; patientUserId: string; answers: Record<string, number> }
  | { action: "call"; patientUserId: string; outcome: QuitCallOutcome; note?: string };

export type QuitRateStats = {
  trying: number;
  onTrack: number;
  needHelp: number;
  eligible30: number;
  quit30: number;
  rate30: number | null;
  eligible90: number;
  quit90: number;
  rate90: number | null;
  stay6: { asked: number; free: number };
  stay12: { asked: number; free: number };
};

export type ClinicQuitCareView = {
  monthLabel: string;
  totals: QuitRateStats & { started: number; callsMonth: number };
  byOutcome: { key: QuitCallOutcome; label: string; count: number }[];
  perDoctor: (QuitRateStats & { doctor: string; started: number; calls: number })[];
  camp: { kind: string; topic: string; title: string; summary: string; details: string; audience: string };
};

// Plan O: breathing companion (asthma and COPD).
export type BreatheCondition = "asthma" | "copd" | "other";
export type BreatheInhaler = "mdi" | "spacer" | "dpi" | "nebuliser";
export type BreatheTrigger =
  | "dust"
  | "smoke"
  | "cold"
  | "exercise"
  | "pollen"
  | "cold_virus"
  | "smells"
  | "pets";
export type BreatheFeel = "fine" | "tight" | "bad";
export type BreatheRedFlag =
  | "not_helping"
  | "hard_to_talk"
  | "blue_lips"
  | "breathless_rest";
export type BreatheZone = "green" | "amber" | "red";
export type BreatheControlQ = "day" | "night" | "reliever" | "limit";
export type BreatheControl = "well" | "partly" | "poor";
export type BreatheTechniqueType = "mdi" | "spacer" | "dpi";

export type BreatheZoneText = {
  means: string;
  meansHi: string;
  steps: string[];
  stepsHi: string[];
};

export type BreatheView = {
  firstName: string;
  today: string;
  todayLabel: string;
  helpers: { name: string; relation: string | null }[];
  conditions: BreatheCondition[];
  inhalers: BreatheInhaler[];
  triggers: BreatheTrigger[];
  feels: BreatheFeel[];
  redFlags: BreatheRedFlag[];
  relievers: string[];
  preventers: string[];
  zoneText: Record<BreatheZone, BreatheZoneText>;
  controlQs: BreatheControlQ[];
  emergency: { number: string; tel: string };
  plan: {
    condition: BreatheCondition;
    reliever: string;
    preventer: string | null;
    preventerDose: string | null;
    inhalers: BreatheInhaler[];
    bestPeakFlow: number | null;
    peakZones: { amber: number; red: number } | null;
    triggers: BreatheTrigger[];
    amberNote: string | null;
    redNote: string | null;
    doctorPhone: string | null;
    redAlerts: boolean;
    status: "active" | "ended";
    startLabel: string;
  } | null;
  todayDay: {
    feel: BreatheFeel;
    zone: BreatheZone;
    relieverPuffs: number;
    nightWaking: boolean;
    peakFlow: number | null;
    redFlags: BreatheRedFlag[];
    triggers: BreatheTrigger[];
    note: string | null;
  } | null;
  yesterdayOpen: boolean;
  week: {
    logged: number;
    green: number;
    amber: number;
    red: number;
    relieverDays: number;
    relieverPuffs: number;
    nights: number;
  } | null;
  reviewHint: boolean;
  last14: {
    day: string;
    label: string;
    state: "before" | "open" | "blank" | BreatheZone;
    puffs: number | null;
  }[];
  topTriggers: { key: BreatheTrigger; count: number }[];
  technique: {
    types: BreatheTechniqueType[];
    guides: {
      type: BreatheTechniqueType;
      steps: { key: string; text: string; textHi: string }[];
    }[];
    lastType: string | null;
    lastDay: string | null;
    lastLabel: string | null;
    lastMissed: string[];
    due: boolean;
  } | null;
  control: {
    month: string;
    score: number;
    level: BreatheControl;
    answers: Record<BreatheControlQ, boolean>;
  } | null;
  controlDue: boolean;
  controls: { month: string; score: number; level: BreatheControl }[];
};

export type BreathePlanFields = {
  condition: BreatheCondition;
  reliever: string;
  preventer?: string;
  preventerDose?: string;
  inhalers: BreatheInhaler[];
  bestPeakFlow?: number | null;
  triggers?: BreatheTrigger[];
  amberNote?: string;
  redNote?: string;
  doctorPhone?: string;
};

export type BreatheAction =
  | ({ action: "setup" } & BreathePlanFields)
  | {
      action: "day";
      day?: string;
      feel: BreatheFeel;
      relieverPuffs?: number;
      nightWaking?: boolean;
      peakFlow?: number | null;
      redFlags?: BreatheRedFlag[];
      triggers?: BreatheTrigger[];
      note?: string;
    }
  | { action: "technique"; type: BreatheTechniqueType; done: string[] }
  | { action: "control"; answers: Record<BreatheControlQ, boolean> }
  | { action: "settings"; redAlerts: boolean }
  | { action: "end" };

export type BreatheState =
  | "red"
  | "poor"
  | "reliever"
  | "amber"
  | "quiet"
  | "steady"
  | "ended";
export type BreatheCallOutcome =
  | "well"
  | "advice"
  | "visit"
  | "no_answer"
  | "message";

export type BreathePatientRow = {
  patientUserId: string;
  name: string;
  phone: string | null;
  condition: string;
  conditionLabel: string;
  reliever: string;
  preventer: string | null;
  preventerDose: string | null;
  inhalers: string[];
  bestPeakFlow: number | null;
  amberNote: string | null;
  redNote: string | null;
  doctorPhone: string | null;
  state: BreatheState;
  stateLabel: string;
  weight: number;
  week: {
    logged: number;
    green: number;
    amber: number;
    red: number;
    relieverDays: number;
    relieverPuffs: number;
    nights: number;
  };
  last14: { day: string; label: string; zone: string | null }[];
  lastRedLabel: string | null;
  topTriggers: { key: string; label: string; days: number }[];
  control: {
    score: number;
    level: BreatheControl;
    label: string;
    dayLabel: string;
  } | null;
  techniqueMissed: number;
  techniqueLabel: string | null;
  startedByYou: boolean;
  reviewedLabel: string | null;
  reviewDue: boolean;
  lastCall: {
    outcome: BreatheCallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

export type DoctorBreatheCareView = {
  todayLabel: string;
  needCall: BreathePatientRow[];
  others: BreathePatientRow[];
  counts: {
    active: number;
    steady: number;
    needCall: number;
    redWeek: number;
    reviewDue: number;
    startedByYou: number;
    callsMonth: number;
    wellControlled: number | null;
    checked: number;
  };
  startable: { patientUserId: string; name: string; visitLabel: string }[];
  conditions: { key: BreatheCondition; label: string }[];
  inhalers: { key: BreatheInhaler; label: string }[];
  triggers: { key: BreatheTrigger; label: string }[];
  relievers: string[];
  preventers: string[];
  outcomes: { key: BreatheCallOutcome; label: string }[];
};

export type DoctorBreatheAction =
  | ({ action: "start"; patientUserId: string } & BreathePlanFields)
  | {
      action: "review";
      patientUserId: string;
      preventer?: string;
      preventerDose?: string;
      bestPeakFlow?: number | null;
      amberNote?: string;
      redNote?: string;
      doctorPhone?: string;
    }
  | {
      action: "call";
      patientUserId: string;
      outcome: BreatheCallOutcome;
      note?: string;
    };

export type BreatheCareStats = {
  active: number;
  asthma: number;
  copd: number;
  steady: number;
  needHelp: number;
  redWeek: number;
  reviewDue: number;
  checked: number;
  well: number;
  partly: number;
  poor: number;
  wellRate: number | null;
};

export type ClinicBreatheCareView = {
  monthLabel: string;
  totals: BreatheCareStats & { started: number; callsMonth: number };
  byOutcome: { key: BreatheCallOutcome; label: string; count: number }[];
  perDoctor: (BreatheCareStats & {
    doctor: string;
    started: number;
    calls: number;
  })[];
  camp: { title: string; summary: string; topic: string };
};

// Plan P: Calm mind, a mood and sleep companion.
export type MindMood = 1 | 2 | 3 | 4 | 5;
export type MindTag =
  | "work"
  | "family"
  | "health"
  | "money"
  | "sleep"
  | "study"
  | "friends"
  | "lonely";
export type MindRested = "tired" | "okay" | "fresh";
export type MindCheckQ = "phq1" | "phq2" | "gad1" | "gad2";
export type MindCheckLevel = "fine" | "mood" | "worry" | "both";
export type MindHelpReason = "veryLow" | "lowRun" | "check";

export type MindWeek = {
  logged: number;
  avgMood: number | null;
  lowDays: number;
  goodDays: number;
  nights: number;
  sleepAvg: number | null;
  tiredDays: number;
  bedSpread: number | null;
  regular: boolean | null;
};

export type MindBreathingPattern = {
  key: "box" | "478";
  phases: { phase: "in" | "hold" | "out"; secs: number }[];
};

export type MindCheckRow = {
  day: string;
  dayLabel: string;
  phqScore: number;
  gadScore: number;
  level: MindCheckLevel;
};

export type MindView = {
  firstName: string;
  today: string;
  todayLabel: string;
  yesterday: string;
  yesterdayLabel: string;
  helpers: { name: string; relation: string | null }[];
  moods: MindMood[];
  tags: MindTag[];
  rested: MindRested[];
  checkQs: MindCheckQ[];
  checkCutoff: number;
  helpline: { name: string; number: string; tel: string };
  breathing: MindBreathingPattern[];
  grounding: { count: number; text: string; textHi: string }[];
  sleepTips: { text: string; textHi: string }[];
  settings: {
    started: boolean;
    reminderTime: string | null;
    familyAlerts: boolean;
    shareDoctors: boolean;
    shareFamily: boolean;
    startLabel: string | null;
  };
  todayDay: {
    mood: MindMood;
    tags: MindTag[];
    note: string | null;
    bedtime: string | null;
    wakeTime: string | null;
    sleepMinutes: number | null;
    rested: MindRested | null;
  } | null;
  yesterdayOpen: boolean;
  week: MindWeek;
  last30: {
    day: string;
    label: string;
    mood: MindMood | null;
    state: "mood" | "before" | "open" | "blank";
  }[];
  topTags: { key: MindTag; count: number }[];
  lastCheck: MindCheckRow | null;
  checkDue: boolean;
  checks: MindCheckRow[];
  help: MindHelpReason | null;
};

export type MindAction =
  | {
      action: "day";
      day?: string;
      mood: MindMood;
      tags?: MindTag[];
      note?: string;
      bedtime?: string | null;
      wakeTime?: string | null;
      rested?: MindRested | null;
    }
  | { action: "check"; answers: Record<MindCheckQ, number> }
  | {
      action: "settings";
      reminderTime?: string | null;
      familyAlerts?: boolean;
      shareDoctors?: boolean;
      shareFamily?: boolean;
    };

export type MindState =
  | "check_high"
  | "rising"
  | "low_run"
  | "poor_sleep"
  | "quiet"
  | "steady";
export type MindCallOutcome =
  | "well"
  | "support"
  | "visit"
  | "referred"
  | "no_answer"
  | "message";

export type MindCareCheck = {
  phqScore: number;
  gadScore: number;
  total: number;
  level: MindCheckLevel;
  levelLabel: string;
  dayLabel: string;
};

export type MindPatientRow = {
  patientUserId: string;
  name: string;
  phone: string | null;
  state: MindState;
  stateLabel: string;
  weight: number;
  week: MindWeek;
  last14: { day: string; label: string; mood: number | null }[];
  topTags: { key: string; label: string; days: number }[];
  lastCheck: MindCareCheck | null;
  prevCheck: MindCareCheck | null;
  startedByYou: boolean;
  lastCall: {
    outcome: MindCallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

export type DoctorMindCareView = {
  todayLabel: string;
  needCall: MindPatientRow[];
  others: MindPatientRow[];
  notSharing: { patientUserId: string; name: string; startedLabel: string }[];
  counts: {
    sharing: number;
    notSharing: number;
    needCall: number;
    checkHigh: number;
    lowRun: number;
    poorSleep: number;
    steady: number;
    settledRate: number | null;
    startedByYou: number;
    callsMonth: number;
  };
  startable: { patientUserId: string; name: string; visitLabel: string }[];
  outcomes: { key: MindCallOutcome; label: string }[];
  tags: { key: MindTag; label: string }[];
};

export type DoctorMindAction =
  | { action: "start"; patientUserId: string }
  | {
      action: "call";
      patientUserId: string;
      outcome: MindCallOutcome;
      note?: string;
    };

export type MindCareStats = {
  using: number;
  sharing: number;
  active: number;
  checkHigh: number;
  lowRun: number;
  poorSleep: number;
  steady: number;
  checkAvgMonth: number | null;
  checkAvgLastMonth: number | null;
  sleepAvg: number | null;
};

export type ClinicMindCareView = {
  monthLabel: string;
  totals: MindCareStats & { started: number; callsMonth: number };
  byOutcome: { key: MindCallOutcome; label: string; count: number }[];
  perDoctor: (MindCareStats & {
    doctor: string;
    started: number;
    calls: number;
  })[];
  camp: {
    kind: string;
    topic: string;
    title: string;
    summary: string;
    details: string;
    audience: string;
  };
};

// Plan Q: Steady sugar (diabetes and BP companion)

export type SugarCondition = "diabetes" | "bp";
export type SgContext = "fasting" | "after_meal" | "random";
export type SgLevel = "low" | "in" | "high" | "check";
export type SugarAlert = "lowSugar" | "highSugar" | "highBp" | "lowBp";

export type SugarTargets = {
  fastingLow: number;
  fastingHigh: number;
  afterMealHigh: number;
  sysHigh: number;
  diaHigh: number;
};
export type SugarTargetKey = keyof SugarTargets;
export type SugarTargetLimits = Record<SugarTargetKey, [number, number]>;

export type SugarTip = { key: string; text: string; textHi: string };

export type SugarReadingRow = {
  id: string;
  type: "sugar" | "bp";
  value: number;
  value2: number | null;
  context: SgContext | null;
  day: string;
  dayLabel: string;
  time: string;
  level: SgLevel;
};

export type SugarWeek = {
  daysLogged: number;
  sugar: {
    count: number;
    inRange: number;
    pct: number | null;
    lows: number;
    veryHigh: number;
    avgFasting: number | null;
    avgAfterMeal: number | null;
  };
  bp: {
    count: number;
    inRange: number;
    pct: number | null;
    avgSys: number | null;
    avgDia: number | null;
    veryHigh: number;
  };
};

export type SugarView = {
  firstName: string;
  today: string;
  todayLabel: string;
  helpers: { name: string; relation: string }[];
  conditionsList: SugarCondition[];
  contexts: SgContext[];
  defaults: SugarTargets;
  targetLimits: SugarTargetLimits;
  lowSteps: SugarTip[];
  swaps: SugarTip[];
  footSteps: SugarTip[];
  a1cTarget: number;
  plan: {
    active: boolean;
    conditions: SugarCondition[];
    lowRisk: boolean;
    targets: SugarTargets;
    targetsBy: string | null;
    reminderTime: string | null;
    familyAlerts: boolean;
    shareFamily: boolean;
    startLabel: string;
  } | null;
  todayReadings: SugarReadingRow[];
  recent: SugarReadingRow[];
  alert: SugarAlert | null;
  week: SugarWeek;
  last30: {
    day: string;
    label: string;
    sugar: SgLevel | null;
    bp: SgLevel | null;
    state: "logged" | "before" | "open" | "blank";
  }[];
  chart: {
    from: string;
    to: string;
    sugar: SugarReadingRow[];
    bp: SugarReadingRow[];
  };
  hba1c: {
    last: { value: number; dayLabel: string } | null;
    history: { value: number; dayLabel: string }[];
    dueLabel: string | null;
    due: boolean;
  };
  foot: {
    lastLabel: string | null;
    lastResult: "ok" | "concern" | null;
    doneToday: boolean;
    due: boolean;
  };
  eye: { lastLabel: string | null; due: boolean };
};

export type SugarAction =
  | { action: "setup"; conditions: SugarCondition[]; lowRisk?: boolean }
  | {
      action: "reading";
      type: "sugar" | "bp";
      value: number;
      value2?: number | null;
      context?: SgContext | null;
      takenAt?: string | null;
    }
  | { action: "hba1c"; value: number; takenOn: string }
  | { action: "foot"; result: "ok" | "concern" }
  | { action: "eye"; day?: string }
  | { action: "targets"; targets: Partial<SugarTargets> }
  | {
      action: "settings";
      reminderTime?: string | null;
      familyAlerts?: boolean;
      shareFamily?: boolean;
    }
  | { action: "stop" }
  | { action: "restart" };

export type SugarState =
  | "low"
  | "very_high"
  | "out_of_range"
  | "quiet"
  | "steady"
  | "new"
  | "ended";
export type SugarCallOutcome =
  | "well"
  | "advice"
  | "medicine"
  | "visit"
  | "no_answer"
  | "message";

export type SugarLatest = {
  value: number;
  value2: number | null;
  context: string | null;
  level: SgLevel;
  levelLabel: string;
  dayLabel: string;
  time: string;
} | null;

export type SugarPatientRow = {
  patientUserId: string;
  name: string;
  phone: string | null;
  conditions: SugarCondition[];
  conditionLabels: string[];
  lowRisk: boolean;
  targets: SugarTargets;
  targetsByYou: boolean;
  targetsByDoctor: boolean;
  state: SugarState;
  stateLabel: string;
  weight: number;
  sugar14: { count: number; pct: number | null };
  bp14: { count: number; pct: number | null };
  lows14: number;
  last14: { day: string; label: string; level: SgLevel | null }[];
  lastSugar: SugarLatest;
  lastBp: SugarLatest;
  hba1c: { value: number; dayLabel: string } | null;
  a1cDue: boolean;
  footConcern: string | null;
  startedByYou: boolean;
  lastCall: {
    outcome: SugarCallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

export type DoctorSugarCareView = {
  todayLabel: string;
  needCall: SugarPatientRow[];
  others: SugarPatientRow[];
  counts: {
    active: number;
    diabetes: number;
    bp: number;
    steady: number;
    needCall: number;
    lows: number;
    a1cDue: number;
    controlledRate: number | null;
    judged: number;
    startedByYou: number;
    callsMonth: number;
  };
  startable: { patientUserId: string; name: string; visitLabel: string }[];
  conditions: { key: SugarCondition; label: string }[];
  defaults: SugarTargets;
  targetLimits: SugarTargetLimits;
  outcomes: { key: SugarCallOutcome; label: string }[];
};

export type DoctorSugarAction =
  | {
      action: "start";
      patientUserId: string;
      conditions: SugarCondition[];
      lowRisk?: boolean;
      targets?: Partial<SugarTargets>;
    }
  | {
      action: "targets";
      patientUserId: string;
      targets: Partial<SugarTargets>;
    }
  | {
      action: "call";
      patientUserId: string;
      outcome: SugarCallOutcome;
      note?: string;
    };

export type SugarCareStats = {
  active: number;
  diabetes: number;
  bp: number;
  steady: number;
  needHelp: number;
  lows: number;
  sugarControlled: number | null;
  sugarJudged: number;
  bpControlled: number | null;
  bpJudged: number;
  a1cAvg: number | null;
  a1cCount: number;
  a1cDue: number;
};

export type ClinicSugarCareView = {
  monthLabel: string;
  controlledPct: number;
  totals: SugarCareStats & { started: number; callsMonth: number };
  byOutcome: { key: SugarCallOutcome; label: string; count: number }[];
  perDoctor: (SugarCareStats & {
    doctor: string;
    started: number;
    calls: number;
  })[];
  camp: {
    kind: string;
    topic: string;
    title: string;
    summary: string;
    details: string;
    audience: string;
  };
};

// Plan R: Easy joints (joint and back pain companion)

export type JtArea = "knee" | "back" | "neck" | "shoulder" | "hip" | "ankle";
export type JtWorse =
  | "stairs"
  | "sitting"
  | "standing"
  | "walking"
  | "bending"
  | "morning"
  | "cold";
export type JtStiffness = "none" | "short" | "long";
export type JtWalk = "easy" | "some" | "hard";
export type JtBand = "mild" | "moderate" | "severe";
export type JtRedFlag = "hot" | "fever" | "numb" | "bladder" | "fall" | "night";
export type JtAlert = "today" | "soon";
export type JtTrend = "better" | "same" | "worse";

export type JointEntry = {
  day: string;
  pain: number | null;
  band: JtBand | null;
  stiffness: JtStiffness | null;
  walk: JtWalk | null;
  exercised: boolean;
  flare: boolean;
  warnings: JtRedFlag[];
};

export type JointWeek = {
  daysNoted: number;
  avgPain: number | null;
  avgBand: JtBand | null;
  best: { day: string; label: string; pain: number } | null;
  worst: { day: string; label: string; pain: number } | null;
  exerciseDays: number;
  flareDays: number;
  prevAvg: number | null;
  trend: JtTrend | null;
};

export type JointExercise = {
  key: string;
  pose: string;
  title: string;
  titleHi: string;
  steps: string[];
  stepsHi: string[];
  dose: string;
  doseHi: string;
  caution: string | null;
  cautionHi: string | null;
};

export type JointsView = {
  firstName: string;
  today: string;
  todayLabel: string;
  yesterday: string;
  yesterdayLabel: string;
  helpers: { name: string; relation: string }[];
  areaList: { key: JtArea; label: string; labelHi: string }[];
  worseList: { key: JtWorse; text: string; textHi: string }[];
  stiffnessList: JtStiffness[];
  walkList: JtWalk[];
  redFlags: { key: JtRedFlag; today: boolean; text: string; textHi: string }[];
  flareSteps: { key: string; text: string; textHi: string }[];
  plan: {
    active: boolean;
    areas: JtArea[];
    worseWith: JtWorse[];
    exerciseTime: string | null;
    familyAlerts: boolean;
    shareFamily: boolean;
    startLabel: string;
    startedBy: string | null;
    reviewLabel: string | null;
  } | null;
  todayEntry: JointEntry | null;
  yesterdayEntry: JointEntry | null;
  alert: JtAlert | null;
  showFlare: boolean;
  last14: {
    day: string;
    label: string;
    band: JtBand | null;
    exercised: boolean;
    state: "noted" | "before" | "open" | "blank";
  }[];
  week: JointWeek;
  chart: {
    from: string;
    to: string;
    fromLabel: string;
    toLabel: string;
    points: { day: string; label: string; pain: number; index: number }[];
  };
  exercises: {
    area: JtArea;
    label: string;
    labelHi: string;
    items: JointExercise[];
  }[];
  doctorPlan: boolean;
  tips: {
    area: JtArea;
    label: string;
    labelHi: string;
    tips: { key: string; text: string; textHi: string }[];
  }[];
};

export type JointsAction =
  | { action: "setup"; areas: JtArea[]; worseWith?: JtWorse[] }
  | {
      action: "day";
      pain: number;
      stiffness?: JtStiffness | null;
      walk?: JtWalk | null;
      flare?: boolean;
      warnings?: JtRedFlag[];
      day?: string;
    }
  | { action: "exercised"; done: boolean; day?: string }
  | {
      action: "settings";
      exerciseTime?: string | null;
      familyAlerts?: boolean;
      shareFamily?: boolean;
    }
  | { action: "stop" }
  | { action: "restart" };

export type JointState =
  | "warning"
  | "rising"
  | "no_exercise"
  | "quiet"
  | "steady"
  | "new"
  | "ended";
export type JointCallOutcome =
  | "well"
  | "advice"
  | "exercises"
  | "visit"
  | "no_answer"
  | "message";

export type JointPatientRow = {
  patientUserId: string;
  name: string;
  phone: string | null;
  areas: JtArea[];
  areaLabels: string[];
  state: JointState;
  stateLabel: string;
  weight: number;
  avgPain: number | null;
  avgBand: JtBand | null;
  avgBandLabel: string | null;
  prevAvg: number | null;
  daysNoted: number;
  best: { label: string; pain: number } | null;
  worst: { label: string; pain: number } | null;
  exerciseDays: number;
  flareDays: number;
  warnings: { key: JtRedFlag; label: string }[];
  last14: {
    day: string;
    label: string;
    band: JtBand | null;
    pain: number | null;
    exercised: boolean;
  }[];
  reviewDay: string | null;
  reviewLabel: string | null;
  reviewDue: boolean;
  startedByYou: boolean;
  lastCall: {
    outcome: JointCallOutcome;
    outcomeLabel: string;
    note: string | null;
    dayLabel: string;
    byName: string;
    daysAgo: number;
  } | null;
};

export type DoctorJointCareView = {
  todayLabel: string;
  today: string;
  reviewMax: string;
  reviewMin: string;
  needCall: JointPatientRow[];
  others: JointPatientRow[];
  counts: {
    active: number;
    needCall: number;
    warning: number;
    rising: number;
    reviewDue: number;
    avgPain: number | null;
    avgBand: JtBand | null;
    judged: number;
    startedByYou: number;
    callsMonth: number;
  };
  startable: { patientUserId: string; name: string; visitLabel: string }[];
  areas: { key: JtArea; label: string }[];
  worse: { key: JtWorse; label: string }[];
  outcomes: { key: JointCallOutcome; label: string }[];
};

export type DoctorJointAction =
  | {
      action: "start";
      patientUserId: string;
      areas: JtArea[];
      worseWith?: JtWorse[];
      reviewDay?: string | null;
    }
  | { action: "review"; patientUserId: string; reviewDay: string | null }
  | {
      action: "call";
      patientUserId: string;
      outcome: JointCallOutcome;
      note?: string;
    };

export type JointCareStats = {
  active: number;
  avgPain: number | null;
  avgBand: JtBand | null;
  judged: number;
  warning: number;
  rising: number;
  needHelp: number;
  steady: number;
  reviewDue: number;
  exerciseAvg: number | null;
};

export type ClinicJointCareView = {
  monthLabel: string;
  totals: JointCareStats & { started: number; callsMonth: number };
  byOutcome: { key: JointCallOutcome; label: string; count: number }[];
  perDoctor: (JointCareStats & {
    doctor: string;
    started: number;
    calls: number;
  })[];
  camp: {
    kind: string;
    topic: string;
    title: string;
    summary: string;
    details: string;
    audience: string;
  };
};
