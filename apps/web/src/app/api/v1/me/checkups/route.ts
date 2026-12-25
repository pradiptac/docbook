import { prisma } from "@docbook/database";
import { markCheckup, myCheckups } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan I3: yearly check-ups for everyone in the account, by age and sex (`?lang=hi`). */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => myCheckups(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}

/** Tick a check-up done this year: `{ subjectKey, itemKey, done? }` (`done: false` unticks). */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => markCheckup(prisma, userId, await readJson(request)),
    { roles: ["PATIENT"] },
  );
}
