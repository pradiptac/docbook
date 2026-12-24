import { prisma } from "@docbook/database";
import { diaryView, saveDiaryEntry } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The health diary: today, streak, this week's summary and the last 30 entries. */
export async function GET() {
  return meRoute((userId) => diaryView(prisma, userId), { roles: ["PATIENT"] });
}

/** Save today's or yesterday's entry: `{ date?, mood, energy?, sleepHours?, pain?, symptoms?, note? }`. */
export async function PUT(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => saveDiaryEntry(prisma, userId, body), {
    roles: ["PATIENT"],
  });
}
