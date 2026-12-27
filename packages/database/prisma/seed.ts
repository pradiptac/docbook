import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { HEALTH_CONCERNS } from "../src/health-concerns";

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const SPECIALITIES = [
  ["General Physician", "general-physician"],
  ["Family Medicine", "family-medicine"],
  ["Internal Medicine", "internal-medicine"],
  ["Cardiology", "cardiology"],
  ["Cardiac Surgery", "cardiac-surgery"],
  ["Dermatology", "dermatology"],
  ["Pediatrics", "pediatrics"],
  ["Neonatology", "neonatology"],
  ["Pediatric Surgery", "pediatric-surgery"],
  ["Orthopedics", "orthopedics"],
  ["Sports Medicine", "sports-medicine"],
  ["Gynecology", "gynecology"],
  ["Obstetrics", "obstetrics"],
  ["IVF / Reproductive Medicine", "ivf-reproductive-medicine"],
  ["ENT", "ent"],
  ["Psychiatry", "psychiatry"],
  ["Psychology", "psychology"],
  ["General Surgery", "general-surgery"],
  ["Laparoscopic Surgery", "laparoscopic-surgery"],
  ["Plastic Surgery", "plastic-surgery"],
  ["Vascular Surgery", "vascular-surgery"],
  ["Neurosurgery", "neurosurgery"],
  ["Neurology", "neurology"],
  ["Ophthalmology", "ophthalmology"],
  ["Dentistry", "dentistry"],
  ["Oral & Maxillofacial Surgery", "oral-maxillofacial-surgery"],
  ["Gastroenterology", "gastroenterology"],
  ["Hepatology", "hepatology"],
  ["Nephrology", "nephrology"],
  ["Urology", "urology"],
  ["Andrology", "andrology"],
  ["Pulmonology", "pulmonology"],
  ["Endocrinology", "endocrinology"],
  ["Diabetology", "diabetology"],
  ["Rheumatology", "rheumatology"],
  ["Oncology", "oncology"],
  ["Surgical Oncology", "surgical-oncology"],
  ["Hematology", "hematology"],
  ["Immunology", "immunology"],
  ["Infectious Disease", "infectious-disease"],
  ["Critical Care", "critical-care"],
  ["Emergency Medicine", "emergency-medicine"],
  ["Anesthesiology", "anesthesiology"],
  ["Pain Management", "pain-management"],
  ["Radiology", "radiology"],
  ["Interventional Radiology", "interventional-radiology"],
  ["Pathology", "pathology"],
  ["Nuclear Medicine", "nuclear-medicine"],
  ["Geriatrics", "geriatrics"],
  ["Physiotherapy", "physiotherapy"],
  ["Dietetics & Nutrition", "dietetics-nutrition"],
  ["Ayurveda", "ayurveda"],
  ["Homoeopathy", "homoeopathy"],
  ["Unani", "unani"],
  ["Speech Therapy", "speech-therapy"],
  ["Occupational Therapy", "occupational-therapy"],
] as const;

const QUALIFICATIONS = [
  ["MBBS", "mbbs"],
  ["BDS", "bds"],
  ["BAMS", "bams"],
  ["BHMS", "bhms"],
  ["BUMS", "bums"],
  ["BNYS", "bnys"],
  ["BVSc & AH", "bvsc-ah"],
  ["BPT", "bpt"],
  ["BOT", "bot"],
  ["BSc Nursing", "bsc-nursing"],
  ["MD", "md"],
  ["MS", "ms"],
  ["DNB", "dnb"],
  ["DM", "dm"],
  ["MCh", "mch"],
  ["MDS", "mds"],
  ["MD (Ayurveda)", "md-ayurveda"],
  ["MD (Homoeopathy)", "md-homoeopathy"],
  ["MPT", "mpt"],
  ["MSc Nursing", "msc-nursing"],
  ["Diploma in Child Health (DCH)", "dch"],
  ["Diploma in Obstetrics & Gynaecology (DGO)", "dgo"],
  ["Diploma in Orthopaedics (DOrtho)", "dortho"],
  ["Diploma in Anesthesiology (DA)", "da"],
  ["Diploma in Ophthalmology (DO)", "do"],
  ["Diploma in ENT (DLO)", "dlo"],
  ["Diploma in Radiology (DMRD)", "dmrd"],
  ["Fellowship", "fellowship"],
  ["PhD", "phd"],
  ["Other", "other"],
] as const;

