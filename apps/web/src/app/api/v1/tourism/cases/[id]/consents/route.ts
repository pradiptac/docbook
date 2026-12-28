import { prisma } from "@docbook/database";
import { grantTourismConsent, listTourismConsents, tourismConsentEnd } from "@docbook/business-logic";
import { tourismConsentSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** The patient's record sharing on a trip request: with whom, which records, until when, and each opening. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(async (userId) => ({ consents: await listTourismConsents(prisma, userId, id) }));
}

/** The patient shares chosen records with one verified doctor or clinic, up to 180 days. At most 10 running at a time. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => {
      const { recipient, purpose, recordIds, until, textVersion, textLanguage } = await tourismBody(request, tourismConsentSchema);
      return grantTourismConsent(prisma, userId, id, {
        recipientDoctorProfileId: recipient.kind === "doctor" ? recipient.id : null,
        recipientClinicId: recipient.kind === "clinic" ? recipient.id : null,
        purpose,
        recordIds,
        expiresAt: tourismConsentEnd(until),
        textVersion,
        textLanguage,
      });
    },
    { status: 201, inPerson: true, limit: { key: "consent", perHour: 20 } },
  );
}
