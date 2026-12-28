/**
 * Medical tourism. Every address answers not-found while the switch is off,
 * except `listMyTourismSharing` and `stopTourismSharing`, so that sharing can
 * always be stopped.
 */

type Request = <T>(path: string, init?: RequestInit) => Promise<T>;
type Json = (method: string, body?: unknown) => RequestInit;

export type TourismStatus =
  | "SUBMITTED"
  | "TRIAGE"
  | "PROVIDER_MATCHING"
  | "OPTIONS_READY"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "CLOSED"
  | "PAUSED"
  | "CANCELLED";

export type TourismMyCase = {
  id: string;
  reference: string;
  status: TourismStatus;
  myRole: "PATIENT" | "MEMBER";
  destinationCity: string | null;
  travelFrom: string | null;
  travelTo: string | null;
  createdAt: string;
  updatedAt: string;
  /** Null also when a helper may not see health details. */
  treatmentInterest: string | null;
  nextAction: string | null;
  nextActionDue: string | null;
};

export type TourismInvitation = {
  id: string;
  role: "CAREGIVER" | "COMPANION";
  patientName: string;
  seesDocuments: boolean;
  invitedAt: string;
};

export type TourismEvent = {
  id: string;
  type: string;
  data: unknown;
  byPatient: boolean;
  createdAt: string;
  doctorName?: string | null;
};

type TourismFeeTerms = {
  feePaise: number;
  gstPaise: number;
  /** 1800 = 18%. */
  gstRateBps: number;
  totalPaise: number;
  /** Percent of the total that comes back when the patient cancels. */
  refundNewPct: number;
  refundPlanningPct: number;
  refundConfirmedPct: number;
};
export type TourismFeeOffer = TourismFeeTerms & {
  /** Sent back with `startTourismFee`: the terms on the screen. */
  key: string;
  textVersion: string;
};
export type TourismFeeStatus =
  "PAID" | "REFUND_ON_WAY" | "REFUND_CHECK" | "PARTLY_REFUNDED" | "REFUNDED";
export type TourismFee = TourismFeeTerms & {
  id: string;
  status: TourismFeeStatus;
  paidAt: string | null;
  refundedPaise: number;
  invoiceId: string | null;
};
export type TourismFeeView = {
  /** Can be paid now. */
  offer: TourismFeeOffer | null;
  fees: TourismFee[];
  /** What comes back on cancelling now; null without a paid fee. */
  cancelRefundPaise: number | null;
};

export type TourismCase = {
  id: string;
  reference: string;
  /** COORDINATOR and OPS work at the desk on the web. */
  myRole: "PATIENT" | "MEMBER" | "COORDINATOR" | "OPS";
  status: TourismStatus;
  /** What the caller may set now; the app has no rules of its own. */
  nextStatuses: TourismStatus[];
  pausedFromStatus: TourismStatus | null;
  destinationCity: string | null;
  destinationCountry: string;
  travelFrom: string | null;
  travelTo: string | null;
  partySize: number;
  preferredLanguage: string | null;
  homeCountry: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  coordinatorName: string | null;
  accessibilityNeeds: string | null;
  treatmentInterest: string | null;
  summary: string | null;
  nextAction: string | null;
  nextActionDue: string | null;
  closureReason: string | null;
  createdAt: string;
  updatedAt: string;
  events: TourismEvent[];
};

export type TourismQuestion = {
  id: string;
  question: string;
  answer: string | null;
  askedAt: string;
  answeredAt: string | null;
};

export type TourismProviderKind = "DOCTOR" | "CLINIC" | "LAB";

/** What the provider gets, word for word. */
export type TourismRequestText = {
  reference: string;
  treatment: string | null;
  message: string | null;
  travelFrom: string | null;
  travelTo: string | null;
  preferredLanguage: string | null;
};

export type TourismOption = {
  id: string;
  service: string;
  minPaise: number;
  maxPaise: number;
  included: string | null;
  notIncluded: string | null;
  earliestDate: string;
  stayDays: number | null;
  validUntil: string;
  note: string | null;
  expired: boolean;
};

export type TourismRequestStatus =
  | "AWAITING_APPROVAL"
  | "REFUSED"
  | "SENT"
  | "QUESTION"
  | "OPTION"
  | "CHOSEN"
  | "NOT_CHOSEN"
  | "DECLINED"
  | "WITHDRAWN"
  | "CLOSED";