const DEPARTMENTS = [
  ["General Medicine", "general-medicine"],
  ["Outpatient (OPD)", "outpatient-opd"],
  ["Emergency", "emergency"],
  ["ICU / Critical Care", "icu-critical-care"],
  ["Cardiology", "cardiology"],
  ["Cardiac Surgery", "cardiac-surgery"],
  ["Neurology", "neurology"],
  ["Neurosurgery", "neurosurgery"],
  ["Orthopedics", "orthopedics"],
  ["Pediatrics", "pediatrics"],
  ["Neonatology", "neonatology"],
  ["Obstetrics & Gynaecology", "obstetrics-gynaecology"],
  ["Oncology", "oncology"],
  ["Radiology", "radiology"],
  ["Pathology", "pathology"],
  ["Laboratory", "laboratory"],
  ["Anesthesiology", "anesthesiology"],
  ["ENT", "ent"],
  ["Ophthalmology", "ophthalmology"],
  ["Dermatology", "dermatology"],
  ["Psychiatry", "psychiatry"],
  ["Gastroenterology", "gastroenterology"],
  ["Nephrology", "nephrology"],
  ["Urology", "urology"],
  ["Pulmonology", "pulmonology"],
  ["Endocrinology", "endocrinology"],
  ["Rheumatology", "rheumatology"],
  ["Plastic Surgery", "plastic-surgery"],
  ["General Surgery", "general-surgery"],
  ["Dentistry", "dentistry"],
  ["Physiotherapy", "physiotherapy"],
  ["Pharmacy", "pharmacy"],
  ["Dietetics", "dietetics"],
  ["Ayurveda", "ayurveda"],
  ["Homoeopathy", "homoeopathy"],
  ["Telemedicine", "telemedicine"],
  ["Other", "other"],
] as const;

const REGISTRATION_COUNCILS = [
  ["National Medical Commission (NMC)", "nmc"],
  ["State Medical Council", "state-medical-council"],
  ["Dental Council of India (DCI)", "dci"],
  ["State Dental Council", "state-dental-council"],
  ["National Commission for Indian System of Medicine (NCISM)", "ncism"],
  ["National Commission for Homoeopathy (NCH)", "nch"],
  ["Indian Nursing Council", "indian-nursing-council"],
  ["Rehabilitation Council of India (RCI)", "rci"],
  ["Veterinary Council of India", "veterinary-council-of-india"],
  ["Other", "other"],
] as const;

const SPOKEN_LANGUAGES = [
  ["English", "english"],
  ["Hindi", "hindi"],
  ["Bengali", "bengali"],
  ["Telugu", "telugu"],
  ["Marathi", "marathi"],
  ["Tamil", "tamil"],
  ["Gujarati", "gujarati"],
  ["Urdu", "urdu"],
  ["Kannada", "kannada"],
  ["Odia", "odia"],
  ["Malayalam", "malayalam"],
  ["Punjabi", "punjabi"],
  ["Assamese", "assamese"],
  ["Maithili", "maithili"],
  ["Santali", "santali"],
  ["Kashmiri", "kashmiri"],
  ["Nepali", "nepali"],
  ["Konkani", "konkani"],
  ["Sindhi", "sindhi"],
  ["Dogri", "dogri"],
  ["Manipuri", "manipuri"],
  ["Bodo", "bodo"],
  ["Sanskrit", "sanskrit"],
  ["Other", "other"],
] as const;

