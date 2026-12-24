import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  istDateString,
  istDayRange,
  listVisitIntakeForDay,
} from "@docbook/business-logic";
import { requireActingDoctorApi } from "@/lib/acting-doctor";

/** Today's open visits with the vitals and reason for visit recorded so far. */
export async function GET(request: Request) {
  await connection();
  const auth = await requireActingDoctorApi("intake");
  if (auth instanceof Response) return auth;
  const date = new URL(request.url).searchParams.get("date");
  const { start, end } = istDayRange(
    date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : istDateString(),
  );
  const visits = await listVisitIntakeForDay(
    prisma,
    auth.acting.doctorProfileId,
    start,
    end,
  );
  return Response.json(
    { visits },
    { headers: { "cache-control": "private, no-store" } },
  );
}
