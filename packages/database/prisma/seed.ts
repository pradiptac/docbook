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
 * Free plan limits (D-003 locked). Editable later via admin plan catalogue.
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
  { featureKey: "telemedicine", enabled: false, limitValue: null },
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
  isPlaceholder?: boolean;
  sortOrder: number;
  pricePaise?: number | null;
  billingInterval?: string | null;
  features: Array<{
    featureKey: string;
    enabled: boolean;
    limitValue: number | null;
  }>;
}) {
  const isPlaceholder = input.isPlaceholder ?? false;
  const plan = await prisma.subscriptionPlan.upsert({
    where: { code: input.code },
    create: {
      code: input.code,
      name: input.name,
      audience: input.audience,
      description: input.description,
      isDefaultFree: input.isDefaultFree,
      isPlaceholder,
      sortOrder: input.sortOrder,
      isActive: true,
      pricePaise: input.pricePaise ?? null,
      billingInterval: input.billingInterval ?? null,
      currency: "INR",
    },
    update: {
      name: input.name,
      description: input.description,
      isDefaultFree: input.isDefaultFree,
      isPlaceholder,
      sortOrder: input.sortOrder,
      isActive: true,
      pricePaise: input.pricePaise ?? null,
      billingInterval: input.billingInterval ?? null,
      currency: "INR",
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
      "Free doctor plan — 2 locations, 3 clinic associations, 50 bookings/month (D-003).",
    isDefaultFree: true,
    isPlaceholder: false,
    sortOrder: 0,
    features: DOCTOR_FREE_FEATURES,
  });

  await upsertPlan({
    code: "clinic_free",
    name: "Clinic Free",
    audience: "CLINIC",
    description:
      "Free clinic plan — 2 branches, 5 doctors, 3 staff, 100 bookings/month (D-003).",
    isDefaultFree: true,
    isPlaceholder: false,
    sortOrder: 0,
    features: CLINIC_FREE_FEATURES,
  });

  await upsertPlan({
    code: "doctor_basic",
    name: "Doctor Basic",
    audience: "DOCTOR",
    description: "Paid doctor plan (placeholder pricing — sandbox checkout).",
    isDefaultFree: false,
    sortOrder: 10,
    pricePaise: 49900,
    billingInterval: "MONTHLY",
    features: DOCTOR_FREE_FEATURES.map((f) => {
      if (f.featureKey === "max_monthly_bookings") {
        return { ...f, limitValue: 200 };
      }
      if (f.featureKey === "telemedicine") {
        return { ...f, enabled: true };
      }
      return f;
    }),
  });

  await upsertPlan({
    code: "clinic_basic",
    name: "Clinic Basic",
    audience: "CLINIC",
    description: "Paid clinic plan (placeholder pricing — sandbox checkout).",
    isDefaultFree: false,
    sortOrder: 10,
    pricePaise: 199900,
    billingInterval: "MONTHLY",
    features: CLINIC_FREE_FEATURES.map((f) =>
      f.featureKey === "max_branches" ? { ...f, limitValue: 5 } : f,
    ),
  });

  console.log(
    "seed: free + basic paid plans (placeholder limits/pricing)",
  );

  const adminEmail = process.env.DOCBOOK_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    const user = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (user) {
      await prisma.userRole.upsert({
        where: { userId_role: { userId: user.id, role: "SUPER_ADMIN" } },
        create: { userId: user.id, role: "SUPER_ADMIN" },
        update: {},
      });
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: "admin.super_admin_seeded",
          entityType: "user",
          entityId: user.id,
          metadata: { email: adminEmail },
        },
      });
      console.log(`seed: SUPER_ADMIN granted to ${adminEmail}`);
    } else {
      console.log(
        `seed: DOCBOOK_SUPER_ADMIN_EMAIL=${adminEmail} set but user not found — register first`,
      );
    }
  }

  const templates = [
    {
      key: "appointment_confirmed",
      channel: "EMAIL" as const,
      subject: "Appointment confirmed with {{doctorName}}",
      bodyText:
        "Hi {{patientName}},\n\nYour Docbook appointment is confirmed.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nWhere: {{where}}\n\n— Docbook",
    },
    {
      key: "appointment_cancelled",
      channel: "EMAIL" as const,
      subject: "Appointment cancelled with {{doctorName}}",
      bodyText:
        "Hi {{patientName}},\n\nYour Docbook appointment was cancelled.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nReason: {{reason}}\n\n— Docbook",
    },
  ];
  for (const t of templates) {
    await prisma.notificationTemplate.upsert({
      where: { key_channel: { key: t.key, channel: t.channel } },
      create: t,
      update: {
        subject: t.subject,
        bodyText: t.bodyText,
      },
    });
  }
  console.log("seed: notification templates");

  await prisma.seoPage.upsert({
    where: { path: "/" },
    create: {
      path: "/",
      title: "Docbook",
      description:
        "Discover approved doctors and clinics across India. Book appointments with clear availability.",
    },
    update: {},
  });
  await prisma.seoPage.upsert({
    where: { path: "/search" },
    create: {
      path: "/search",
      title: "Find care",
      description: "Search approved doctors and clinics on Docbook.",
    },
    update: {},
  });
  console.log("seed: SEO pages");

  await prisma.schemaMeta.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", phase: "13" },
    update: { phase: "13" },
  });
  console.log("seed: schema phase=13");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
