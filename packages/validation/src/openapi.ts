import { API_CATALOG, type ApiCatalogEntry } from "./api-catalog.generated";
import { z } from "zod";
import {
  availabilityQuerySchema,
  cancelAppointmentSchema,
  createHoldSchema,
  createWalkInSchema,
  dayQueueQuerySchema,
  queueTransitionSchema,
  rescheduleAppointmentSchema,
} from "./appointment";
import { bookingAssistantSchema } from "./assistant";
import {
  createConsentSchema,
  linkAbhaSchema,
  linkCareContextSchema,
} from "./abdm";
import { loginBodySchema, registerBodySchema } from "./auth";
import {
  doctorSearchQuerySchema,
  clinicSearchQuerySchema,
} from "./discovery";
import { createFamilyMemberSchema } from "./patient";
import {
  appointmentCheckoutSchema,
  refundPaymentSchema,
  subscriptionCheckoutSchema,
} from "./payment";
import { createPrescriptionSchema } from "./prescription";
import { createReviewSchema, reportReviewSchema } from "./review";
import { registerDeviceSchema } from "./device";
import { createApiKeySchema } from "./api-key";
import {
  createOauthClientSchema,
  createSandboxTenantSchema,
  oauthTokenRequestSchema,
  requestEinvoiceSchema,
} from "./oauth";
import {
  createWebhookEndpointSchema,
  updateWebhookEndpointSchema,
} from "./webhook";
import { joinWaitlistSchema } from "./waitlist";

type JsonSchema = Record<string, unknown>;

/** Mirrors `healthQuerySchema` without importing `./index` (avoids cycles). */
const healthQuerySchema = z.object({
  deep: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((v) => v === "1" || v === "true"),
});

const errorEnvelopeSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
  feature: z.string().optional(),
  current: z.number().optional(),
  limit: z.number().optional(),
  upgradeUrl: z.string().optional(),
});

/** Documented response DTOs (D-045) — wire shapes for partner codegen. */
const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.literal("docbook"),
  database: z.enum(["up", "down", "unknown"]),
  timestamp: z.string(),
});

const authSessionUserSchema = z.object({
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
  }),
});

const updatePreferredLocaleBodySchema = z.object({
  locale: z.enum([
    "en",
    "hi",
    "bn",
    "ta",
    "te",
    "mr",
    "gu",
    "kn",
    "ml",
    "pa",
  ]),
});

const meResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
    phone: z.string().nullable(),
    image: z.string().nullable(),
    preferredLocale: z.string().nullable(),
  }),
  roles: z.array(
    z.enum([
      "PATIENT",
      "DOCTOR",
      "CLINIC_OWNER",
      "CLINIC_STAFF",
      "SUPER_ADMIN",
      "DOCTOR_ASSISTANT",
      "TOURISM_COORDINATOR",
      "TOURISM_PARTNER",
    ]),
  ),
  patientProfileId: z.string().nullable(),
  doctorProfileId: z.string().nullable(),
  clinicMemberships: z.array(
    z.object({
      clinicId: z.string(),
      role: z.enum(["OWNER", "STAFF"]),
    }),
  ),
});

const appointmentSummarySchema = z.object({
  id: z.string(),
  status: z.string(),
  modality: z.string().optional(),
  paymentStatus: z.string().optional(),
  startsAt: z.string(),
  endsAt: z.string().optional(),
  feePaise: z.number().int().nullable().optional(),
  doctorProfileId: z.string().optional(),
  clinicBranchId: z.string().nullable().optional(),
  tokenNumber: z.number().int().nullable().optional(),
});

const slotSchema = z.object({
  startsAt: z.string(),
  endsAt: z.string(),
  feePaise: z.number().int().nullable(),
});

const availabilityResponseSchema = z.object({
  date: z.string().optional(),
  timezone: z.string().optional(),
  slots: z.array(slotSchema).optional(),
}).passthrough();

const apiKeyPublicSchema = z.object({
  id: z.string(),
  name: z.string(),
  keyPrefix: z.string(),
  scopes: z.array(z.string()),
  clinicId: z.string().nullable(),
  doctorProfileId: z.string().nullable(),
  lastUsedAt: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  revokedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  createdByUserId: z.string(),
});

const apiKeyCreatedSchema = z.object({
  apiKey: apiKeyPublicSchema,
  secret: z.string(),
});

const webhookEndpointPublicSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  secretPrefix: z.string(),
  events: z.array(z.string()),
  enabled: z.boolean(),
  clinicId: z.string().nullable(),
  doctorProfileId: z.string().nullable(),
  createdAt: z.string(),
  createdByUserId: z.string(),
});

