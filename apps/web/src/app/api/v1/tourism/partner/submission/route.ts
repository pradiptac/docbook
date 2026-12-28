import { prisma } from "@docbook/database";
import {
  submitTourismPartner,
  takeBackTourismPartner,
} from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Send the application in for review. Needs at least one document; up to 5 times in all. */
export async function POST() {
  return tourismRoute((userId) => submitTourismPartner(prisma, userId), {
    inPerson: true,
    limit: { key: "partner-submit", perHour: 10 },
  });
}

/** Take the application back to change it, before the review. */
export async function DELETE() {
  return tourismRoute((userId) => takeBackTourismPartner(prisma, userId), {
    inPerson: true,
    limit: { key: "partner-submit", perHour: 10 },
  });
}
