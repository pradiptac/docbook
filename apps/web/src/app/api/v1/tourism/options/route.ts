import { LOCALE_LABELS, LOCALES } from "@docbook/i18n";
import { prisma } from "@docbook/database";
import { listOpenTourismCities, TOURISM_MAX_OPEN_CASES, TOURISM_MAX_PARTY } from "@docbook/business-logic";
import { tourismRoute } from "@/lib/tourism-route";

/** Choices for the trip request form: cities open for new requests (with verified doctors or clinics), languages and limits. */
export async function GET() {
  return tourismRoute(async () => ({
    cities: await listOpenTourismCities(prisma),
    languages: LOCALES.map((code) => ({ code, name: LOCALE_LABELS[code].native })),
    maxTravellers: TOURISM_MAX_PARTY,
    maxOpenCases: TOURISM_MAX_OPEN_CASES,
  }));
}
