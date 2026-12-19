import { randomBytes } from "node:crypto";
import { assertPublicWebhookUrl } from "./public-host";
import type { Prisma, PrismaClient } from "@docbook/database";
import { enqueueWebhookDelivery, isQueueEnabled } from "@docbook/queue";
import type {
  CreateWebhookEndpointInput,
  UpdateWebhookEndpointInput,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { requireOwnedClinic } from "../clinics/service";
import { getDoctorByUserId } from "../doctors/service";
import {
  decryptWebhookSecret,
  mintWebhookSigningSecret,
  signWebhookBody,
} from "./crypto";

export type WebhookOwner =
  | { kind: "clinic"; clinicId: string }
  | { kind: "doctor"; doctorProfileId: string };

export type WebhookEndpointPublic = {
  id: string;
  name: string;
  url: string;
  secretPrefix: string;
  events: string[];
  enabled: boolean;
  clinicId: string | null;
  doctorProfileId: string | null;
  createdAt: Date;
  createdByUserId: string;
};

export type PartnerEventInput = {
  event: string;
  data: Record<string, unknown>;
  doctorProfileId?: string | null;
  clinicId?: string | null;
};

function toPublic(row: {
  id: string;
  name: string;
  url: string;
  secretPrefix: string;
  events: string[];
  enabled: boolean;
  clinicId: string | null;
  doctorProfileId: string | null;
  createdAt: Date;
  createdByUserId: string;
}): WebhookEndpointPublic {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    secretPrefix: row.secretPrefix,
    events: row.events,
    enabled: row.enabled,
    clinicId: row.clinicId,
    doctorProfileId: row.doctorProfileId,
    createdAt: row.createdAt,
    createdByUserId: row.createdByUserId,
  };
}

function endpointSubscribes(events: string[], event: string): boolean {
  return events.includes("*") || events.includes(event);
}

async function createEndpointForOwner(
  db: PrismaClient,
  owner: WebhookOwner,
  input: CreateWebhookEndpointInput,
  actorId: string,
): Promise<{ endpoint: WebhookEndpointPublic; secret: string }> {
  const { secret, secretPrefix, secretEncrypted } = mintWebhookSigningSecret();
  const created = await db.$transaction(async (tx) => {
    const row = await tx.webhookEndpoint.create({
      data: {
        name: input.name,
        url: input.url,
        secretEncrypted,
        secretPrefix,
        events: input.events,
        clinicId: owner.kind === "clinic" ? owner.clinicId : null,
        doctorProfileId:
          owner.kind === "doctor" ? owner.doctorProfileId : null,
        createdByUserId: actorId,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "webhook_endpoint.created",
        entityType: "webhook_endpoint",
        entityId: row.id,
        metadata: {
          url: row.url,
          events: row.events,
          clinicId: row.clinicId,
          doctorProfileId: row.doctorProfileId,
        },
      },
    });
    return row;
  });
  return { endpoint: toPublic(created), secret };
}

export async function createClinicWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  input: CreateWebhookEndpointInput,
) {
  const clinic = await requireOwnedClinic(db, userId);
  return createEndpointForOwner(
    db,
    { kind: "clinic", clinicId: clinic.id },
    input,
    userId,
  );
}

export async function createDoctorWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  input: CreateWebhookEndpointInput,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  return createEndpointForOwner(
    db,
    { kind: "doctor", doctorProfileId: doctor.id },
    input,
    userId,
  );
}

export async function createAdminWebhookEndpoint(
  db: PrismaClient,
  actorId: string,
  input: CreateWebhookEndpointInput & {
    clinicId?: string;
    doctorProfileId?: string;
  },
) {
  if (input.clinicId && !input.doctorProfileId) {
    const clinic = await db.clinic.findUnique({ where: { id: input.clinicId } });
    if (!clinic) {
      throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
    }
    return createEndpointForOwner(
      db,
      { kind: "clinic", clinicId: clinic.id },
      input,
      actorId,
    );
  }
  if (input.doctorProfileId && !input.clinicId) {
    const doctor = await db.doctorProfile.findUnique({
      where: { id: input.doctorProfileId },
    });
    if (!doctor) {
      throw new AuthorizationError("DOCTOR_NOT_FOUND", "Doctor not found.", 404);
    }
    return createEndpointForOwner(
      db,
      { kind: "doctor", doctorProfileId: doctor.id },
      input,
      actorId,
    );
  }
  throw new AuthorizationError(
    "VALIDATION_ERROR",
    "Provide exactly one of clinicId or doctorProfileId.",
    400,
  );
}

