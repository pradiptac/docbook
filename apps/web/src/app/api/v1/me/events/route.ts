import { prisma } from "@docbook/database";
import { myHealthEvents } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";
import { qrPng } from "@/lib/share-qr";

/**
 * Plan K1: your places at health camps and classes, and waitlist places with your number in line.
 * With `?qr=1` (Plan K4, for the app) also `qr`: a PNG data URL of each upcoming booking code, by booking id.
 */
export async function GET(request: Request) {
  const wantQr = new URL(request.url).searchParams.get("qr") === "1";
  return meRoute(
    async (userId) => {
      const data = await myHealthEvents(prisma, userId);
      if (!wantQr) return data;
      const qr = Object.fromEntries(
        await Promise.all(
          data.upcoming
            .filter((s) => s.status === "confirmed" && s.event.status === "published" && !s.checkedIn)
            .map(async (s) => [s.id, await qrPng(s.code)] as const),
        ),
      );
      return { ...data, qr };
    },
    { roles: ["PATIENT"] },
  );
}
