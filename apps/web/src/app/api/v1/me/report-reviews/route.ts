import { prisma } from "@docbook/database";
import { myReportReviews, requestReportReview } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Patient: reports sent to doctors, and the doctors you can ask. */
export async function GET() {
  return meRoute((userId) => myReportReviews(prisma, userId));
}

/** Send a report to a doctor you have seen: `{ recordId, doctorProfileId, question? }`. */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute(
    (userId) =>
      requestReportReview(prisma, userId, {
        recordId: String(b.recordId ?? ""),
        doctorProfileId: String(b.doctorProfileId ?? ""),
        question: typeof b.question === "string" ? b.question : null,
      }),
    { status: 201 },
  );
}
