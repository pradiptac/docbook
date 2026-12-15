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
import { linkAbhaSchema } from "./abdm";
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
import { createReviewSchema } from "./review";
import { registerDeviceSchema } from "./device";
import { createApiKeySchema } from "./api-key";
import { createWebhookEndpointSchema } from "./webhook";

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

const componentSchemas = {
  ErrorEnvelope: zodToComponentSchema(errorEnvelopeSchema),
  HealthQuery: zodToComponentSchema(healthQuerySchema),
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
  BookingAssistant: zodToComponentSchema(bookingAssistantSchema),
  AppointmentCheckout: zodToComponentSchema(appointmentCheckoutSchema),
  SubscriptionCheckout: zodToComponentSchema(subscriptionCheckoutSchema),
  RefundPayment: zodToComponentSchema(refundPaymentSchema),
  CreatePrescription: zodToComponentSchema(createPrescriptionSchema),
  CreateReview: zodToComponentSchema(createReviewSchema),
  RegisterDevice: zodToComponentSchema(registerDeviceSchema),
  CreateApiKey: zodToComponentSchema(createApiKeySchema),
  CreateWebhookEndpoint: zodToComponentSchema(createWebhookEndpointSchema),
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

/**
 * OpenAPI 3.1 document generated from Zod request schemas in this package.
 * Response shapes stay lightly typed (handlers own DTOs); request bodies/queries
 * stay in sync with runtime validation.
 */
export function buildOpenApiDocument(options?: {
  serverUrl?: string;
}): Record<string, unknown> {
  const serverUrl = options?.serverUrl ?? "/";

  return {
    openapi: "3.1.0",
    info: {
      title: "Docbook API",
      version: "1.0.0",
      description:
        "Multi-tenant doctor discovery, booking, clinic SaaS, and admin APIs. Request schemas are generated from `@docbook/validation` Zod definitions.",
    },
    servers: [{ url: serverUrl, description: "App origin" }],
    tags: [
      { name: "Discovery" },
      { name: "Appointments" },
      { name: "Patient" },
      { name: "Payments" },
      { name: "Care" },
      { name: "Devices" },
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
            "Partner API key: Authorization: Bearer dbk_live_… (D-043). Key management routes require a session.",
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
            ...jsonResponse("Service status", {
              type: "object",
              additionalProperties: true,
            }),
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
            ...jsonResponse("Available slots", {
              type: "object",
              additionalProperties: true,
            }),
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
            ...jsonResponse(
              "Created key + plaintext secret",
              { type: "object", additionalProperties: true },
              "201",
            ),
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
            ...jsonResponse(
              "Created key + plaintext secret",
              { type: "object", additionalProperties: true },
              "201",
            ),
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
            ...jsonResponse(
              "Created endpoint + signing secret",
              { type: "object", additionalProperties: true },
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
              additionalProperties: true,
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
            ...jsonResponse(
              "Created endpoint + signing secret",
              { type: "object", additionalProperties: true },
              "201",
            ),
            ...errorResponses,
          },
        },
      },
    },
  };
}

export type OpenApiDocument = ReturnType<typeof buildOpenApiDocument>;
