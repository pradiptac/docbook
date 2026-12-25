import { prisma } from "@docbook/database";
import {
  getSimpleMode,
  readSimpleModeBody,
  setSimpleMode,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan H1: Simple mode for this account (bigger text, four big buttons on Home). */
export async function GET() {
  return meRoute((userId) => getSimpleMode(prisma, userId));
}

/** `{ on: boolean }` */
export async function PUT(request: Request) {
  return meRoute(async (userId) =>
    setSimpleMode(prisma, userId, readSimpleModeBody(await readJson(request))),
  );
}
