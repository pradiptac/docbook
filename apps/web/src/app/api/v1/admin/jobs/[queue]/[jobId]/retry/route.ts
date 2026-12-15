import { connection } from "next/server";
import { retryQueueJob } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ queue: string; jobId: string }> },
) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { queue, jobId } = await context.params;
  try {
    const data = await retryQueueJob(
      decodeURIComponent(queue),
      decodeURIComponent(jobId),
    );
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
