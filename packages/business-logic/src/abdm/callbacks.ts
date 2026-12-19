import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";

export type AbdmCallbackKind =
  | "consent-request"
  | "consent-notify"
  | "care-context";

export type ProcessAbdmCallbackResult = {
  id: string;
  eventType: AbdmCallbackKind;
  externalId: string;
  status: string;
  duplicate: boolean;
};

function callbackSecret(): string | null {
  return (
    process.env.ABDM_CALLBACK_SECRET?.trim() ||
    process.env.ABDM_CLIENT_SECRET?.trim() ||
    null
  );
}

/** Require shared secret / HMAC when credentials are configured (D-049). */
export function verifyAbdmCallbackAuth(headers: Headers, rawBody: string): void {
  const secret = callbackSecret();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new AuthorizationError(
        "ABDM_CALLBACK_UNCONFIGURED",
        "ABDM callback secret is required in production.",
        503,
      );
    }
    // Console / local mode: accept without credentials (mirrors ABDM provider).
    return;
  }

  const shared = headers.get("x-abdm-shared-secret");
  if (shared) {
    const a = createHmac("sha256", "abdm-cmp").update(shared).digest();
    const b = createHmac("sha256", "abdm-cmp").update(secret).digest();
    if (timingSafeEqual(a, b)) return;
  }

  const signature =
    headers.get("x-abdm-signature") || headers.get("x-hip-signature");
  if (!signature) {
    throw new AuthorizationError(
      "ABDM_CALLBACK_UNSIGNED",
      "Missing ABDM callback signature.",
      401,
    );
  }

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const provided = signature.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new AuthorizationError(
      "ABDM_CALLBACK_REJECTED",
      "Invalid ABDM callback signature.",
      401,
    );
  }
}

function extractExternalId(
  kind: AbdmCallbackKind,
  payload: Record<string, unknown>,
): string {
  const candidates = [
    payload.requestId,
    payload.consentRequestId,
    payload.consentId,
    payload.notificationId,
    payload.careContextReference,
    payload.referenceNumber,
    payload.id,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  throw new AuthorizationError(
    "ABDM_CALLBACK_MISSING_EVENT_ID",
    "Callback payload is missing a stable external id.",
    400,
  );
}

async function applyConsentSideEffects(
  db: PrismaClient,
  kind: AbdmCallbackKind,
  payload: Record<string, unknown>,
  externalId: string,
) {
  if (kind === "consent-notify") {
    const statusRaw = String(payload.status ?? payload.consentStatus ?? "")
      .toUpperCase()
      .trim();
    const next =
      statusRaw.includes("REVOK")
        ? "REVOKED"
        : statusRaw.includes("GRANT") || statusRaw === "GRANTED"
          ? "GRANTED"
          : null;
    if (!next) return;

    const existing = await db.abdmConsent.findFirst({
      where: { externalConsentId: externalId },
    });
    if (existing) {
      await db.abdmConsent.update({
        where: { id: existing.id },
        data: {
          status: next,
          grantedAt: next === "GRANTED" ? new Date() : existing.grantedAt,
          revokedAt: next === "REVOKED" ? new Date() : existing.revokedAt,
        },
      });
      return;
    }

    // Best-effort: create artefact if patientUserId present
    const patientUserId =
      typeof payload.patientUserId === "string"
        ? payload.patientUserId
        : typeof payload.patientId === "string"
          ? payload.patientId
          : null;
    if (!patientUserId) return;
    await db.abdmConsent.create({
      data: {
        patientUserId,
        purpose:
          typeof payload.purpose === "string" ? payload.purpose : "HIU callback",
        status: next,
        scope: (payload.hiTypes as Prisma.InputJsonValue) ?? ["Prescription"],
        requesterName:
          typeof payload.requesterName === "string"
            ? payload.requesterName
            : "ABDM HIU",
        requesterType: "HIU",
        grantedAt: next === "GRANTED" ? new Date() : null,
        revokedAt: next === "REVOKED" ? new Date() : null,
        externalConsentId: externalId,
      },
    });
  }

  if (kind === "consent-request") {
    const patientUserId =
      typeof payload.patientUserId === "string"
        ? payload.patientUserId
        : null;
    if (!patientUserId) return;
    const existing = await db.abdmConsent.findFirst({
      where: { externalConsentId: externalId },
    });
    if (existing) return;
    await db.abdmConsent.create({
      data: {
        patientUserId,
        purpose:
          typeof payload.purpose === "string"
            ? payload.purpose
            : "Consent request",
        status: "REQUESTED",
        scope: (payload.hiTypes as Prisma.InputJsonValue) ?? ["Prescription"],
        requesterName:
          typeof payload.requesterName === "string"
            ? payload.requesterName
            : "ABDM HIU",
        requesterType: "HIU",
        externalConsentId: externalId,
      },
    });
  }

  if (kind === "care-context") {
    const referenceNumber =
      typeof payload.referenceNumber === "string"
        ? payload.referenceNumber
        : externalId;
    const existing = await db.abdmCareContext.findFirst({
      where: { referenceNumber },
    });
    if (existing && typeof payload.status === "string") {
      const status = String(payload.status).toUpperCase();
      if (status === "LINKED" || status === "FAILED" || status === "PENDING") {
        await db.abdmCareContext.update({
          where: { id: existing.id },
          data: { status },
        });
      }
    }
  }
}

export async function processAbdmCallback(
  db: PrismaClient,
  kind: AbdmCallbackKind,
  payload: Record<string, unknown>,
  headers: Headers,
  rawBody: string,
): Promise<ProcessAbdmCallbackResult> {
  verifyAbdmCallbackAuth(headers, rawBody);
  const externalId = extractExternalId(kind, payload);

  const existing = await db.abdmCallbackEvent.findUnique({
    where: {
      eventType_externalId: { eventType: kind, externalId },
    },
  });
  if (existing) {
    return {
      id: existing.id,
      eventType: kind,
      externalId,
      status: existing.status,
      duplicate: true,
    };
  }

  try {
    const row = await db.abdmCallbackEvent.create({
      data: {
        eventType: kind,
        externalId,
        payload: payload as Prisma.InputJsonValue,
        status: "RECEIVED",
      },
    });

    await applyConsentSideEffects(db, kind, payload, externalId);

    const updated = await db.abdmCallbackEvent.update({
      where: { id: row.id },
      data: { status: "PROCESSED", processedAt: new Date(), error: null },
    });

    await db.auditLog.create({
      data: {
        actorId: null,
        action: `abdm.callback.${kind}`,
        entityType: "abdm_callback_event",
        entityId: updated.id,
        metadata: { externalId, status: updated.status },
      },
    });

    return {
      id: updated.id,
      eventType: kind,
      externalId,
      status: updated.status,
      duplicate: false,
    };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      const again = await db.abdmCallbackEvent.findUnique({
        where: {
          eventType_externalId: { eventType: kind, externalId },
        },
      });
      if (again) {
        return {
          id: again.id,
          eventType: kind,
          externalId,
          status: again.status,
          duplicate: true,
        };
      }
    }
    throw error;
  }
}
