-- Takes medical tourism out of the database again. Read
-- docs/MEDICAL_TOURISM_ROLLBACK.md first: turning the switch off, or going back
-- to the older app, normally does not need this.
--
-- It deletes every trip, consent, partner and trip plan for good. It changes
-- nothing and stops if a coordination fee was ever charged, because payments,
-- invoices and refunds must be kept.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f docs/sql/tourism-rollback.sql
BEGIN;

LOCK TABLE "payment" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "payment" WHERE "purpose" = 'COORDINATION_FEE') THEN
    RAISE EXCEPTION 'Coordination fee payments exist and must be kept. Nothing was changed.';
  END IF;
END $$;

ALTER TABLE "payment" DROP COLUMN "tourismFeeId";

DROP TABLE
  "tourism_fee",
  "tourism_itinerary_item",
  "tourism_partner_quote",
  "tourism_partner_question",
  "tourism_partner_request",
  "tourism_partner_document",
  "tourism_partner",
  "tourism_booking_link",
  "tourism_provider_option",
  "tourism_provider_question",
  "tourism_provider_request",
  "tourism_invite_link",
  "tourism_case_note",
  "tourism_case_event",
  "tourism_consent_record",
  "tourism_consent_grant",
  "tourism_case_member",
  "tourism_case";

DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT typname FROM pg_type
           WHERE typtype = 'e' AND typname LIKE 'Tourism%'
             AND typnamespace = current_schema()::regnamespace
  LOOP
    EXECUTE format('DROP TYPE %I', t);
  END LOOP;
END $$;

-- The older app cannot read these roles. The accounts themselves stay.
DELETE FROM "user_role" WHERE "role"::text IN ('TOURISM_COORDINATOR', 'TOURISM_PARTNER');
DELETE FROM "system_setting" WHERE "key" LIKE 'tourism.%';
DELETE FROM "patient_moment" WHERE "key" LIKE 'trip:%';

-- The two role names stay in their list, unused: Postgres cannot take a value
-- out, and the upgrade accepts that they are there. The payment purpose is
-- rebuilt without the fee, because the upgrade adds it again.
ALTER TYPE "PaymentPurpose" RENAME TO "PaymentPurpose_old";
CREATE TYPE "PaymentPurpose" AS ENUM (
  'APPOINTMENT', 'SUBSCRIPTION', 'INSTANT_CONSULT', 'CARE_PLAN', 'LAB_TEST', 'REACH_PACKAGE', 'SECOND_OPINION'
);
ALTER TABLE "payment" ALTER COLUMN "purpose" TYPE "PaymentPurpose" USING "purpose"::text::"PaymentPurpose";
DROP TYPE "PaymentPurpose_old";

-- So that a later upgrade creates everything again.
DELETE FROM "_prisma_migrations" WHERE "migration_name" IN (
  '20271025090000_tourism_foundations',
  '20271101090000_tourism_coordinator_role',
  '20271101091000_tourism_case_desk',
  '20271108090000_tourism_provider_requests',
  '20271115090000_tourism_partner_role',
  '20271115091000_tourism_partners',
  '20271122090000_tourism_fee'
);

COMMIT;
