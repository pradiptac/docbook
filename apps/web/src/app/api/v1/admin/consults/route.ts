import { prisma } from "@docbook/database";
import { listAdminConsults } from "@docbook/business-logic";
import { adminConsultListQuerySchema } from "@docbook/validation";
import { meRoute } from "@/lib/me-route";

/** Super Admin: instant consults with `?status=&limit=&offset=` and counts per status. */
export async function GET(request: Request) {
  return meRoute(
    async () => {
      const sp = Object.fromEntries(new URL(request.url).searchParams);
      const parsed = adminConsultListQuerySchema.safeParse(sp);
      const q = parsed.success ? parsed.data : {};
      return listAdminConsults(prisma, q);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