/** Indian states & UTs — name, slug, ISO-ish code */
const INDIAN_STATES: Array<[string, string, string]> = [
  ["Andhra Pradesh", "andhra-pradesh", "AP"],
  ["Arunachal Pradesh", "arunachal-pradesh", "AR"],
  ["Assam", "assam", "AS"],
  ["Bihar", "bihar", "BR"],
  ["Chhattisgarh", "chhattisgarh", "CG"],
  ["Goa", "goa", "GA"],
  ["Gujarat", "gujarat", "GJ"],
  ["Haryana", "haryana", "HR"],
  ["Himachal Pradesh", "himachal-pradesh", "HP"],
  ["Jharkhand", "jharkhand", "JH"],
  ["Karnataka", "karnataka", "KA"],
  ["Kerala", "kerala", "KL"],
  ["Madhya Pradesh", "madhya-pradesh", "MP"],
  ["Maharashtra", "maharashtra", "MH"],
  ["Manipur", "manipur", "MN"],
  ["Meghalaya", "meghalaya", "ML"],
  ["Mizoram", "mizoram", "MZ"],
  ["Nagaland", "nagaland", "NL"],
  ["Odisha", "odisha", "OD"],
  ["Punjab", "punjab", "PB"],
  ["Rajasthan", "rajasthan", "RJ"],
  ["Sikkim", "sikkim", "SK"],
  ["Tamil Nadu", "tamil-nadu", "TN"],
  ["Telangana", "telangana", "TS"],
  ["Tripura", "tripura", "TR"],
  ["Uttar Pradesh", "uttar-pradesh", "UP"],
  ["Uttarakhand", "uttarakhand", "UK"],
  ["West Bengal", "west-bengal", "WB"],
  ["Andaman and Nicobar Islands", "andaman-and-nicobar-islands", "AN"],
  ["Chandigarh", "chandigarh", "CH"],
  ["Dadra and Nagar Haveli and Daman and Diu", "dadra-nagar-haveli-daman-diu", "DH"],
  ["Delhi", "delhi", "DL"],
  ["Jammu and Kashmir", "jammu-and-kashmir", "JK"],
  ["Ladakh", "ladakh", "LA"],
  ["Lakshadweep", "lakshadweep", "LD"],
  ["Puducherry", "puducherry", "PY"],
];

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
  { featureKey: "partner_api", enabled: true, limitValue: null },
  { featureKey: "max_api_requests_monthly", enabled: true, limitValue: 1000 },
  { featureKey: "visit_notes", enabled: false, limitValue: null },
  { featureKey: "custom_branding", enabled: false, limitValue: null },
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
  { featureKey: "sms_reminders", enabled: false, limitValue: null },
  { featureKey: "partner_api", enabled: true, limitValue: null },
  { featureKey: "max_api_requests_monthly", enabled: true, limitValue: 2000 },
  { featureKey: "clinic_sso", enabled: false, limitValue: null },
  { featureKey: "visit_notes", enabled: false, limitValue: null },
];

const DOCTOR_PRO_FEATURES = DOCTOR_FREE_FEATURES.map((f) => {
  if (f.featureKey === "max_monthly_bookings") return { ...f, limitValue: 1000 };
  if (f.featureKey === "max_locations") return { ...f, limitValue: 10 };
  if (f.featureKey === "max_clinic_associations") return { ...f, limitValue: 20 };
  if (f.featureKey === "max_api_requests_monthly") return { ...f, limitValue: 50_000 };
  if (
    [
      "advanced_analytics",
      "data_export",
      "priority_support",
      "sms_reminders",
      "telemedicine",
      "visit_notes",
      "custom_branding",
    ].includes(f.featureKey)
  ) {
    return { ...f, enabled: true };
  }
  return f;
});