export async function listClinicWebhookEndpoints(db: PrismaClient, userId: string) {
  const clinic = await requireOwnedClinic(db, userId);
  const rows = await db.webhookEndpoint.findMany({
    where: { clinicId: clinic.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublic);
}

export async function listDoctorWebhookEndpoints(db: PrismaClient, userId: string) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  const rows = await db.webhookEndpoint.findMany({
    where: { doctorProfileId: doctor.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublic);
}

export async function listAdminWebhookEndpoints(
  db: PrismaClient,
  filters: { clinicId?: string; doctorProfileId?: string } = {},
) {
  const rows = await db.webhookEndpoint.findMany({
    where: {
      clinicId: filters.clinicId,
      doctorProfileId: filters.doctorProfileId,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map(toPublic);
}

async function loadOwnedEndpoint(
  db: PrismaClient,
  endpointId: string,
  assertOwner: (row: {
    clinicId: string | null;
    doctorProfileId: string | null;
  }) => Promise<void>,
) {
  const row = await db.webhookEndpoint.findUnique({ where: { id: endpointId } });
  if (!row) {
    throw new AuthorizationError(
      "WEBHOOK_NOT_FOUND",
      "Webhook endpoint not found.",
      404,
    );
  }
  await assertOwner(row);
  return row;
}

export async function updateClinicWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  endpointId: string,
  input: UpdateWebhookEndpointInput,
) {
  const clinic = await requireOwnedClinic(db, userId);
  await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.clinicId !== clinic.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  const updated = await db.webhookEndpoint.update({
    where: { id: endpointId },
    data: {
      name: input.name,
      url: input.url,
      events: input.events,
      enabled: input.enabled,
    },
  });
  return toPublic(updated);
}

export async function updateDoctorWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  endpointId: string,
  input: UpdateWebhookEndpointInput,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  const updated = await db.webhookEndpoint.update({
    where: { id: endpointId },
    data: {
      name: input.name,
      url: input.url,
      events: input.events,
      enabled: input.enabled,
    },
  });
  return toPublic(updated);
}

export async function deleteClinicWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  endpointId: string,
) {
  const clinic = await requireOwnedClinic(db, userId);
  await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.clinicId !== clinic.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  await db.webhookEndpoint.delete({ where: { id: endpointId } });
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "webhook_endpoint.deleted",
      entityType: "webhook_endpoint",
      entityId: endpointId,
    },
  });
}

export async function deleteDoctorWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  endpointId: string,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  await db.webhookEndpoint.delete({ where: { id: endpointId } });
  await db.auditLog.create({
    data: {
      actorId: userId,
      action: "webhook_endpoint.deleted",
      entityType: "webhook_endpoint",
      entityId: endpointId,
    },
  });
}

export async function listEndpointDeliveries(
  db: PrismaClient,
  endpointId: string,
  limit = 50,
) {
  return db.webhookDelivery.findMany({
    where: { endpointId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      deliveryId: true,
      event: true,
      status: true,
      attempts: true,
      responseStatus: true,
      lastError: true,
      createdAt: true,
      completedAt: true,
    },
  });
}

export async function listClinicEndpointDeliveries(
  db: PrismaClient,
  userId: string,
  endpointId: string,
) {
  const clinic = await requireOwnedClinic(db, userId);
  await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.clinicId !== clinic.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  return listEndpointDeliveries(db, endpointId);
}

export async function listDoctorEndpointDeliveries(
  db: PrismaClient,
  userId: string,
  endpointId: string,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  return listEndpointDeliveries(db, endpointId);
}

async function scheduleDelivery(
  db: PrismaClient,
  deliveryDbId: string,
  replay = false,
): Promise<void> {
  const queued = await enqueueWebhookDelivery({
    deliveryDbId,
    ...(replay ? { replayAt: Date.now() } : {}),
  }).catch(
    () => false,
  );
  if (!queued && !isQueueEnabled()) {
    await deliverWebhookOnce(db, deliveryDbId).catch(() => undefined);
  }
}

/**
 * Fan-out a domain event to matching enabled endpoints. Never throws.
 */
