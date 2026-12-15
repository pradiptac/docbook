import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const SPECIALITIES = [
  ["Family Medicine", "family-medicine"],
  ["Cardiology", "cardiology"],
  ["Dermatology", "dermatology"],
  ["Pediatrics", "pediatrics"],
  ["Orthopedics", "orthopedics"],
  ["Gynecology", "gynecology"],
  ["ENT", "ent"],
  ["Psychiatry", "psychiatry"],
  ["General Surgery", "general-surgery"],
  ["Ophthalmology", "ophthalmology"],
] as const;

/**
 * Provisional Free limits (D-003 still open). Marked isPlaceholder=true.
 * Do not treat these as commercial commitments.
 */
const DOCTOR_FREE_FEATURES: Array<{
  featureKey: string;
  enabled: boolean;
  limitValue: number | null;
}> = [
  { featureKey: "public_profile", enabled: true, limitValue: null },
  { featureKey: "online_booking", enabled: true, limitValue: null },
  { featureKey: "max_locations", enabled: true, limitValue: 2 },
  { featureKey: "max_clinic_associations", enabled: true, limitValue: 3 },
  { featureKey: "max_monthly_bookings", enabled: true, limitValue: 50 },
  { featureKey: "advanced_analytics", enabled: false, limitValue: null },
  { featureKey: "data_export", enabled: false, limitValue: null },
  { featureKey: "priority_support", enabled: false, limitValue: null },
  { featureKey: "sms_reminders", enabled: false, limitValue: null },
];

const CLINIC_FREE_FEATURES: Array<{
  featureKey: string;
  enabled: boolean;
  limitValue: number | null;
}> = [
  { featureKey: "max_branches", enabled: true, limitValue: 2 },
  { featureKey: "max_doctors", enabled: true, limitValue: 5 },
  { featureKey: "max_staff", enabled: true, limitValue: 3 },
  { featureKey: "max_monthly_bookings", enabled: true, limitValue: 100 },
  { featureKey: "custom_branding", enabled: false, limitValue: null },
  { featureKey: "advanced_analytics", enabled: false, limitValue: null },
  { featureKey: "data_export", enabled: false, limitValue: null },
  { featureKey: "priority_support", enabled: false, limitValue: null },
];

async function upsertPlan(input: {
  code: string;
  name: string;
  audience: "DOCTOR" | "CLINIC";
  description: string;
  isDefaultFree: boolean;
  sortOrder: number;
  features: Array<{
    featureKey: string;
    enabled: boolean;
    limitValue: number | null;
  }>;
}) {
  const plan = await prisma.subscriptionPlan.upsert({
    where: { code: input.code },
    create: {
      code: input.code,
      name: input.name,
      audience: input.audience,
      description: input.description,
      isDefaultFree: input.isDefaultFree,
      isPlaceholder: true,
      sortOrder: input.sortOrder,
      isActive: true,
    },
    update: {
      name: input.name,
      description: input.description,
      isDefaultFree: input.isDefaultFree,
      isPlaceholder: true,
      sortOrder: input.sortOrder,
      isActive: true,
    },
  });

  for (const feature of input.features) {
    await prisma.planFeature.upsert({
      where: {
        planId_featureKey: {
          planId: plan.id,
          featureKey: feature.featureKey,
        },
      },
      create: {
        planId: plan.id,
        featureKey: feature.featureKey,
        enabled: feature.enabled,
        limitValue: feature.limitValue,
      },
      update: {
        enabled: feature.enabled,
        limitValue: feature.limitValue,
      },
    });
  }
}

async function main() {
  for (const [name, slug] of SPECIALITIES) {
    await prisma.speciality.upsert({
      where: { slug },
      create: { name, slug },
      update: { name },
    });
  }
  console.log(`seed: ${SPECIALITIES.length} specialities`);

  await upsertPlan({
    code: "doctor_free",
    name: "Doctor Free",
    audience: "DOCTOR",
    description:
      "Provisional free doctor plan (placeholder limits — D-003 open).",
    isDefaultFree: true,
    sortOrder: 0,
    features: DOCTOR_FREE_FEATURES,
  });

  await upsertPlan({
    code: "clinic_free",
    name: "Clinic Free",
    audience: "CLINIC",
    description:
      "Provisional free clinic plan (placeholder limits — D-003 open).",
    isDefaultFree: true,
    sortOrder: 0,
    features: CLINIC_FREE_FEATURES,
  });

  console.log("seed: doctor_free + clinic_free plans (placeholder limits)");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