export type TourismRequest = TourismRequestText & {
  id: string;
  kind: TourismProviderKind;
  provider: { id: string; name: string; city: string | null; active: boolean };
  status: TourismRequestStatus;
  /** The provider can read it now. */
  visible: boolean;
  recordsWanted: boolean;
  recordsShared: boolean;
  questions: TourismQuestion[];
  option: TourismOption | null;
};

export type TourismBooking = {
  kind: "appointment" | "lab";
  status: string;
  startsAt: string;
  endsAt: string;
  providerName: string;
  place: string | null;
};
export type TourismLinkedBooking = TourismBooking & {
  linkId: string;
  requestId: string | null;
};
export type TourismBookingChoices = {
  bookings: (TourismBooking & { id: string })[];
  pages: { name: string; href: string }[];
};

export type TourismPartnerType =
  "TRAVEL_AGENT" | "HOTEL" | "TRANSPORT" | "LOCAL_HELPER" | "INTERPRETER";
export type TourismPartnerProgress =
  "CONFIRMED" | "IN_PROGRESS" | "DONE" | "CANNOT";

/** What the partner gets, word for word. */
export type TourismPartnerText = {
  reference: string;
  service: TourismPartnerType;
  city: string | null;
  dateFrom: string | null;
  dateTo: string | null;
  travellers: number | null;
  language: string | null;
  message: string | null;
  accessibilityNeeds: string | null;
};

export type TourismQuote = {
  id: string;
  totalPaise: number;
  dateFrom: string;
  dateTo: string;
  included: string | null;
  notIncluded: string | null;
  cancellation: string | null;
  validUntil: string;
  expired: boolean;
};

export type TourismPartnerRequest = TourismPartnerText & {
  id: string;
  partner: { name: string | null; about: string | null; active: boolean };
  status: Exclude<TourismRequestStatus, "OPTION"> | "QUOTE";
  visible: boolean;
  questions: TourismQuestion[];
  quote: TourismQuote | null;
  progress: TourismPartnerProgress | null;
  progressAt: string | null;
  bookingReference: string | null;
  cannotReason: string | null;
  sharedPhone: string | null;
};

export type TourismConsent = {
  id: string;
  recipient: { kind: "doctor" | "clinic"; id: string; name: string };
  purpose: string;
  state: "active" | "on_hold" | "ended" | "stopped";
  records: { id: string; title: string; kind: string; recordDate: string }[];
  grantedAt: string;
  expiresAt: string;
  revokedAt: string | null;
};
export type TourismOpening = {
  recordId: string;
  doctorName: string | null;
  openedAt: string;
};

export type TourismPlanMoment = {
  /** UTC. */
  at: string;
  zone: string;
  /** YYYY-MM-DDTHH:mm on the clocks there. */
  local: string;
};

export type TourismPlanEntry = {
  source: "item" | "booking";
  id: string;
  type: "TRAVEL" | "STAY" | "TRANSPORT" | "APPOINTMENT" | "HELPER" | "OTHER";
  title: string | null;
  place: string | null;
  note: string | null;
  start: TourismPlanMoment;
  end: TourismPlanMoment | null;
  status: "PLANNED" | "CONFIRMED" | "DONE" | "CANCELLED" | null;
  service: {
    type: TourismPartnerType;
    name: string | null;
    active: boolean;
    progress: TourismPartnerProgress | null;
  } | null;
  booking: Pick<TourismBooking, "kind" | "status"> | null;
  overlaps: boolean;
};

export type TourismProviderRequest = TourismRequestText & {
  id: string;
  kind: TourismProviderKind;
  askedName: string;
  status: "SENT" | "QUESTION" | "OPTION" | "CHOSEN";
  receivedAt: string;
  visibleUntil: string;
  questions: TourismQuestion[];
  option: TourismOption | null;
  sharedRecords: unknown[];
};

export type TourismOptionInput = {
  service: string;
  minPaise: number;
  maxPaise: number;
  included: string;
  notIncluded: string;
  earliestDate: string;
  stayDays: number | null;
  validUntil: string;
  note: string;
  /** The estimate this one takes the place of. */
  replaces: string | null;
};

export type TourismSharedWithMe = {
  id: string;
  patientName: string;
  purpose: string;
  expiresAt: string;
  viaClinic: string | null;
  records: {
    id: string;
    title: string;
    kind: string;
    recordDate: string;
    url: string;
  }[];
};

