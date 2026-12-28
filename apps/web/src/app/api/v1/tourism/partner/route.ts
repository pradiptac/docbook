import { prisma } from "@docbook/database";
import {
  deleteTourismPartner,
  getMyTourismPartner,
  getTourismPartnerTypes,
  listTourismCities,
  saveTourismPartner,
} from "@docbook/business-logic";
import { tourismPartnerSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** The caller's own travel business (null before they apply), the kinds that can apply now and the cities to choose from. */
export async function GET() {
  return tourismRoute(
    async (userId) => {
      const [partner, types, cities] = await Promise.all([
        getMyTourismPartner(prisma, userId),
        getTourismPartnerTypes(prisma),
        listTourismCities(prisma),
      ]);
      return { partner, types, cities };
    },
    { inPerson: true },
  );
}

/** Start or change the application: type, businessName, contactName, phone, email, cities, languages, about, registration. Not while it is being reviewed; once approved, type, name and registration stay. */
export async function PUT(request: Request) {
  return tourismRoute(
    async (userId) =>
      saveTourismPartner(
        prisma,
        userId,
        await tourismBody(request, tourismPartnerSchema),
      ),
    { inPerson: true, limit: { key: "partner-save", perHour: 40 } },
  );
}

/** Delete an application that was never sent in, with its documents. */
export async function DELETE() {
  return tourismRoute((userId) => deleteTourismPartner(prisma, userId), {
    inPerson: true,
    limit: { key: "partner-save", perHour: 40 },
  });
}