const webhookEndpointCreatedSchema = z.object({
  endpoint: webhookEndpointPublicSchema,
  secret: z.string(),
});

const webhookDeliverySummarySchema = z.object({
  id: z.string(),
  deliveryId: z.string(),
  event: z.string(),
  status: z.enum(["PENDING", "SUCCESS", "FAILED", "DEAD"]),
  attempts: z.number().int(),
  responseStatus: z.number().int().nullable(),
  lastError: z.string().nullable(),
  createdAt: z.string(),
  completedAt: z.string().nullable().optional(),
});

const paymentSummarySchema = z.object({
  id: z.string(),
  status: z.string(),
  purpose: z.string().optional(),
  amountPaise: z.number().int().optional(),
  appointmentId: z.string().nullable().optional(),
  subscriptionId: z.string().nullable().optional(),
}).passthrough();

const lobbyResponseSchema = z.object({
  clinic: z.object({ name: z.string(), slug: z.string() }).passthrough(),
  branch: z.object({ name: z.string(), slug: z.string() }).passthrough(),
  date: z.string().optional(),
  queue: z.array(z.record(z.string(), z.unknown())).optional(),
}).passthrough();

const partnerEventPayloadSchema = z.object({
  id: z.string(),
  type: z.string(),
  createdAt: z.string(),
  data: z.record(z.string(), z.unknown()),
});

const okSchema = z.object({ ok: z.boolean() });

function zodToComponentSchema(schema: z.ZodType): JsonSchema {
  const json = z.toJSONSchema(schema, { io: "input" }) as JsonSchema;
  const { $schema: _drop, ...rest } = json;
  return rest;
}

function queryParamsFromSchema(
  schema: z.ZodType,
): Array<Record<string, unknown>> {
  const json = zodToComponentSchema(schema);
  const properties = (json.properties ?? {}) as Record<string, JsonSchema>;
  const required = new Set(
    Array.isArray(json.required) ? (json.required as string[]) : [],
  );
  return Object.entries(properties).map(([name, prop]) => ({
    name,
    in: "query",
    required: required.has(name),
    schema: prop,
  }));
}

function jsonBody(ref: string) {
  return {
    required: true,
    content: {
      "application/json": {
        schema: { $ref: `#/components/schemas/${ref}` },
      },
    },
  };
}

function jsonResponse(
  description: string,
  schema: JsonSchema | { $ref: string },
  status = "200",
) {
  return {
    [status]: {
      description,
      content: {
        "application/json": {
          schema,
        },
      },
    },
  };
}

function refResponse(description: string, ref: string, status = "200") {
  return jsonResponse(description, { $ref: `#/components/schemas/${ref}` }, status);
}

function pathId(name = "id") {
  return {
    name,
    in: "path" as const,
    required: true,
    schema: { type: "string" },
  };
}