export type TourismDeskRequest = TourismPartnerText & {
  id: string;
  status: "SENT" | "QUESTION" | "QUOTE" | "CHOSEN";
  receivedAt: string;
  visibleUntil: string;
  questions: TourismQuestion[];
  quote: TourismQuote | null;
  progress: TourismPartnerProgress | null;
  bookingReference: string | null;
  cannotReason: string | null;
  /** Only while the patient shares it. */
  phone: string | null;
};
export type TourismDeskPast = {
  reference: string;
  service: TourismPartnerType;
  quote: TourismQuote;
  progress: TourismPartnerProgress | null;
  bookingReference: string | null;
  cannotReason: string | null;
};
export type TourismPartnerDesk = {
  businessName: string | null;
  requests: TourismDeskRequest[];
  past: TourismDeskPast[];
};

export type TourismQuoteInput = {
  totalPaise: number;
  dateFrom: string;
  dateTo: string;
  validUntil: string;
  included: string;
  notIncluded: string;
  cancellation: string;
  replaces: string | null;
};

/** The version and language of the words the person ticked. */
type Agreed = { textVersion: string; textLanguage: string; confirmed: boolean };

export function tourismMethods(request: Request, json: Json) {
  const base = "/api/v1/tourism";
  const enc = encodeURIComponent;
  const send = <T = { ok: true }>(
    method: string,
    path: string,
    body?: unknown,
  ) => request<T>(`${base}/${path}`, json(method, body));
  return {
    // The patient and their helpers
    listTourismCases: () =>
      request<{ cases: TourismMyCase[] }>(`${base}/cases`),
    getTourismCase: (id: string) =>
      request<{ case: TourismCase }>(`${base}/cases/${enc(id)}`),
    /** On cancelling, `cancelRefundPaise` is the refund that was shown: 409 REFUND_CHANGED if it is another one by now. */
    moveTourismCase: (
      id: string,
      to: TourismStatus,
      cancelRefundPaise?: number | null,
    ) => send("POST", `cases/${enc(id)}/status`, { to, cancelRefundPaise }),
    /** Null for helpers. */
    getTourismFee: (id: string) =>
      request<{ fee: TourismFeeView | null }>(`${base}/cases/${enc(id)}/fee`),
    /** Pay with `simulatePaymentCapture` on the sandbox, else on `/pay/<paymentId>`. */
    startTourismFee: (
      id: string,
      input: {
        key: string;
        textVersion: string;
        textLanguage: string;
        confirmed: boolean;
      },
    ) =>
      request<{ paymentId: string; provider: string; totalPaise: number }>(
        `${base}/cases/${enc(id)}/fee`,
        json("POST", input),
      ),
    listTourismInvitations: () =>
      request<{ invitations: TourismInvitation[] }>(`${base}/invitations`),
    answerTourismInvitation: (id: string, answer: "accept" | "decline") =>
      send<{ caseId: string | null }>("POST", `invitations/${enc(id)}`, {
        answer,
      }),
    getTourismPlan: (id: string) =>
      request<{ canEdit: boolean; entries: TourismPlanEntry[] }>(
        `${base}/cases/${enc(id)}/itinerary`,
      ),

    // Requests to doctors, clinics and labs
    listTourismRequests: (caseId: string) =>
      request<{
        requests: TourismRequest[];
        bookings: TourismLinkedBooking[];
        lastDay: string;
      }>(`${base}/cases/${enc(caseId)}/requests`),
    approveTourismRequest: (id: string, agreed: Agreed) =>
      send("POST", `requests/${enc(id)}/approval`, { send: true, ...agreed }),
    refuseTourismRequest: (id: string) =>
      send("POST", `requests/${enc(id)}/approval`, { send: false }),
    takeBackTourismRequest: (id: string) =>
      send("DELETE", `requests/${enc(id)}/approval`),
    answerTourismRequest: (id: string, questionId: string, answer: string) =>
      send("POST", `requests/${enc(id)}/answer`, { questionId, answer }),
    decideTourismRequest: (
      id: string,
      answer: "choose" | "decline" | "undo",
      optionId: string,
    ) => send("POST", `requests/${enc(id)}/decision`, { answer, optionId }),
    getTourismBookingChoices: (id: string) =>
      request<TourismBookingChoices>(`${base}/requests/${enc(id)}/bookings`),
    linkTourismBooking: (id: string, bookingId: string) =>
      send("POST", `requests/${enc(id)}/bookings`, { bookingId }),
    unlinkTourismBooking: (linkId: string) =>
      send("DELETE", `booking-links/${enc(linkId)}`),

    // Requests to travel partners
    listTourismPartnerRequests: (caseId: string) =>
      request<{
        requests: TourismPartnerRequest[];
        lastDays: Record<string, string>;
      }>(`${base}/cases/${enc(caseId)}/partner-requests`),
    approveTourismPartnerRequest: (
      id: string,
      input: Agreed & { needs: string | null },
    ) =>
      send("POST", `partner-requests/${enc(id)}/approval`, {
        send: true,
        ...input,
      }),
    refuseTourismPartnerRequest: (id: string) =>
      send("POST", `partner-requests/${enc(id)}/approval`, { send: false }),
    takeBackTourismPartnerRequest: (id: string) =>
      send("DELETE", `partner-requests/${enc(id)}/approval`),
    answerTourismPartnerRequest: (
      id: string,
      questionId: string,
      answer: string,
    ) =>
      send("POST", `partner-requests/${enc(id)}/answer`, {
        questionId,
        answer,
      }),
    decideTourismPartnerRequest: (
      id: string,
      answer: "choose" | "decline",
      quoteId: string,
    ) =>
      send("POST", `partner-requests/${enc(id)}/decision`, { answer, quoteId }),
    shareTourismPhone: (id: string, input: Agreed & { phone: string }) =>
      send("POST", `partner-requests/${enc(id)}/phone`, input),
    stopTourismPhone: (id: string) =>
      send("DELETE", `partner-requests/${enc(id)}/phone`),

    // Record sharing
    listTourismConsents: (caseId: string) =>
      request<{
        consents: (TourismConsent & { openings: TourismOpening[] })[];
      }>(`${base}/cases/${enc(caseId)}/consents`),
    listMyTourismSharing: () =>
      request<{ consents: TourismConsent[] }>(`${base}/my-consents`),
    stopTourismSharing: (consentId: string) =>
      send("DELETE", `my-consents/${enc(consentId)}`),
    listTourismSharedWithMe: () =>
      request<{ shared: TourismSharedWithMe[] }>(`${base}/shared-with-me`),

    // Doctors, clinics and labs
    listTourismProviderRequests: (area: "doctor" | "clinic") =>
      request<{ requests: TourismProviderRequest[] }>(
        `${base}/provider-requests?area=${area}`,
      ),
    declineTourismProviderRequest: (id: string) =>
      send("POST", `provider-requests/${enc(id)}/decline`),
    askTourismProviderQuestion: (id: string, question: string) =>
      send("POST", `provider-requests/${enc(id)}/question`, { question }),
    sendTourismOption: (id: string, input: TourismOptionInput) =>
      send("POST", `provider-requests/${enc(id)}/option`, input),
    withdrawTourismOption: (id: string, optionId: string) =>
      send("DELETE", `provider-requests/${enc(id)}/option`, { optionId }),

    // Travel partners
    getMyTourismPartner: () =>
      request<{
        partner: {
          status: "DRAFT" | "SUBMITTED" | "APPROVED" | "REFUSED" | "SUSPENDED";
        } | null;
      }>(`${base}/partner`),
    listTourismDeskRequests: () =>
      request<TourismPartnerDesk>(`${base}/partner/requests`),
    declineTourismDeskRequest: (id: string) =>
      send("POST", `partner/requests/${enc(id)}/decline`),
    askTourismPartnerQuestion: (id: string, question: string) =>
      send("POST", `partner/requests/${enc(id)}/question`, { question }),
    sendTourismQuote: (id: string, input: TourismQuoteInput) =>
      send("POST", `partner/requests/${enc(id)}/quote`, input),
    withdrawTourismQuote: (id: string, quoteId: string) =>
      send("DELETE", `partner/requests/${enc(id)}/quote`, { quoteId }),
    setTourismProgress: (
      id: string,
      input: {
        from: TourismPartnerProgress | null;
        to: TourismPartnerProgress;
        bookingReference?: string;
        reason?: string;
      },
    ) => send("POST", `partner/requests/${enc(id)}/progress`, input),

    // Coordinators and Super Admins: the desk itself is on the web
    getTourismDeskCounts: () =>
      request<{ counts?: Record<string, number> }>(
        `${base}/desk/cases?limit=1`,
      ),
  };
}