export async function emitPartnerEvent(
  db: PrismaClient,
  input: PartnerEventInput,
): Promise<number> {
  try {
    const or: Prisma.WebhookEndpointWhereInput[] = [];
    if (input.clinicId) or.push({ clinicId: input.clinicId });
    if (input.doctorProfileId) {
      or.push({ doctorProfileId: input.doctorProfileId });
    }
    if (or.length === 0) return 0;

    const endpoints = await db.webhookEndpoint.findMany({
      where: { enabled: true, OR: or },
    });
    const matched = endpoints.filter((e) =>
      endpointSubscribes(e.events, input.event),
    );
    if (matched.length === 0) return 0;

    const timestamp = new Date().toISOString();
    let count = 0;
    for (const endpoint of matched) {
      const deliveryId = `del_${randomBytes(12).toString("hex")}`;
      const payload = {
        id: deliveryId,
        type: input.event,
        createdAt: timestamp,
        data: input.data,
      } as Prisma.InputJsonValue;
      const row = await db.webhookDelivery.create({
        data: {
          endpointId: endpoint.id,
          event: input.event,
          deliveryId,
          payload,
          status: "PENDING",
        },
      });
      await scheduleDelivery(db, row.id);
      count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

/** Resolve clinicId for an appointment when association/branch is present. */
export async function resolveAppointmentOwners(
  db: PrismaClient,
  appointment: {
    doctorProfileId: string;
    associationId?: string | null;
    clinicBranchId?: string | null;
  },
): Promise<{ doctorProfileId: string; clinicId: string | null }> {
  let clinicId: string | null = null;
  if (appointment.associationId) {
    const assoc = await db.clinicDoctorAssociation.findUnique({
      where: { id: appointment.associationId },
      select: { clinicId: true },
    });
    clinicId = assoc?.clinicId ?? null;
  }
  if (!clinicId && appointment.clinicBranchId) {
    const branch = await db.clinicBranch.findUnique({
      where: { id: appointment.clinicBranchId },
      select: { clinicId: true },
    });
    clinicId = branch?.clinicId ?? null;
  }
  return {
    doctorProfileId: appointment.doctorProfileId,
    clinicId,
  };
}

export async function emitAppointmentEvent(
  db: PrismaClient,
  event: string,
  appointment: {
    id: string;
    status: string;
    modality?: string | null;
    startsAt: Date;
    endsAt?: Date | null;
    doctorProfileId: string;
    associationId?: string | null;
    clinicBranchId?: string | null;
    paymentStatus?: string | null;
    tokenNumber?: number | null;
  },
  extra?: Record<string, unknown>,
): Promise<void> {
  const owners = await resolveAppointmentOwners(db, appointment);
  await emitPartnerEvent(db, {
    event,
    doctorProfileId: owners.doctorProfileId,
    clinicId: owners.clinicId,
    data: {
      appointmentId: appointment.id,
      status: appointment.status,
      modality: appointment.modality ?? null,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt?.toISOString() ?? null,
      doctorProfileId: appointment.doctorProfileId,
      clinicBranchId: appointment.clinicBranchId ?? null,
      paymentStatus: appointment.paymentStatus ?? null,
      tokenNumber: appointment.tokenNumber ?? null,
      ...extra,
    },
  });
}

const RESPONSE_BODY_MAX = 2_000;

export async function deliverWebhookOnce(
  db: PrismaClient,
  deliveryDbId: string,
): Promise<{ ok: boolean; status?: number }> {
  const delivery = await db.webhookDelivery.findUnique({
    where: { id: deliveryDbId },
    include: { endpoint: true },
  });
  if (!delivery) return { ok: false };
  if (delivery.status === "SUCCESS") return { ok: true };
  if (!delivery.endpoint.enabled) {
    await db.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "DEAD",
        lastError: "Endpoint disabled",
        completedAt: new Date(),
      },
    });
    return { ok: false };
  }

  const secret = decryptWebhookSecret(delivery.endpoint.secretEncrypted);
  const rawBody = JSON.stringify(delivery.payload);
  const timestamp = new Date().toISOString();
  const signature = signWebhookBody(secret, rawBody);

  let responseStatus: number | undefined;
  let responseBody: string | undefined;
  let lastError: string | undefined;
  let ok = false;

  try {
    await assertPublicWebhookUrl(delivery.endpoint.url);
    const res = await fetch(delivery.endpoint.url, {
      method: "POST",
      // A redirect could point at an internal address: never follow one.
      redirect: "manual",
      headers: {
        "content-type": "application/json",
        "user-agent": "Docbook-Webhooks/1.0",
        "X-Docbook-Signature": signature,
        "X-Docbook-Event": delivery.event,
        "X-Docbook-Delivery-Id": delivery.deliveryId,
        "X-Docbook-Timestamp": timestamp,
      },
      body: rawBody,
      signal: AbortSignal.timeout(15_000),
    });
    responseStatus = res.status;
    responseBody = (await res.text()).slice(0, RESPONSE_BODY_MAX);
    ok = res.status >= 200 && res.status < 300;
    if (!ok) lastError = `HTTP ${res.status}`;
  } catch (error) {
    lastError = error instanceof Error ? error.message : "Delivery failed";
  }

  const attempts = delivery.attempts + 1;
  const maxAttempts = 5;
  await db.webhookDelivery.update({
    where: { id: delivery.id },
    data: {
      attempts,
      responseStatus: responseStatus ?? null,
      responseBody: responseBody ?? null,
      lastError: lastError ?? null,
      status: ok ? "SUCCESS" : attempts >= maxAttempts ? "DEAD" : "FAILED",
      completedAt: ok || attempts >= maxAttempts ? new Date() : null,
      nextAttemptAt: ok || attempts >= maxAttempts ? null : new Date(),
    },
  });

  if (!ok && attempts < maxAttempts) {
    throw new Error(lastError ?? "Webhook delivery failed");
  }
  return { ok, status: responseStatus };
}

