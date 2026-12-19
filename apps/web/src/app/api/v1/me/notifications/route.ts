import { prisma } from "@docbook/database";
import { listInbox, markInboxRead, unreadInboxCount } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Inbox. `?count=1` returns only the unread count (for the header bell). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  return meRoute(async (userId) => {
    if (url.searchParams.get("count")) {
      return { unread: await unreadInboxCount(prisma, userId) };
    }
    return listInbox(prisma, userId, {
      limit: Number(url.searchParams.get("limit")) || 30,
      before: url.searchParams.get("before"),
    });
  });
}

/** Mark read: `{ ids: [...] }` or `{}` for all. */
export async function PATCH(request: Request) {
  return meRoute(async (userId) => {
    const body = await readJson(request);
    const ids = Array.isArray(body.ids) ? body.ids.filter((i): i is string => typeof i === "string") : null;
    return { marked: await markInboxRead(prisma, userId, ids) };
  });
}
