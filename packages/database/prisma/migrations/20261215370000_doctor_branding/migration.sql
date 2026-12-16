-- Doctor custom branding colors (parity with clinic D-052 branding).
ALTER TABLE "doctor_profile" ADD COLUMN IF NOT EXISTS "brandPrimaryColor" TEXT;
ALTER TABLE "doctor_profile" ADD COLUMN IF NOT EXISTS "brandAccentColor" TEXT;
