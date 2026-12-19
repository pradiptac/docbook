-- OTP sign-in only reaches accounts whose phone was proven by OTP.
ALTER TABLE "user" ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3);

-- Accounts created by OTP sign-in proved their phone when they were made.
UPDATE "user" SET "phoneVerifiedAt" = "createdAt" WHERE "id" LIKE 'otp\_%' AND "phone" IS NOT NULL;
