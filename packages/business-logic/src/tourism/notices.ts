import type { PrismaClient } from "@docbook/database";
import type { MessageKey } from "@docbook/i18n";
import { addInboxItem } from "../engagement/inbox";
import { serverTranslator, userLocale } from "../users/locale";

const NOTICES = {
  coordinatorForPatient: {
    title: "server.tourismCoordinatorTitle",
    body: "server.tourismCoordinatorBody",
  },
  coordinatorForStaff: {
    title: "server.tourismAssignedTitle",
    body: "server.tourismAssignedBody",
  },
  status: {
    title: "server.tourismStatusTitle",
    body: "server.tourismStatusBody",
  },
  statusForStaff: {
    title: "server.tourismStatusTitle",
    body: "server.tourismStatusBody",
  },
  joined: {
    title: "server.tourismJoinedTitle",
    body: "server.tourismJoinedBody",
  },
} as const satisfies Record<string, { title: MessageKey; body: MessageKey }>;

export const tourismPatientHref = (caseId: string) =>
  `/patient/medical-tourism/${caseId}`;
export const tourismDeskHref = (caseId: string) =>
  `/coordinator/tourism/${caseId}`;

/**
 * In-app inbox only: no push, email, SMS or WhatsApp. The wording names the
 * reference and nothing about the treatment. Call it after the change is
 * committed; it never throws.
 */
export async function sendTourismNotice(
  db: PrismaClient,
  userId: string,
  kind: keyof typeof NOTICES,
  c: { id: string; reference: string },
): Promise<void> {
  const user = await db.user
    .findUnique({ where: { id: userId }, select: { preferredLocale: true } })
    .catch(() => null);
  if (!user) return;
  const t = serverTranslator(userLocale(user.preferredLocale));
  const params = { reference: c.reference };
  const forStaff = kind === "coordinatorForStaff" || kind === "statusForStaff";
  await addInboxItem(db, {
    userId,
    kind: "system",
    title: t(NOTICES[kind].title, params),
    body: t(NOTICES[kind].body, params),
    href: forStaff ? tourismDeskHref(c.id) : tourismPatientHref(c.id),
  });
}