const CLINIC_PRO_FEATURES = CLINIC_FREE_FEATURES.map((f) => {
  if (f.featureKey === "max_branches") return { ...f, limitValue: 25 };
  if (f.featureKey === "max_doctors") return { ...f, limitValue: 100 };
  if (f.featureKey === "max_staff") return { ...f, limitValue: 50 };
  if (f.featureKey === "max_monthly_bookings") return { ...f, limitValue: 5000 };
  if (f.featureKey === "max_api_requests_monthly") return { ...f, limitValue: 100_000 };
  if (
    [
      "custom_branding",
      "advanced_analytics",
      "data_export",
      "priority_support",
      "sms_reminders",
      "clinic_sso",
      "visit_notes",
    ].includes(f.featureKey)
  ) {
    return { ...f, enabled: true };
  }
  return f;
});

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
  let sort = 0;
  for (const [name, slug] of SPECIALITIES) {
    await prisma.speciality.upsert({
      where: { slug },
      create: { name, slug, sortOrder: sort, isActive: true },
      update: { name, sortOrder: sort, isActive: true },
    });
    sort += 1;
  }
  console.log(`seed: ${SPECIALITIES.length} specialities`);

  sort = 0;
  for (const [name, slug] of QUALIFICATIONS) {
    await prisma.qualification.upsert({
      where: { slug },
      create: { name, slug, sortOrder: sort, isActive: true },
      update: { name, sortOrder: sort, isActive: true },
    });
    sort += 1;
  }
  console.log(`seed: ${QUALIFICATIONS.length} qualifications`);

  sort = 0;
  for (const [name, slug] of DEPARTMENTS) {
    await prisma.department.upsert({
      where: { slug },
      create: { name, slug, sortOrder: sort, isActive: true },
      update: { name, sortOrder: sort, isActive: true },
    });
    sort += 1;
  }
  console.log(`seed: ${DEPARTMENTS.length} departments`);

  sort = 0;
  for (const [name, slug] of REGISTRATION_COUNCILS) {
    await prisma.registrationCouncil.upsert({
      where: { slug },
      create: { name, slug, sortOrder: sort, isActive: true },
      update: { name, sortOrder: sort, isActive: true },
    });
    sort += 1;
  }
  console.log(`seed: ${REGISTRATION_COUNCILS.length} registration councils`);

  sort = 0;
  for (const [name, slug] of SPOKEN_LANGUAGES) {
    await prisma.spokenLanguage.upsert({
      where: { slug },
      create: { name, slug, sortOrder: sort, isActive: true },
      update: { name, sortOrder: sort, isActive: true },
    });
    sort += 1;
  }
  console.log(`seed: ${SPOKEN_LANGUAGES.length} spoken languages`);

  sort = 0;
  for (const [name, slug, code] of INDIAN_STATES) {
    await prisma.indianState.upsert({
      where: { slug },
      create: { name, slug, code, sortOrder: sort, isActive: true },
      update: { name, code, sortOrder: sort, isActive: true },
    });
    sort += 1;
  }
  console.log(`seed: ${INDIAN_STATES.length} Indian states/UTs`);

  // Problems and body areas: create missing ones only, so admin edits stay.
  let concerns = 0;
  for (const [i, c] of HEALTH_CONCERNS.entries()) {
    const speciality = await prisma.speciality.findUnique({ where: { slug: c.speciality } });
    if (!speciality) continue;
    await prisma.healthConcern.upsert({
      where: { slug: c.slug },
      create: {
        slug: c.slug,
        name: c.name,
        hindiName: c.hindiName,
        kind: c.kind,
        keywords: c.keywords,
        icon: c.icon,
        specialityId: speciality.id,
        sortOrder: i,
      },
      update: {},
    });
    concerns += 1;
  }
  console.log(`seed: ${concerns} problems and body areas`);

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
    description:
      "Paid doctor plan — telemedicine, SMS reminders, 200 bookings/mo (D-052).",
    isDefaultFree: false,
    isPlaceholder: false,
    sortOrder: 10,
    pricePaise: 49900,
    billingInterval: "MONTHLY",
    features: DOCTOR_FREE_FEATURES.map((f) => {
      if (f.featureKey === "max_monthly_bookings") {
        return { ...f, limitValue: 200 };
      }
      if (f.featureKey === "max_api_requests_monthly") {
        return { ...f, limitValue: 10_000 };
      }
      if (
        [
          "telemedicine",
          "sms_reminders",
          "visit_notes",
          "data_export",
          "custom_branding",
        ].includes(f.featureKey)
      ) {
        return { ...f, enabled: true };
      }
      return f;
    }),
  });

  await upsertPlan({
    code: "clinic_basic",
    name: "Clinic Basic",
    audience: "CLINIC",
    description:
      "Paid clinic plan — branding, SMS reminders, 5 branches (D-052).",
    isDefaultFree: false,
    isPlaceholder: false,
    sortOrder: 10,
    pricePaise: 199900,
    billingInterval: "MONTHLY",
    features: CLINIC_FREE_FEATURES.map((f) => {
      if (f.featureKey === "max_branches") return { ...f, limitValue: 5 };
      if (f.featureKey === "max_monthly_bookings") return { ...f, limitValue: 500 };
      if (f.featureKey === "max_api_requests_monthly") {
        return { ...f, limitValue: 25_000 };
      }
      if (
        [
          "custom_branding",
          "sms_reminders",
          "visit_notes",
          "data_export",
        ].includes(f.featureKey)
      ) {
        return { ...f, enabled: true };
      }
      return f;
    }),
  });

  await upsertPlan({
    code: "doctor_pro",
    name: "Doctor Pro",
    audience: "DOCTOR",
    description: "Pro doctor — analytics, 1000 bookings/mo, 50k API calls (D-052).",
    isDefaultFree: false,
    isPlaceholder: false,
    sortOrder: 20,
    pricePaise: 149900,
    billingInterval: "MONTHLY",
    features: DOCTOR_PRO_FEATURES,
  });

  await upsertPlan({
    code: "clinic_pro",
    name: "Clinic Pro",
    audience: "CLINIC",
    description:
      "Pro clinic — SSO, branding, 25 branches, 100k API calls (D-052).",
    isDefaultFree: false,
    isPlaceholder: false,
    sortOrder: 20,
    pricePaise: 499900,
    billingInterval: "MONTHLY",
    features: CLINIC_PRO_FEATURES,
  });

  console.log("seed: free + basic + pro paid plans (D-052 commercial catalogue)");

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
        "Hi {{patientName}},\n\nYour DoctorX appointment is confirmed.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nWhere: {{where}}\n\n— DoctorX",
    },
    {
      key: "appointment_cancelled",
      channel: "EMAIL" as const,
      subject: "Appointment cancelled with {{doctorName}}",
      bodyText:
        "Hi {{patientName}},\n\nYour DoctorX appointment was cancelled.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nReason: {{reason}}\n\n— DoctorX",
    },
    {
      key: "appointment_reminder_24h",
      channel: "SMS" as const,
      subject: "Reminder",
      bodyText:
        "Docbook: appointment with {{doctorName}} tomorrow at {{when}} IST.",
    },
    {
      key: "appointment_reminder_2h",
      channel: "SMS" as const,
      subject: "Reminder",
      bodyText:
        "Docbook: appointment with {{doctorName}} in ~2h at {{when}} IST.",
    },
  ];
  for (const t of templates) {
    const dlt = await prisma.notificationTemplate.findUnique({
      where: { key_channel: { key: t.key, channel: t.channel } },
      select: { dltTemplateId: true },
    });
    await prisma.notificationTemplate.upsert({
      where: { key_channel: { key: t.key, channel: t.channel } },
      create: t,
      // Text registered with the DLT operator must not change under its id.
      update: dlt?.dltTemplateId ? {} : { subject: t.subject, bodyText: t.bodyText },
    });
  }
  console.log("seed: notification templates");

  await prisma.seoPage.upsert({
    where: { path: "/" },
    create: {
      path: "/",
      title: "DoctorX",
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
      description: "Search approved doctors and clinics on DoctorX.",
    },
    update: {},
  });
  console.log("seed: SEO pages");

  const doctorClassicConfig = {
    heroStyle: "classic",
    density: "comfortable",
    sections: [
      { id: "about", enabled: true },
      { id: "qualifications", enabled: true },
      { id: "locations", enabled: true },
      { id: "reviews", enabled: true },
      { id: "promo", enabled: true },
    ],
  };
  const clinicClassicConfig = {
    heroStyle: "classic",
    density: "comfortable",
    sections: [
      { id: "about", enabled: true },
      { id: "doctors", enabled: true },
      { id: "branches", enabled: true },
      { id: "reviews", enabled: true },
      { id: "promo", enabled: true },
    ],
  };

  const homeClassicConfig = {
    heroStyle: "classic",
    density: "comfortable",
    sections: [
      { id: "hero", enabled: true },
      { id: "specialities", enabled: true },
      { id: "cities", enabled: true },
      { id: "howItWorks", enabled: true },
      { id: "cta", enabled: true },
      { id: "body", enabled: true },
    ],
  };
  const generalClassicConfig = {
    heroStyle: "classic",
    density: "comfortable",
    sections: [
      { id: "hero", enabled: true },
      { id: "body", enabled: true },
      { id: "cta", enabled: false },
    ],
  };

  const landingTemplates: Array<{
    key: string;
    targetType: "DOCTOR" | "CLINIC" | "HOME" | "GENERAL";
    name: string;
    description: string;
    isDefault: boolean;
    sortOrder: number;
    config: object;
  }> = [
    {
      key: "doctor-classic",
      targetType: "DOCTOR",
      name: "Astryx Classic",
      description: "Current doctor profile layout with sticky booking card.",
      isDefault: true,
      sortOrder: 0,
      config: doctorClassicConfig,
    },
    {
      key: "doctor-split",
      targetType: "DOCTOR",
      name: "Clinical Split",
      description: "Two-column hero with next-available slot and Book CTA.",
      isDefault: false,
      sortOrder: 1,
      config: { ...doctorClassicConfig, heroStyle: "split" },
    },
    {
      key: "doctor-editorial",
      targetType: "DOCTOR",
      name: "Warm Editorial",
      description: "Warm hero with stats bar and clinic location cards.",
      isDefault: false,
      sortOrder: 2,
      config: { ...doctorClassicConfig, heroStyle: "editorial" },
    },
    {
      key: "doctor-compact",
      targetType: "DOCTOR",
      name: "Compact Booking-First",
      description: "Minimal header with prominent slot picker for mobile.",
      isDefault: false,
      sortOrder: 3,
      config: {
        ...doctorClassicConfig,
        heroStyle: "compact",
        density: "compact",
      },
    },
    {
      key: "clinic-classic",
      targetType: "CLINIC",
      name: "Astryx Classic",
      description: "Current clinic layout with doctors and branches.",
      isDefault: true,
      sortOrder: 0,
      config: clinicClassicConfig,
    },
    {
      key: "clinic-directory",
      targetType: "CLINIC",
      name: "Doctor Directory",
      description: "Doctors grid under the hero with speciality chips.",
      isDefault: false,
      sortOrder: 1,
      config: { ...clinicClassicConfig, heroStyle: "split" },
    },
    {
      key: "clinic-editorial",
      targetType: "CLINIC",
      name: "Warm Editorial",
      description: "Cover-style hero with facilities and branch cards.",
      isDefault: false,
      sortOrder: 2,
      config: { ...clinicClassicConfig, heroStyle: "editorial" },
    },
    {
      key: "clinic-compact",
      targetType: "CLINIC",
      name: "Compact Booking-First",
      description: "Branch selector and doctor list optimised for mobile.",
      isDefault: false,
      sortOrder: 3,
      config: {
        ...clinicClassicConfig,
        heroStyle: "compact",
        density: "compact",
      },
    },
    {
      key: "home-classic",
      targetType: "HOME",
      name: "Home Classic",
      description: "Default public homepage with hero, discovery, and CTA.",
      isDefault: true,
      sortOrder: 0,
      config: homeClassicConfig,
    },
    {
      key: "home-editorial",
      targetType: "HOME",
      name: "Home Editorial",
      description: "Warm editorial homepage with rich body content.",
      isDefault: false,
      sortOrder: 1,
      config: { ...homeClassicConfig, heroStyle: "editorial" },
    },
    {
      key: "home-minimal",
      targetType: "HOME",
      name: "Home Minimal",
      description: "Compact homepage focused on search and booking CTA.",
      isDefault: false,
      sortOrder: 2,
      config: {
        ...homeClassicConfig,
        heroStyle: "compact",
        density: "compact",
      },
    },
    {
      key: "general-article",
      targetType: "GENERAL",
      name: "General Article",
      description: "Single-column article layout with Summernote body.",
      isDefault: true,
      sortOrder: 0,
      config: generalClassicConfig,
    },
    {
      key: "general-landing",
      targetType: "GENERAL",
      name: "General Landing",
      description: "Marketing landing with hero, body, and optional CTA.",
      isDefault: false,
      sortOrder: 1,
      config: {
        ...generalClassicConfig,
        heroStyle: "split",
        sections: [
          { id: "hero", enabled: true },
          { id: "body", enabled: true },
          { id: "cta", enabled: true },
        ],
      },
    },
    {
      key: "general-blank",
      targetType: "GENERAL",
      name: "General Blank",
      description: "Minimal shell for free-form Summernote content.",
      isDefault: false,
      sortOrder: 2,
      config: {
        heroStyle: "classic",
        density: "comfortable",
        sections: [{ id: "body", enabled: true }],
      },
    },
  ];

  for (const t of landingTemplates) {
    await prisma.landingTemplate.upsert({
      where: { key: t.key },
      create: t,
      update: {
        name: t.name,
        description: t.description,
        isDefault: t.isDefault,
        sortOrder: t.sortOrder,
        config: t.config,
        targetType: t.targetType,
      },
    });
  }
  console.log(`seed: ${landingTemplates.length} landing templates`);

  await prisma.cmsPage.upsert({
    where: { slug: "frontpage" },
    create: {
      slug: "frontpage",
      title: "Frontpage",
      category: "home",
      status: "DRAFT",
      seoTitle: "DoctorX",
      seoDescription:
        "Discover approved doctors and clinics across India. Book appointments with clear availability.",
      draftData: {
        blocks: [
          { id: "hero", enabled: true, order: 0 },
          { id: "specialities", enabled: true, order: 1 },
          { id: "cities", enabled: true, order: 2 },
          { id: "howItWorks", enabled: true, order: 3 },
          { id: "cta", enabled: true, order: 4 },
        ],
        hero: {
          eyebrow: { en: "" },
          headline: { en: "" },
          subheadline: { en: "" },
        },
        bodyHtml: "",
      },
      bodyHtml: "",
    },
    update: {
      category: "home",
      seoTitle: "DoctorX",
      seoDescription:
        "Discover approved doctors and clinics across India. Book appointments with clear availability.",
    },
  });
  console.log("seed: frontpage CMS page");

  await prisma.schemaMeta.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", phase: "14" },
    update: { phase: "14" },
  });
  console.log("seed: schema phase=14");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
