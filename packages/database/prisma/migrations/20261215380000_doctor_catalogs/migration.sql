-- Doctor registration catalogues: qualifications, departments, councils;
-- expand speciality with sort/active flags.

ALTER TABLE "speciality" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "speciality" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS "speciality_isActive_sortOrder_idx" ON "speciality"("isActive", "sortOrder");

CREATE TABLE IF NOT EXISTS "qualification" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "qualification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "qualification_name_key" ON "qualification"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "qualification_slug_key" ON "qualification"("slug");
CREATE INDEX IF NOT EXISTS "qualification_isActive_sortOrder_idx" ON "qualification"("isActive", "sortOrder");

CREATE TABLE IF NOT EXISTS "department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "department_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "department_name_key" ON "department"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "department_slug_key" ON "department"("slug");
CREATE INDEX IF NOT EXISTS "department_isActive_sortOrder_idx" ON "department"("isActive", "sortOrder");

CREATE TABLE IF NOT EXISTS "registration_council" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "registration_council_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "registration_council_name_key" ON "registration_council"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "registration_council_slug_key" ON "registration_council"("slug");
CREATE INDEX IF NOT EXISTS "registration_council_isActive_sortOrder_idx" ON "registration_council"("isActive", "sortOrder");

ALTER TABLE "doctor_profile" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
CREATE INDEX IF NOT EXISTS "doctor_profile_departmentId_idx" ON "doctor_profile"("departmentId");

DO $$ BEGIN
  ALTER TABLE "doctor_profile"
    ADD CONSTRAINT "doctor_profile_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "department"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "doctor_qualification" ADD COLUMN IF NOT EXISTS "qualificationId" TEXT;
CREATE INDEX IF NOT EXISTS "doctor_qualification_qualificationId_idx" ON "doctor_qualification"("qualificationId");

DO $$ BEGIN
  ALTER TABLE "doctor_qualification"
    ADD CONSTRAINT "doctor_qualification_qualificationId_fkey"
    FOREIGN KEY ("qualificationId") REFERENCES "qualification"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "clinic_department" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    CONSTRAINT "clinic_department_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "clinic_department_clinicId_departmentId_key"
  ON "clinic_department"("clinicId", "departmentId");
CREATE INDEX IF NOT EXISTS "clinic_department_departmentId_idx"
  ON "clinic_department"("departmentId");

DO $$ BEGIN
  ALTER TABLE "clinic_department"
    ADD CONSTRAINT "clinic_department_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinic"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "clinic_department"
    ADD CONSTRAINT "clinic_department_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "department"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "spoken_language" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "spoken_language_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "spoken_language_name_key" ON "spoken_language"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "spoken_language_slug_key" ON "spoken_language"("slug");
CREATE INDEX IF NOT EXISTS "spoken_language_isActive_sortOrder_idx" ON "spoken_language"("isActive", "sortOrder");

CREATE TABLE IF NOT EXISTS "indian_state" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "code" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "indian_state_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "indian_state_name_key" ON "indian_state"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "indian_state_slug_key" ON "indian_state"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "indian_state_code_key" ON "indian_state"("code");
CREATE INDEX IF NOT EXISTS "indian_state_isActive_sortOrder_idx" ON "indian_state"("isActive", "sortOrder");
