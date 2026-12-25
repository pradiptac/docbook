import { prisma } from "@docbook/database";
import { myHealthChecks, saveHealthCheck } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan G2: diabetes risk, mood and worry checks (questions, latest results, history) and the BP and weight check. `?lang=hi` for Hindi. */
export async function GET(request: Request) {
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute((userId) => myHealthChecks(prisma, userId, lang), {
    roles: ["PATIENT"],
  });
}

/** Save a finished check: `{ kind: "idrs" | "phq9" | "gad7", answers: number[], share?: boolean, lang? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => saveHealthCheck(prisma, userId, await readJson(request)),
    {
      roles: ["PATIENT"],
      status: 201,
    },
  );
}