export async function testClinicWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  endpointId: string,
) {
  const clinic = await requireOwnedClinic(db, userId);
  const endpoint = await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.clinicId !== clinic.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  return enqueueTestDelivery(db, endpoint.id, {
    clinicId: endpoint.clinicId,
    doctorProfileId: endpoint.doctorProfileId,
  });
}

export async function testDoctorWebhookEndpoint(
  db: PrismaClient,
  userId: string,
  endpointId: string,
) {
  const doctor = await getDoctorByUserId(db, userId);
  if (!doctor) {
    throw new AuthorizationError(
      "DOCTOR_NOT_FOUND",
      "Start doctor onboarding first.",
      404,
    );
  }
  const endpoint = await loadOwnedEndpoint(db, endpointId, async (row) => {
    if (row.doctorProfileId !== doctor.id) {
      throw new AuthorizationError(
        "WEBHOOK_NOT_FOUND",
        "Webhook endpoint not found.",
        404,
      );
    }
  });
  return enqueueTestDelivery(db, endpoint.id, {
    clinicId: endpoint.clinicId,
    doctorProfileId: endpoint.doctorProfileId,
  });
}

async function enqueueTestDelivery(
  db: PrismaClient,
  endpointId: string,
  owners: { clinicId: string | null; doctorProfileId: string | null },
) {
  const deliveryId = `del_${randomBytes(12).toString("hex")}`;
  const payload = {
    id: deliveryId,
    type: "webhook.test",
    createdAt: new Date().toISOString(),
    data: {
      message: "Docbook webhook test ping",
      clinicId: owners.clinicId,
      doctorProfileId: owners.doctorProfileId,
    },
  } as Prisma.InputJsonValue;
  const row = await db.webhookDelivery.create({
    data: {
      endpointId,
      event: "webhook.test",
      deliveryId,
      payload,
      status: "PENDING",
    },
  });
  await scheduleDelivery(db, row.id);
  return {
    deliveryId,
    deliveryDbId: row.id,
  };
}

export async function replayWebhookDelivery(
  db: PrismaClient,
  deliveryDbId: string,
) {
  const delivery = await db.webhookDelivery.findUnique({
    where: { id: deliveryDbId },
  });
  if (!delivery) {
    throw new AuthorizationError(
      "DELIVERY_NOT_FOUND",
      "Delivery not found.",
      404,
    );
  }
  await db.webhookDelivery.update({
    where: { id: deliveryDbId },
    data: {
      status: "PENDING",
      attempts: 0,
      lastError: null,
      completedAt: null,
    },
  });
  await scheduleDelivery(db, deliveryDbId, true);
  return { deliveryId: delivery.deliveryId };
}