const componentSchemas = {
  ErrorEnvelope: zodToComponentSchema(errorEnvelopeSchema),
  HealthQuery: zodToComponentSchema(healthQuerySchema),
  HealthResponse: zodToComponentSchema(healthResponseSchema),
  MeResponse: zodToComponentSchema(meResponseSchema),
  AuthSessionUser: zodToComponentSchema(authSessionUserSchema),
  UpdatePreferredLocale: zodToComponentSchema(updatePreferredLocaleBodySchema),
  AppointmentSummary: zodToComponentSchema(appointmentSummarySchema),
  AvailabilityResponse: zodToComponentSchema(availabilityResponseSchema),
  ApiKeyPublic: zodToComponentSchema(apiKeyPublicSchema),
  ApiKeyCreated: zodToComponentSchema(apiKeyCreatedSchema),
  WebhookEndpointPublic: zodToComponentSchema(webhookEndpointPublicSchema),
  WebhookEndpointCreated: zodToComponentSchema(webhookEndpointCreatedSchema),
  WebhookDeliverySummary: zodToComponentSchema(webhookDeliverySummarySchema),
  PaymentSummary: zodToComponentSchema(paymentSummarySchema),
  LobbyResponse: zodToComponentSchema(lobbyResponseSchema),
  PartnerEventPayload: zodToComponentSchema(partnerEventPayloadSchema),
  Ok: zodToComponentSchema(okSchema),
  DoctorSearchQuery: zodToComponentSchema(doctorSearchQuerySchema),
  ClinicSearchQuery: zodToComponentSchema(clinicSearchQuerySchema),
  AvailabilityQuery: zodToComponentSchema(availabilityQuerySchema),
  CreateHold: zodToComponentSchema(createHoldSchema),
  CancelAppointment: zodToComponentSchema(cancelAppointmentSchema),
  RescheduleAppointment: zodToComponentSchema(rescheduleAppointmentSchema),
  DayQueueQuery: zodToComponentSchema(dayQueueQuerySchema),
  CreateWalkIn: zodToComponentSchema(createWalkInSchema),
  QueueTransition: zodToComponentSchema(queueTransitionSchema),
  CreateFamilyMember: zodToComponentSchema(createFamilyMemberSchema),
  LinkAbha: zodToComponentSchema(linkAbhaSchema),
  LinkCareContext: zodToComponentSchema(linkCareContextSchema),
  CreateConsent: zodToComponentSchema(createConsentSchema),
  BookingAssistant: zodToComponentSchema(bookingAssistantSchema),
  AppointmentCheckout: zodToComponentSchema(appointmentCheckoutSchema),
  SubscriptionCheckout: zodToComponentSchema(subscriptionCheckoutSchema),
  RefundPayment: zodToComponentSchema(refundPaymentSchema),
  CreatePrescription: zodToComponentSchema(createPrescriptionSchema),
  CreateReview: zodToComponentSchema(createReviewSchema),
  ReportReview: zodToComponentSchema(reportReviewSchema),
  RegisterDevice: zodToComponentSchema(registerDeviceSchema),
  CreateApiKey: zodToComponentSchema(createApiKeySchema),
  CreateOauthClient: zodToComponentSchema(createOauthClientSchema),
  OauthTokenRequest: zodToComponentSchema(oauthTokenRequestSchema),
  RequestEinvoice: zodToComponentSchema(requestEinvoiceSchema),
  CreateSandboxTenant: zodToComponentSchema(createSandboxTenantSchema),
  CreateWebhookEndpoint: zodToComponentSchema(createWebhookEndpointSchema),
  UpdateWebhookEndpoint: zodToComponentSchema(updateWebhookEndpointSchema),
  JoinWaitlist: zodToComponentSchema(joinWaitlistSchema),
  RegisterBody: zodToComponentSchema(registerBodySchema),
  LoginBody: zodToComponentSchema(loginBodySchema),
} as const;

const errorResponses = {
  "400": {
    description: "Validation or business rule error",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorEnvelope" },
      },
    },
  },
  "401": {
    description: "Unauthenticated",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorEnvelope" },
      },
    },
  },
  "403": {
    description: "Forbidden / entitlement limit",
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorEnvelope" },
      },
    },
  },
};

const CATALOG_SECURITY: Record<ApiCatalogEntry["kind"], unknown[]> = {
  public: [],
  session: [{ sessionCookie: [] }],
  bearer: [{ sessionCookie: [] }, { bearerAuth: [] }, { oauth2ClientCredentials: [] }],
  signature: [],
  auth: [],
  internal: [],
};

/**
 * Adds every non-admin route from the generated catalogue (scripts/api-catalog.mjs)
 * that the hand-written document does not describe yet, so the reference at
 * /api-docs lists the whole public surface. Admin routes stay out (OPENAPI.md);
 * they are listed in docs/API_REFERENCE.md.
 */
function withCatalog(doc: Record<string, unknown>): Record<string, unknown> {
  const paths = doc.paths as Record<string, Record<string, unknown>>;
  const tags = doc.tags as { name: string; description?: string }[];
  for (const entry of API_CATALOG) {
    if (entry.path.startsWith("/api/v1/admin") || !entry.path.startsWith("/api/v1/")) continue;
    if (entry.method === "HEAD" || entry.method === "OPTIONS") continue;
    const method = entry.method.toLowerCase();
    const item = (paths[entry.path] ??= {});
    if (item[method]) continue;
    if (!tags.some((t) => t.name === entry.area)) tags.push({ name: entry.area });
    const params = [...entry.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
      name: m[1],
      in: "path",
      required: true,
      schema: { type: "string" },
    }));
    item[method] = {
      tags: [entry.area],
      summary: entry.summary,
      description: `Access: ${entry.access}. Request and response bodies are JSON; see docs/API_REFERENCE.md.`,
      security: CATALOG_SECURITY[entry.kind],
      ...(params.length ? { parameters: params } : {}),
      "x-docbook-access": entry.access,
      ...(entry.roles.length ? { "x-docbook-roles": entry.roles } : {}),
      responses: {
        "200": { description: "Success (JSON)." },
        ...(entry.kind === "public" ? {} : { "401": { description: "Sign-in required." }, "403": { description: "Role not allowed." } }),
        "400": { description: "Validation error.", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorEnvelope" } } } },
      },
    };
  }
  return doc;
}

/**
 * OpenAPI 3.1 document generated from Zod request + response schemas (D-045).
 * Request bodies/queries stay in sync with runtime validation; core partner
 * response DTOs are documented for codegen.
 */
