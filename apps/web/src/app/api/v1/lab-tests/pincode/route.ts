import { prisma } from "@docbook/database";
import { checkLabPincode } from "@docbook/business-logic";
import { limitByIp, publicRoute } from "@/lib/public-route";

/** Does the lab collect samples at home in this pincode? `clinicSlug`, `pincode`. */
export async function GET(request: Request) {
  const limited = await limitByIp(request, "lab-pincode", 60, 60_000);
  if (limited) return limited;
  const sp = new URL(request.url).searchParams;
  return publicRoute(() => checkLabPincode(prisma, Object.fromEntries(sp.entries())));
}
