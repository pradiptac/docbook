import { prisma } from "@docbook/database";
import { listPublicArticles } from "@docbook/business-logic";
import { publicArticleQuerySchema } from "@docbook/validation";
import { publicRoute } from "@/lib/public-route";

/** Public: published health articles. Filter by `speciality`, `age`, `topic` or search `q`. */
export async function GET(request: Request) {
  const parsed = publicArticleQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  const query = parsed.success ? parsed.data : { page: 1 };
  return publicRoute(() => listPublicArticles(prisma, query), { headers: { "cache-control": "public, max-age=60" } });
}
