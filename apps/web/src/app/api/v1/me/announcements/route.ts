import { prisma } from "@docbook/database";
import { announcementOverview, sendAnnouncement } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const scopeOf = (v: unknown) => (v === "doctor" ? "doctor" : "clinic");

export async function GET(request: Request) {
  const scope = scopeOf(new URL(request.url).searchParams.get("scope"));
  return meRoute((userId) => announcementOverview(prisma, userId, scope), {
    roles: ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"],
  });
}

/** `{ scope, title, body, href?, audience: all|recent|branch|tag, months?, branchId?, tag? }` */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      const audience = b.audience === "recent" || b.audience === "branch" || b.audience === "tag" ? b.audience : "all";
      return sendAnnouncement(prisma, userId, scopeOf(b.scope), {
        title: String(b.title ?? ""),
        body: String(b.body ?? ""),
        href: typeof b.href === "string" ? b.href : null,
        audience,
        months: b.months == null ? null : Number(b.months),
        branchId: typeof b.branchId === "string" ? b.branchId : null,
        tag: typeof b.tag === "string" ? b.tag : null,
      });
    },
    { roles: ["DOCTOR", "CLINIC_OWNER", "SUPER_ADMIN"], status: 201 },
  );
}
