import type { PrismaClient } from "@docbook/database";
import { articleProposalSchema } from "@docbook/validation";
import { fail, parseInput } from "./config";

/** Tag on support tickets created from the "Write for us" form. */
export const CONTENT_TICKET_TAG = "content";
const HOUR_MS = 3_600_000;
const PER_EMAIL_PER_DAY = 3;

/**
 * Guest article proposal: becomes a support ticket tagged "content" for the
 * editors. Limited per email here; the route also limits per IP.
 */
export async function submitArticleProposal(
  db: PrismaClient,
  raw: unknown,
  options: { userId?: string | null; now?: Date } = {},
) {
  const input = parseInput(articleProposalSchema, raw);
  if (input.website?.trim()) return { ok: true as const, id: null };
  const now = options.now ?? new Date();
  const email = input.email.toLowerCase();
  const byEmail = await db.supportTicket.count({
    where: { email, tags: { has: CONTENT_TICKET_TAG }, createdAt: { gte: new Date(now.getTime() - 24 * HOUR_MS) } },
  });
  if (byEmail >= PER_EMAIL_PER_DAY) {
    fail("RATE_LIMITED", "Thanks! We already have your proposal. Please try again later.", 429);
  }

  const speciality = input.specialityId
    ? await db.speciality.findUnique({ where: { id: input.specialityId }, select: { name: true } })
    : null;
  const body = [
    `Article proposal from ${input.name} (${input.credentials})`,
    speciality ? `Speciality: ${speciality.name}` : null,
    "",
    `Working title: ${input.title}`,
    "",
    "Outline:",
    input.outline,
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
  const row = await db.supportTicket.create({
    data: {
      email,
      userId: options.userId ?? null,
      subject: `Article proposal: ${input.title}`.slice(0, 160),
      body: body.slice(0, 5000),
      tags: [CONTENT_TICKET_TAG],
    },
    select: { id: true },
  });
  return { ok: true as const, id: row.id };
}
