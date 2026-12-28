import type { PrismaClient } from "@docbook/database";
import type { MessageKey } from "@docbook/i18n";
import { notifyUser } from "../engagement/inbox";
import { serverTranslator, userLocale } from "../users/locale";

/* In the inbox and as a push, which can show on a locked screen: the words name
 * nobody and nothing. Call them after the change is stored; they never throw. */

async function tell(
  db: PrismaClient,
  user: { id: string; preferredLocale: string | null },
  words: { title: MessageKey; body: MessageKey },
  href: string,
): Promise<void> {
  const t = serverTranslator(userLocale(user.preferredLocale));
  await notifyUser(db, {
    userId: user.id,
    kind: "system",
    title: t(words.title),
    body: t(words.body),
    href,
  }).catch(() => undefined);
}

const PERSON = { id: true, preferredLocale: true } as const;

/** Tells every Super Admin that a request for a copy or an erasure waits. */
export async function noticePrivacyRequest(
  db: PrismaClient,
  requesterUserId: string,
): Promise<void> {
  const admins = await db.user
    .findMany({
      where: {
        id: { not: requesterUserId },
        roles: { some: { role: "SUPER_ADMIN" } },
      },
      select: PERSON,
    })
    .catch(() => []);
  await Promise.all(
    admins.map((user) =>
      tell(
        db,
        user,
        {
          title: "server.privacyRequestTitle",
          body: "server.privacyRequestBody",
        },
        "/admin/privacy-requests",
      ),
    ),
  );
}

/** No reason here: it can be personal, and this can show on a locked screen. */
export async function noticeRequestDeclined(
  db: PrismaClient,
  userId: string,
): Promise<void> {
  await noticePerson(db, userId, {
    title: "server.privacyDeclinedTitle",
    body: "server.privacyDeclinedBody",
  });
}

export async function noticeDataCopyReady(
  db: PrismaClient,
  userId: string,
): Promise<void> {
  await noticePerson(db, userId, {
    title: "server.dataCopyReadyTitle",
    body: "server.dataCopyReadyBody",
  });
}

async function noticePerson(
  db: PrismaClient,
  userId: string,
  words: { title: MessageKey; body: MessageKey },
): Promise<void> {
  const user = await db.user
    .findUnique({ where: { id: userId }, select: PERSON })
    .catch(() => null);
  if (!user) return;
  await tell(db, user, words, "/patient/privacy");
}
