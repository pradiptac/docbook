import type { Locale } from "@docbook/i18n";
import { LOCALE_LABELS, LOCALES } from "@docbook/i18n";
import { prisma } from "@docbook/database";
import { listTourismCities, TOURISM_MAX_PARTY } from "@docbook/business-logic";
import type { TripRequestOptions } from "@/components/tourism/request-form";
import { countryOptions } from "@/lib/countries";

/** Choices for the request form. `city` keeps a saved city that is no longer listed. */
export async function loadRequestOptions(locale: Locale, city?: string | null): Promise<TripRequestOptions> {
  const cities = await listTourismCities(prisma);
  return {
    cities: city && !cities.includes(city) ? [city, ...cities] : cities,
    languages: LOCALES.map((code) => ({ code, name: LOCALE_LABELS[code].native })),
    countries: countryOptions(locale),
    maxTravellers: TOURISM_MAX_PARTY,
  };
}
