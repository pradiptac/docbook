import { prisma } from "@docbook/database";
import { listVaccinePlans, markVaccine } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

export async function GET() {
  return meRoute((userId) => listVaccinePlans(prisma, userId));
}

/** `{ subjectKey, vaccineKey, givenOn: "YYYY-MM-DD" | null, note? }` */
export async function PUT(request: Request) {
  return meRoute(async (userId) => {
    const b = await readJson(request);
    await markVaccine(prisma, userId, {
      subjectKey: String(b.subjectKey ?? ""),
      vaccineKey: String(b.vaccineKey ?? ""),
      givenOn: typeof b.givenOn === "string" && b.givenOn ? b.givenOn : null,
      note: typeof b.note === "string" ? b.note : null,
    });
    return listVaccinePlans(prisma, userId);
  });
}
