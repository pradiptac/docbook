import { prisma } from "@docbook/database";

/**
 * For integration tests on a shared database: removes the accounts a test made,
 * and the rows about them that deleting an account leaves behind. Nothing else.
 */
export async function removeTestUsers(emails: string[]): Promise<void> {
  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
    select: { id: true, doctorProfile: { select: { id: true } } },
  });
  const userIds = users.map((u) => u.id);
  if (!userIds.length) return;
  const profileIds = users.flatMap((u) => (u.doctorProfile ? [u.doctorProfile.id] : []));
  const orders = await prisma.payment.findMany({
    where: { payerUserId: { in: userIds }, providerOrderId: { not: null } },
    select: { providerOrderId: true },
  });
  for (const { providerOrderId } of orders) {
    await prisma.webhookEvent.deleteMany({
      where: { payload: { path: ["payload", "payment", "entity", "order_id"], equals: providerOrderId! } },
    });
  }
  await prisma.slugRedirect.deleteMany({ where: { targetId: { in: profileIds } } });
  await prisma.auditLog.deleteMany({
    where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, ...profileIds] } }] },
  });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}
