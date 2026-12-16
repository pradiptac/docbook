import { connection } from "next/server";
import {
  cleanQueue,
  listQueueJobs,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ queue: string }> },
) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { queue } = await context.params;
  const url = new URL(request.url);
  const state = (url.searchParams.get("state") ?? "failed") as
    | "waiting"
    | "active"
    | "delayed"
    | "completed"
    | "failed"
    | "paused"
    | "wait";
  try {
    const data = await listQueueJobs(decodeURIComponent(queue), { state });
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ queue: string }> },
) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const { queue } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    status?: "completed" | "failed";
    graceMs?: number;
    limit?: number;
  } | null;
  if (body?.action !== "clean") {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "action must be clean." },
      { status: 400 },
    );
  }
  try {
    const data = await cleanQueue(decodeURIComponent(queue), {
      status: body.status,
      graceMs: body.graceMs,
      limit: body.limit,
    });
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
