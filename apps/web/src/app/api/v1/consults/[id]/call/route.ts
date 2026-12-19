import { prisma } from "@docbook/database";
import { startConsultCall } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ id: string }> };

/** Doctor upgrades the chat to an audio or video call: body `{ mode: "audio" | "video" }`. */
export async function POST(request: Request, context: Ctx) {
  const { id } = await context.params;
  return meRoute(
    async (userId) => {
      const body = await readJson(request).catch(() => ({}) as Record<string, unknown>);
      return startConsultCall(prisma, userId, id, body.mode === "audio" ? "audio" : "video");
    },
    { roles: ["DOCTOR"] },
  );
}
