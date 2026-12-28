import { connection } from "next/server";
import type { z } from "zod";
import { prisma } from "@docbook/database";
import { assertTourismOn, AuthorizationError, takeRateLimitAsync } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { meRoute, readJson } from "@/lib/me-route";

const HOUR = 3_600_000;

/**
 * Signed-in medical tourism route. While the switch is off everyone gets the
 * same not-found, before sign-in, the body or the limit is looked at.
 */
export async function tourismRoute<T>(
  fn: (userId: string) => Promise<T>,
  options: {
    status?: number;
    limit?: { key: string; perHour: number };
    /** Only the person: an admin signed in as them is refused. */
    inPerson?: boolean;
  } = {},
): Promise<Response> {
  await connection();
  try {
    await assertTourismOn(prisma);
  } catch (error) {
    return jsonError(error);
  }
  return meRoute(
    async (userId, _roles, impersonated) => {
      if (options.inPerson && impersonated) {
        throw new AuthorizationError("FORBIDDEN", "Only this person can do this, not an admin signed in as them.", 403);
      }
      if (options.limit) {
        const { key, perHour } = options.limit;
        const { allowed } = await takeRateLimitAsync(`tourism:${key}:${userId}`, perHour, HOUR);
        if (!allowed) {
          throw new AuthorizationError("RATE_LIMITED", "Too many requests. Try again in an hour.", 429);
        }
      }
      return fn(userId);
    },
    { status: options.status },
  );
}

/** The checked body, or a 400 that says which field is wrong. */
export async function tourismBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  return checked(schema, await readJson(request));
}

export function checked<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  throw new AuthorizationError("VALIDATION_ERROR", issue?.message ?? "Check the details.", 400);
}
