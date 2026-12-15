-- Telemedicine scaffolding: modality + mock video room fields
CREATE TYPE "AppointmentModality" AS ENUM ('IN_PERSON', 'TELEMEDICINE');

ALTER TABLE "appointment"
  ADD COLUMN "modality" "AppointmentModality" NOT NULL DEFAULT 'IN_PERSON',
  ADD COLUMN "videoRoomId" TEXT,
  ADD COLUMN "videoJoinUrl" TEXT,
  ADD COLUMN "videoProvider" TEXT,
  ADD COLUMN "videoStartedAt" TIMESTAMP(3);

ALTER TABLE "doctor_profile"
  ADD COLUMN "offersTelemedicine" BOOLEAN NOT NULL DEFAULT false;
