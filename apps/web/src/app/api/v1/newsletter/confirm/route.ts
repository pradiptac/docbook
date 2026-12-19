import { prisma } from "@docbook/database";
import { AuthorizationError, confirmNewsletter } from "@docbook/business-logic";
import { newsletterTokenSchema } from "@docbook/validation";
import { readJson } from "@/lib/me-route";
import { limitByIp, publicRoute } from "@/lib/public-route";

/** Public: confirm a subscription with the token from the confirmation email. */
export async function POST(request: Request) {
  const limited = await limitByIp(request, "newsletter-confirm", 20, 60 * 60_000);
  if (limited) return limited;
  return publicRoute(async () => {
    const parsed = newsletterTokenSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new AuthorizationError("INVALID_TOKEN", "This link is not valid.", 400);
    return confirmNewsletter(prisma, parsed.data.token);
  });
}