export function buildOpenApiDocument(options?: {
  serverUrl?: string;
}): Record<string, unknown> {
  const serverUrl = options?.serverUrl ?? "/";

  return withCatalog({
    openapi: "3.1.0",
    info: {
      title: "DoctorX API",
      version: "1.4.0",
      description:
        "Multi-tenant doctor discovery, booking, clinic SaaS, partner integrations, and admin APIs. Schemas from `@docbook/validation` (D-025/D-045/D-053). See docs/INTEGRATIONS.md.",
    },
    servers: [{ url: serverUrl, description: "App origin" }],
    tags: [
      { name: "Discovery" },
      { name: "Appointments" },
      { name: "Patient" },
      { name: "Payments" },
      { name: "Care" },
      { name: "Devices" },
      { name: "Auth" },
      { name: "Integrations" },
      { name: "System" },
    ],
    components: {
      schemas: componentSchemas,
      securitySchemes: {
        sessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "better-auth.session_token",
          description:
            "Better Auth session cookie. Web uses credentials:include; Expo injects the Cookie header.",
        },
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "API key",
          description:
            "Partner API key: Authorization: Bearer dbk_live_… (D-043), or OAuth access token dbk_at_… (D-048). Credential management requires a session.",
        },
        oauth2ClientCredentials: {
          type: "oauth2",
          description:
            "Clinic/doctor OAuth2 client credentials (D-048). POST /api/v1/oauth/token.",
          flows: {
            clientCredentials: {
              tokenUrl: "/api/v1/oauth/token",
              scopes: {
                "*": "Full access for the bound clinic or doctor",
                "appointments:read": "Read appointments",
                "appointments:write": "Create/update appointments",
                "queue:write": "OPD queue transitions",
                "payments:read": "Read payments/invoices",
                "webhooks:manage": "Manage webhook endpoints",
              },
            },
          },
        },
      },
    },
    security: [{ sessionCookie: [] }, { bearerAuth: [] }],
    paths: {
      "/api/v1/health": {
        get: {
          tags: ["System"],
          summary: "Health check",
          security: [],
          parameters: queryParamsFromSchema(healthQuerySchema),
          responses: {
            ...refResponse("Service status", "HealthResponse"),
          },
        },
      },
      "/api/v1/doctors": {
        get: {
          tags: ["Discovery"],
          summary: "Search doctors",
          security: [],
          parameters: queryParamsFromSchema(doctorSearchQuerySchema),
          responses: {
            ...jsonResponse("Doctor search results", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/clinics": {
        get: {
          tags: ["Discovery"],
          summary: "Search clinics",
          security: [],
          parameters: queryParamsFromSchema(clinicSearchQuerySchema),
          responses: {
            ...jsonResponse("Clinic search results", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/doctors/{slug}/availability": {
        get: {
          tags: ["Appointments"],
          summary: "Doctor availability for a date",
          security: [],
          parameters: [
            {
              name: "slug",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
            ...queryParamsFromSchema(availabilityQuerySchema),
          ],
          responses: {
            ...refResponse("Available slots", "AvailabilityResponse"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/{slug}/promo/{templateId}": {
        get: {
          tags: ["Discovery"],
          summary: "Doctor social promo PNG (t01–t10)",
          description:
            "Renders a branded social media template for the public doctor page. templateId is t01…t10.",
          parameters: [
            pathId("slug"),
            {
              name: "templateId",
              in: "path",
              required: true,
              schema: {
                type: "string",
                enum: [
                  "t01",
                  "t02",
                  "t03",
                  "t04",
                  "t05",
                  "t06",
                  "t07",
                  "t08",
                  "t09",
                  "t10",
                ],
              },
            },
          ],
          responses: {
            "200": {
              description: "PNG image",
              content: {
                "image/png": {
                  schema: { type: "string", format: "binary" },
                },
              },
            },
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/{slug}/promo/{templateId}": {
        get: {
          tags: ["Discovery"],
          summary: "Clinic social promo PNG (t01–t10)",
          description:
            "Renders a branded social media template for the public clinic page. templateId is t01…t10.",
          parameters: [
            pathId("slug"),
            {
              name: "templateId",
              in: "path",
              required: true,
              schema: {
                type: "string",
                enum: [
                  "t01",
                  "t02",
                  "t03",
                  "t04",
                  "t05",
                  "t06",
                  "t07",
                  "t08",
                  "t09",
                  "t10",
                ],
              },
            },
          ],
          responses: {
            "200": {
              description: "PNG image",
              content: {
                "image/png": {
                  schema: { type: "string", format: "binary" },
                },
              },
            },
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/{slug}/reviews": {
        get: {
          tags: ["Care"],
          summary: "Public doctor reviews",
          security: [],
          parameters: [
            {
              name: "slug",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            ...jsonResponse("Average rating and review list", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/appointments/holds": {
        post: {
          tags: ["Appointments"],
          summary: "Create appointment hold",
          requestBody: jsonBody("CreateHold"),
          responses: {
            ...jsonResponse(
              "Held appointment",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/holds/{id}/confirm": {
        post: {
          tags: ["Appointments"],
          summary: "Confirm a hold",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            ...jsonResponse("Confirmed appointment", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/{id}/cancel": {
        post: {
          tags: ["Appointments"],
          summary: "Cancel appointment",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: jsonBody("CancelAppointment"),
          responses: {
            ...jsonResponse("Cancelled appointment", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/{id}/reschedule": {
        post: {
          tags: ["Appointments"],
          summary: "Reschedule appointment",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: jsonBody("RescheduleAppointment"),
          responses: {
            ...jsonResponse("Rescheduled appointment", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/{id}/queue": {
        post: {
          tags: ["Appointments"],
          summary: "OPD queue transition",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: jsonBody("QueueTransition"),
          responses: {
            ...jsonResponse("Updated appointment", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/walk-ins": {
        post: {
          tags: ["Appointments"],
          summary: "Create walk-in appointment",
          requestBody: jsonBody("CreateWalkIn"),
          responses: {
            ...jsonResponse(
              "Walk-in appointment",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/{id}/video/join": {
        post: {
          tags: ["Appointments"],
          summary: "Join telemedicine video room",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            ...jsonResponse("Appointment DTO plus optional Twilio accessToken", {
              type: "object",
              properties: {
                id: { type: "string" },
                videoRoomId: { type: ["string", "null"] },
                videoJoinUrl: { type: ["string", "null"] },
                videoProvider: { type: ["string", "null"] },
                accessToken: { type: ["string", "null"] },
              },
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/appointments/me": {
        get: {
          tags: ["Appointments"],
          summary: "List my appointments",
          responses: {
            ...jsonResponse("Patient appointments", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/appointments": {
        get: {
          tags: ["Appointments"],
          summary: "Clinic day queue",
          parameters: queryParamsFromSchema(dayQueueQuerySchema),
          responses: {
            ...jsonResponse("Branch day queue", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/patients/me/family": {
        get: {
          tags: ["Patient"],
          summary: "List family members",
          responses: {
            ...jsonResponse("Family members", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Patient"],
          summary: "Add family member",
          requestBody: jsonBody("CreateFamilyMember"),
          responses: {
            ...jsonResponse(
              "Created family member",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/patients/me/abha": {
        get: {
          tags: ["Patient"],
          summary: "Get linked ABHA",
          responses: {
            ...jsonResponse("ABHA link status", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        put: {
          tags: ["Patient"],
          summary: "Link ABHA",
          requestBody: jsonBody("LinkAbha"),
          responses: {
            ...jsonResponse("Linked ABHA", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        delete: {
          tags: ["Patient"],
          summary: "Unlink ABHA",
          responses: {
            ...jsonResponse("Unlinked", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/assistant/booking": {
        post: {
          tags: ["Discovery"],
          summary: "Booking assistant suggestions",
          security: [],
          requestBody: jsonBody("BookingAssistant"),
          responses: {
            ...jsonResponse("Intent + doctor suggestions", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/payments/appointments/checkout": {
        post: {
          tags: ["Payments"],
          summary: "Appointment payment checkout",
          requestBody: jsonBody("AppointmentCheckout"),
          responses: {
            ...jsonResponse("Checkout payload", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/payments/subscriptions/checkout": {
        post: {
          tags: ["Payments"],
          summary: "Subscription checkout",
          requestBody: jsonBody("SubscriptionCheckout"),
          responses: {
            ...jsonResponse("Checkout payload", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/payments/{id}/refund": {
        post: {
          tags: ["Payments"],
          summary: "Refund payment",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: jsonBody("RefundPayment"),
          responses: {
            ...jsonResponse("Refund result", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/prescriptions": {
        get: {
          tags: ["Care"],
          summary: "List prescriptions for current user",
          responses: {
            ...jsonResponse("Prescription list", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Care"],
          summary: "Create prescription",
          requestBody: jsonBody("CreatePrescription"),
          responses: {
            ...jsonResponse(
              "Created prescription",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/reviews": {
        get: {
          tags: ["Care"],
          summary: "List reviewable appointments",
          responses: {
            ...jsonResponse("Reviewable appointments", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Care"],
          summary: "Submit review",
          requestBody: jsonBody("CreateReview"),
          responses: {
            ...jsonResponse(
              "Created review",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/devices": {
        post: {
          tags: ["Devices"],
          summary: "Register push device token",
          requestBody: jsonBody("RegisterDevice"),
          responses: {
            ...jsonResponse(
              "Registered device",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/invoices": {
        get: {
          tags: ["Payments"],
          summary: "List my invoices",
          responses: {
            ...jsonResponse("Invoice list with tax lines", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/invoices/{id}": {
        get: {
          tags: ["Payments"],
          summary: "Get invoice",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            ...jsonResponse("Invoice detail", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/invoices/{id}/einvoice": {
        post: {
          tags: ["Payments"],
          summary: "Request GST e-invoice / IRN (D-050)",
          parameters: [pathId()],
          requestBody: jsonBody("RequestEinvoice"),
          responses: {
            ...jsonResponse("Invoice with IRN lifecycle fields", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/oauth/token": {
        post: {
          tags: ["Integrations"],
          summary: "OAuth2 client_credentials token (D-048)",
          security: [],
          requestBody: jsonBody("OauthTokenRequest"),
          responses: {
            ...jsonResponse("Access token", {
              type: "object",
              properties: {
                access_token: { type: "string" },
                token_type: { type: "string" },
                expires_in: { type: "integer" },
                scope: { type: "string" },
              },
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/oauth-clients": {
        get: {
          tags: ["Integrations"],
          summary: "List clinic OAuth clients",
          security: [{ sessionCookie: [] }],
          responses: {
            ...jsonResponse("OAuth clients", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Integrations"],
          summary: "Create clinic OAuth client",
          security: [{ sessionCookie: [] }],
          requestBody: jsonBody("CreateOauthClient"),
          responses: {
            ...jsonResponse("Created client + secret once", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/oauth-clients": {
        get: {
          tags: ["Integrations"],
          summary: "List doctor OAuth clients",
          security: [{ sessionCookie: [] }],
          responses: {
            ...jsonResponse("OAuth clients", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Integrations"],
          summary: "Create doctor OAuth client",
          security: [{ sessionCookie: [] }],
          requestBody: jsonBody("CreateOauthClient"),
          responses: {
            ...jsonResponse("Created client + secret once", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/abdm/callbacks/{kind}": {
        post: {
          tags: ["Care"],
          summary: "ABDM HIU/HIP inbound callback (D-049)",
          security: [],
          parameters: [
            {
              name: "kind",
              in: "path",
              required: true,
              schema: {
                type: "string",
                enum: ["consent-request", "consent-notify", "care-context"],
              },
            },
          ],
          responses: {
            ...jsonResponse("Callback accepted", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/sandbox/webhook-catcher": {
        post: {
          tags: ["Integrations"],
          summary: "Public sandbox webhook catcher (D-051)",
          security: [],
          responses: {
            ...jsonResponse("Accepted", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/invoices/{id}/pdf": {
        get: {
          tags: ["Payments"],
          summary: "Download invoice PDF",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "PDF bytes",
              content: {
                "application/pdf": {
                  schema: { type: "string", format: "binary" },
                },
              },
            },
            ...errorResponses,
          },
        },
      },
      "/api/v1/openapi": {
        get: {
          tags: ["System"],
          summary: "This OpenAPI document",
          security: [],
          responses: {
            ...jsonResponse("OpenAPI 3.1 document", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/clinics/me/api-keys": {
        get: {
          tags: ["Integrations"],
          summary: "List clinic API keys",
          security: [{ sessionCookie: [] }],
          responses: {
            ...jsonResponse("API key list (no secrets)", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Integrations"],
          summary: "Create clinic API key (secret returned once)",
          security: [{ sessionCookie: [] }],
          requestBody: jsonBody("CreateApiKey"),
          responses: {
            ...refResponse("Created key + plaintext secret", "ApiKeyCreated", "201"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/api-keys/{id}/revoke": {
        post: {
          tags: ["Integrations"],
          summary: "Revoke clinic API key",
          security: [{ sessionCookie: [] }],
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            ...jsonResponse("Revoked key metadata", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/api-keys": {
        get: {
          tags: ["Integrations"],
          summary: "List doctor API keys",
          security: [{ sessionCookie: [] }],
          responses: {
            ...jsonResponse("API key list (no secrets)", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Integrations"],
          summary: "Create doctor API key (secret returned once)",
          security: [{ sessionCookie: [] }],
          requestBody: jsonBody("CreateApiKey"),
          responses: {
            ...refResponse("Created key + plaintext secret", "ApiKeyCreated", "201"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/api-keys/{id}/revoke": {
        post: {
          tags: ["Integrations"],
          summary: "Revoke doctor API key",
          security: [{ sessionCookie: [] }],
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            ...jsonResponse("Revoked key metadata", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/webhooks": {
        get: {
          tags: ["Integrations"],
          summary: "List clinic outbound webhook endpoints",
          security: [{ sessionCookie: [] }],
          responses: {
            ...jsonResponse("Webhook endpoints", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Integrations"],
          summary: "Create clinic webhook endpoint (secret once)",
          security: [{ sessionCookie: [] }],
          requestBody: jsonBody("CreateWebhookEndpoint"),
          responses: {
            ...refResponse(
              "Created endpoint + signing secret",
              "WebhookEndpointCreated",
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/webhooks": {
        get: {
          tags: ["Integrations"],
          summary: "List doctor outbound webhook endpoints",
          security: [{ sessionCookie: [] }],
          responses: {
            ...jsonResponse("Webhook endpoints", {
              type: "object",
              properties: {
                endpoints: {
                  type: "array",
                  items: { $ref: "#/components/schemas/WebhookEndpointPublic" },
                },
              },
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Integrations"],
          summary: "Create doctor webhook endpoint (secret once)",
          security: [{ sessionCookie: [] }],
          requestBody: jsonBody("CreateWebhookEndpoint"),
          responses: {
            ...refResponse(
              "Created endpoint + signing secret",
              "WebhookEndpointCreated",
              "201",
            ),
            ...errorResponses,
          },
        },
      },
      "/api/v1/me": {
        get: {
          tags: ["Auth"],
          summary: "Current authenticated principal",
          responses: {
            ...refResponse("Session user + roles", "MeResponse"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/me/locale": {
        patch: {
          tags: ["Auth"],
          summary: "Update preferred UI locale",
          requestBody: jsonBody("UpdatePreferredLocale"),
          responses: {
            ...refResponse("Updated principal with preferredLocale", "MeResponse"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Register patient account",
          security: [],
          requestBody: jsonBody("RegisterBody"),
          responses: {
            ...refResponse("Registered user session payload", "AuthSessionUser", "201"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Login",
          security: [],
          requestBody: jsonBody("LoginBody"),
          responses: {
            ...refResponse("Authenticated principal", "AuthSessionUser"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/auth/logout": {
        post: {
          tags: ["Auth"],
          summary: "Logout / clear session",
          responses: {
            ...refResponse("Logged out", "Ok"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/specialities": {
        get: {
          tags: ["Discovery"],
          summary: "List specialities",
          security: [],
          responses: {
            ...jsonResponse("Speciality catalog", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/plans": {
        get: {
          tags: ["Discovery"],
          summary: "List public subscription plans",
          security: [],
          responses: {
            ...jsonResponse("Plan catalog", {
              type: "object",
              additionalProperties: true,
            }),
          },
        },
      },
      "/api/v1/doctors/{slug}": {
        get: {
          tags: ["Discovery"],
          summary: "Public doctor profile",
          security: [],
          parameters: [pathId("slug")],
          responses: {
            ...jsonResponse("Doctor profile", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/{slug}/booking-contexts": {
        get: {
          tags: ["Discovery"],
          summary: "Doctor booking venues (locations + associations)",
          security: [],
          parameters: [pathId("slug")],
          responses: {
            ...jsonResponse("Booking contexts", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/{slug}": {
        get: {
          tags: ["Discovery"],
          summary: "Public clinic profile",
          security: [],
          parameters: [pathId("slug")],
          responses: {
            ...jsonResponse("Clinic profile", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/{slug}/doctors": {
        get: {
          tags: ["Discovery"],
          summary: "Doctors associated with a clinic",
          security: [],
          parameters: [pathId("slug")],
          responses: {
            ...jsonResponse("Clinic doctors", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/{slug}/reviews": {
        get: {
          tags: ["Care"],
          summary: "Public clinic reviews",
          security: [],
          parameters: [pathId("slug")],
          responses: {
            ...jsonResponse("Clinic reviews", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/public/lobby/{clinicSlug}/{branchSlug}": {
        get: {
          tags: ["Discovery"],
          summary: "Public OPD lobby board (minimal PII)",
          security: [],
          parameters: [
            pathId("clinicSlug"),
            pathId("branchSlug"),
            {
              name: "date",
              in: "query",
              required: false,
              schema: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
            },
          ],
          responses: {
            ...refResponse("Lobby queue snapshot", "LobbyResponse"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/payments/{id}": {
        get: {
          tags: ["Payments"],
          summary: "Get payment",
          parameters: [pathId()],
          responses: {
            ...refResponse("Payment detail", "PaymentSummary"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/payments/razorpay/webhook": {
        post: {
          tags: ["Payments"],
          summary: "Inbound Razorpay payment webhook",
          security: [],
          parameters: [
            {
              name: "x-razorpay-signature",
              in: "header",
              required: true,
              schema: { type: "string" },
              description: "HMAC-SHA256 hex of raw body",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", additionalProperties: true },
              },
            },
          },
          responses: {
            ...jsonResponse("Webhook processing result", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/waitlist": {
        get: {
          tags: ["Appointments"],
          summary: "List my waitlist entries",
          responses: {
            ...jsonResponse("Waitlist entries", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Appointments"],
          summary: "Join waitlist for a doctor/day",
          requestBody: jsonBody("JoinWaitlist"),
          responses: {
            ...jsonResponse("Waitlist entry", {
              type: "object",
              additionalProperties: true,
            }, "201"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/waitlist/{id}": {
        delete: {
          tags: ["Appointments"],
          summary: "Leave waitlist",
          parameters: [pathId()],
          responses: {
            "204": { description: "Removed" },
            ...errorResponses,
          },
        },
      },
      "/api/v1/reviews/{id}/report": {
        post: {
          tags: ["Care"],
          summary: "Report a review for moderation",
          parameters: [pathId()],
          requestBody: jsonBody("ReportReview"),
          responses: {
            ...jsonResponse("Report accepted", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/patients/me/abdm/care-contexts": {
        get: {
          tags: ["Patient"],
          summary: "List linked ABDM care contexts",
          responses: {
            ...jsonResponse("Care contexts", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Patient"],
          summary: "Link appointment as ABDM care context",
          requestBody: jsonBody("LinkCareContext"),
          responses: {
            ...jsonResponse("Linked care context", {
              type: "object",
              additionalProperties: true,
            }, "201"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/patients/me/abdm/consents": {
        get: {
          tags: ["Patient"],
          summary: "List ABDM consent artefacts",
          responses: {
            ...jsonResponse("Consents", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
        post: {
          tags: ["Patient"],
          summary: "Grant ABDM consent artefact",
          requestBody: jsonBody("CreateConsent"),
          responses: {
            ...jsonResponse("Consent artefact", {
              type: "object",
              additionalProperties: true,
            }, "201"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/webhooks/{id}": {
        patch: {
          tags: ["Integrations"],
          summary: "Update clinic webhook endpoint",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          requestBody: jsonBody("UpdateWebhookEndpoint"),
          responses: {
            ...jsonResponse("Updated endpoint", {
              type: "object",
              properties: {
                endpoint: { $ref: "#/components/schemas/WebhookEndpointPublic" },
              },
            }),
            ...errorResponses,
          },
        },
        delete: {
          tags: ["Integrations"],
          summary: "Delete clinic webhook endpoint",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          responses: {
            ...refResponse("Deleted", "Ok"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/webhooks/{id}/test": {
        post: {
          tags: ["Integrations"],
          summary: "Send test ping to clinic webhook",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          responses: {
            ...jsonResponse("Queued test delivery", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/clinics/me/webhooks/{id}/deliveries": {
        get: {
          tags: ["Integrations"],
          summary: "List clinic webhook deliveries",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          responses: {
            ...jsonResponse("Delivery history", {
              type: "object",
              properties: {
                deliveries: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/WebhookDeliverySummary",
                  },
                },
              },
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/webhooks/{id}": {
        patch: {
          tags: ["Integrations"],
          summary: "Update doctor webhook endpoint",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          requestBody: jsonBody("UpdateWebhookEndpoint"),
          responses: {
            ...jsonResponse("Updated endpoint", {
              type: "object",
              properties: {
                endpoint: { $ref: "#/components/schemas/WebhookEndpointPublic" },
              },
            }),
            ...errorResponses,
          },
        },
        delete: {
          tags: ["Integrations"],
          summary: "Delete doctor webhook endpoint",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          responses: {
            ...refResponse("Deleted", "Ok"),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/webhooks/{id}/test": {
        post: {
          tags: ["Integrations"],
          summary: "Send test ping to doctor webhook",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          responses: {
            ...jsonResponse("Queued test delivery", {
              type: "object",
              additionalProperties: true,
            }),
            ...errorResponses,
          },
        },
      },
      "/api/v1/doctors/me/webhooks/{id}/deliveries": {
        get: {
          tags: ["Integrations"],
          summary: "List doctor webhook deliveries",
          security: [{ sessionCookie: [] }],
          parameters: [pathId()],
          responses: {
            ...jsonResponse("Delivery history", {
              type: "object",
              properties: {
                deliveries: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/WebhookDeliverySummary",
                  },
                },
              },
            }),
            ...errorResponses,
          },
        },
      },
    },
  });
}

export type OpenApiDocument = ReturnType<typeof buildOpenApiDocument>;
