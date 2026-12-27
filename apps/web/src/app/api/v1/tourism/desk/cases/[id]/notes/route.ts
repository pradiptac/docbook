import { prisma } from "@docbook/database";
import { addTourismNote } from "@docbook/business-logic";
import { tourismNoteSchema } from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

/** Staff: add a note. Patients and helpers never see it on a screen; a data export includes it. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) => addTourismNote(prisma, userId, id, (await tourismBody(request, tourismNoteSchema)).body),
    { status: 201, limit: { key: "note", perHour: 120 } },
  );
}
