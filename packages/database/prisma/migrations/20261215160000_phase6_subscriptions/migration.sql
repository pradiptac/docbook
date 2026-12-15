-- CreateEnum
CREATE TYPE "PlanAudience" AS ENUM ('DOCTOR', 'CLINIC');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED');

-- AlterTable
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '6';

-- CreateTable
CREATE TABLE "subscription_plan" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "audience" "PlanAudience" NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefaultFree" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPlaceholder" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_feature" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "featureKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "limitValue" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_feature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "planId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "subscription_owner_xor_check" CHECK (
      ("doctorProfileId" IS NOT NULL AND "clinicId" IS NULL)
      OR ("doctorProfileId" IS NULL AND "clinicId" IS NOT NULL)
    )
);

-- CreateTable
CREATE TABLE "subscription_event" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "metadata" JSONB,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_counter" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "featureKey" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_counter_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "usage_counter_owner_xor_check" CHECK (
      ("doctorProfileId" IS NOT NULL AND "clinicId" IS NULL)
      OR ("doctorProfileId" IS NULL AND "clinicId" IS NOT NULL)
    )
);

-- CreateTable
CREATE TABLE "usage_event" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "featureKey" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_event_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "usage_event_owner_xor_check" CHECK (
      ("doctorProfileId" IS NOT NULL AND "clinicId" IS NULL)
      OR ("doctorProfileId" IS NULL AND "clinicId" IS NOT NULL)
    )
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plan_code_key" ON "subscription_plan"("code");

-- CreateIndex
CREATE INDEX "subscription_plan_audience_isActive_idx" ON "subscription_plan"("audience", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "plan_feature_planId_featureKey_key" ON "plan_feature"("planId", "featureKey");

-- CreateIndex
CREATE INDEX "plan_feature_featureKey_idx" ON "plan_feature"("featureKey");

-- CreateIndex
CREATE INDEX "subscription_doctorProfileId_status_idx" ON "subscription"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "subscription_clinicId_status_idx" ON "subscription"("clinicId", "status");

-- CreateIndex
CREATE INDEX "subscription_planId_idx" ON "subscription"("planId");

-- One active/trialing subscription per doctor
CREATE UNIQUE INDEX "subscription_active_doctor_key"
ON "subscription" ("doctorProfileId")
WHERE "doctorProfileId" IS NOT NULL AND "status" IN ('ACTIVE', 'TRIALING');

-- One active/trialing subscription per clinic
CREATE UNIQUE INDEX "subscription_active_clinic_key"
ON "subscription" ("clinicId")
WHERE "clinicId" IS NOT NULL AND "status" IN ('ACTIVE', 'TRIALING');

-- CreateIndex
CREATE INDEX "subscription_event_subscriptionId_idx" ON "subscription_event"("subscriptionId");

-- CreateIndex
CREATE INDEX "subscription_event_createdAt_idx" ON "subscription_event"("createdAt");

-- CreateIndex
CREATE INDEX "usage_counter_featureKey_periodStart_idx" ON "usage_counter"("featureKey", "periodStart");

-- CreateIndex
CREATE INDEX "usage_counter_doctorProfileId_featureKey_idx" ON "usage_counter"("doctorProfileId", "featureKey");

-- CreateIndex
CREATE INDEX "usage_counter_clinicId_featureKey_idx" ON "usage_counter"("clinicId", "featureKey");

CREATE UNIQUE INDEX "usage_counter_doctor_feature_period_key"
ON "usage_counter" ("doctorProfileId", "featureKey", "periodStart")
WHERE "doctorProfileId" IS NOT NULL;

CREATE UNIQUE INDEX "usage_counter_clinic_feature_period_key"
ON "usage_counter" ("clinicId", "featureKey", "periodStart")
WHERE "clinicId" IS NOT NULL;

-- CreateIndex
CREATE INDEX "usage_event_featureKey_createdAt_idx" ON "usage_event"("featureKey", "createdAt");

-- CreateIndex
CREATE INDEX "usage_event_doctorProfileId_idx" ON "usage_event"("doctorProfileId");

-- CreateIndex
CREATE INDEX "usage_event_clinicId_idx" ON "usage_event"("clinicId");

-- AddForeignKey
ALTER TABLE "plan_feature" ADD CONSTRAINT "plan_feature_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_event" ADD CONSTRAINT "subscription_event_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_counter" ADD CONSTRAINT "usage_counter_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_counter" ADD CONSTRAINT "usage_counter_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_event" ADD CONSTRAINT "usage_event_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_event" ADD CONSTRAINT "usage_event_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
