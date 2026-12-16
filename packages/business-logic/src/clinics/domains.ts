import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { hasFeature } from "../subscriptions/service";
import { requireOwnedClinic } from "./service";

function domainToken(clinicId: string) {
  return createHash("sha256")
    .update(`docbook-domain:${clinicId}:${randomBytes(8).toString("hex")}`)
    .digest("hex")
    .slice(0, 16);
}

export async function setClinicCustomDomain(
  db: PrismaClient,
  ownerUserId: string,
  domain: string | null,
) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  if (domain) {
    const ok = await hasFeature(
      db,
      { kind: "clinic", clinicId: clinic.id },
      "custom_branding",
    );
    if (!ok) {
      throw new AuthorizationError(
        "FEATURE_REQUIRED",
        "Custom domains require the custom_branding entitlement.",
        402,
      );
    }
    const normalized = domain.trim().toLowerCase().replace(/^https?:\/\//, "");
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(normalized)) {
      throw new AuthorizationError(
        "INVALID_DOMAIN",
        "Enter a valid hostname (e.g. book.clinic.example).",
        400,
      );
    }
    const clash = await db.clinic.findFirst({
      where: { customDomain: normalized, NOT: { id: clinic.id } },
    });
    if (clash) {
      throw new AuthorizationError(
        "DOMAIN_TAKEN",
        "That custom domain is already in use.",
        409,
      );
    }
    const updated = await db.clinic.update({
      where: { id: clinic.id },
      data: {
        customDomain: normalized,
        customDomainVerifiedAt: null,
      },
    });
    return {
      customDomain: updated.customDomain,
      verifiedAt: null,
      txtChallenge: `docbook-verify=${domainToken(clinic.id)}`,
    };
  }

  const updated = await db.clinic.update({
    where: { id: clinic.id },
    data: { customDomain: null, customDomainVerifiedAt: null },
  });
  return {
    customDomain: updated.customDomain,
    verifiedAt: null,
    txtChallenge: null,
  };
}

/** Stub verification — marks verified when DOCBOOK_DOMAIN_VERIFY_SKIP=1 or after set. */
export async function verifyClinicCustomDomain(
  db: PrismaClient,
  ownerUserId: string,
) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  if (!clinic.customDomain) {
    throw new AuthorizationError(
      "NO_DOMAIN",
      "Set a custom domain before verifying.",
      400,
    );
  }
  const skip = process.env.DOCBOOK_DOMAIN_VERIFY_SKIP === "1";
  if (!skip && process.env.NODE_ENV === "production") {
    // Production would TXT-lookup; for now require skip flag or accept as pending ops.
    throw new AuthorizationError(
      "VERIFY_PENDING",
      "DNS TXT verification is pending operations setup. Set DOCBOOK_DOMAIN_VERIFY_SKIP=1 in non-prod.",
      501,
    );
  }
  const updated = await db.clinic.update({
    where: { id: clinic.id },
    data: { customDomainVerifiedAt: new Date() },
  });
  return {
    customDomain: updated.customDomain,
    verifiedAt: updated.customDomainVerifiedAt?.toISOString() ?? null,
  };
}

export async function resolveClinicByHost(
  db: PrismaClient,
  host: string,
) {
  const normalized = host.trim().toLowerCase().split(":")[0];
  if (!normalized) return null;
  return db.clinic.findFirst({
    where: {
      customDomain: normalized,
      customDomainVerifiedAt: { not: null },
      verificationStatus: "APPROVED",
    },
    select: {
      id: true,
      slug: true,
      name: true,
      brandPrimaryColor: true,
      brandAccentColor: true,
      logoObjectKey: true,
    },
  });
}

export async function updateClinicGstins(
  db: PrismaClient,
  ownerUserId: string,
  input: { primaryGstin?: string | null; additionalGstins?: string[] },
) {
  const clinic = await requireOwnedClinic(db, ownerUserId);
  const additional = (input.additionalGstins ?? [])
    .map((g) => g.trim().toUpperCase())
    .filter(Boolean);
  const updated = await db.clinic.update({
    where: { id: clinic.id },
    data: {
      ...(input.primaryGstin !== undefined
        ? { gstin: input.primaryGstin?.trim().toUpperCase() || null }
        : {}),
      additionalGstins: additional,
    },
  });
  return {
    gstin: updated.gstin,
    additionalGstins: additional,
    currency: updated.currency,
  };
}
