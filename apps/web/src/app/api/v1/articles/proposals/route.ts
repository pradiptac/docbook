import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import { submitArticleProposal } from "@docbook/business-logic";
import { auth } from "@/lib/auth";
import { readJson } from "@/lib/me-route";
import { limitByIp, publicRoute } from "@/lib/public-route";

/** Public "Write for us" form: creates a support ticket tagged `content`. Limited per IP and per email. */
export async function POST(request: Request) {
  const limited = await limitByIp(request, "article-proposal", 3, 60 * 60_000);
  if (limited) return limited;
  return publicRoute(
    async () => {
      const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
      const out = await submitArticleProposal(prisma, await readJson(request), { userId: session?.user?.id ?? null });
      return { ok: out.ok };
    },
    { status: 201 },
  );
}
