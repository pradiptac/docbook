-- Plan D4: a thank-you note belongs to its visit.

-- AddForeignKey
ALTER TABLE "thank_you_note" ADD CONSTRAINT "thank_you_note_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
