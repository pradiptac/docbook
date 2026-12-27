-- On its own: Postgres does not allow a new enum value to be used in the
-- transaction that adds it.
ALTER TYPE "UserRoleName" ADD VALUE IF NOT EXISTS 'TOURISM_COORDINATOR';
