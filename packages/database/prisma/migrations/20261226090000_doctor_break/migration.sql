-- Doctor "Take a break" (visit changes Phase B)
ALTER TABLE "doctor_profile" ADD COLUMN     "breakReason" TEXT,
ADD COLUMN     "breakStartedAt" TIMESTAMP(3),
ADD COLUMN     "breakUntil" TIMESTAMP(3);
