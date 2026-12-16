-- Expand overlap exclusion to OPD in-progress statuses (separate txn after enum commit)
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_no_overlap_per_doctor";

ALTER TABLE "appointment"
  ADD CONSTRAINT "appointment_no_overlap_per_doctor"
  EXCLUDE USING gist (
    "doctorProfileId" WITH =,
    "during" WITH &&
  )
  WHERE (status IN (
    'HELD',
    'PENDING_CONFIRMATION',
    'CONFIRMED',
    'CHECKED_IN',
    'IN_CONSULTATION'
  ));
