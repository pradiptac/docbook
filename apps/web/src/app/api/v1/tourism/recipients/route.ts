import { prisma } from "@docbook/database";
import { searchTourismRecipients } from "@docbook/business-logic";
import { tourismRecipientQuerySchema } from "@docbook/validation";
import { checked, tourismRoute } from "@/lib/tourism-route";

/** Verified doctors or clinics to share records with: kind (doctor, clinic) and q, part of the name (2 letters or more). */
export async function GET(request: Request) {
  return tourismRoute(
    async (userId) => {
      const { kind, q } = checked(tourismRecipientQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
      return { recipients: await searchTourismRecipients(prisma, userId, kind, q) };
    },
    { limit: { key: "recipients", perHour: 300 } },
  );
}
