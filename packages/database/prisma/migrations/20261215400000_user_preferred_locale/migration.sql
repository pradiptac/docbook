-- Preferred UI locale for signed-in users (Indian language support).
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "preferredLocale" TEXT;
