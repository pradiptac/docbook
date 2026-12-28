import { prisma } from "@docbook/database";
import { listTourismRequestsForProvider } from "@docbook/business-logic";
import { tourismProviderAreaSchema } from "@docbook/validation";
import { checked, tourismRoute } from "@/lib/tourism-route";

/** Doctors, clinics and labs: the requests patients sent them, with their own questions and estimate: area (doctor, clinic; labs use clinic). */
export async function GET(request: Request) {
  return tourismRoute(
    async (userId) => {
      const { area } = checked(tourismProviderAreaSchema, Object.fromEntries(new URL(request.url).searchParams));
      return { requests: await listTourismRequestsForProvider(prisma, userId, area) };
    },
    { inPerson: true },
  );
}
