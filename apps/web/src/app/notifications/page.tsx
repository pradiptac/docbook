import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getNotificationPrefs, listInbox, whatsAppStatus } from "@docbook/business-logic";
import { AppShell } from "@/components/layout/app-shell";
import type { NavArea } from "@/components/layout/nav-config";
import { PageHeader } from "@/components/ui/page-header";
import { InboxList } from "@/components/engagement/inbox-list";
import { NotificationPrefsForm } from "@/components/engagement/notification-prefs-form";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

function areaFor(roles: readonly string[]): NavArea {
  if (roles.includes("DOCTOR")) return "doctor";
  if (roles.includes("CLINIC_OWNER") || roles.includes("CLINIC_STAFF")) return "clinic";
  if (roles.includes("SUPER_ADMIN")) return "admin";
  if (roles.includes("TOURISM_COORDINATOR") && !roles.includes("PATIENT")) return "coordinator";
  if (roles.includes("TOURISM_PARTNER") && !roles.includes("PATIENT")) return "partner";
  return "patient";
}

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/notifications");
  const userId = ctx.me.user.id;
  const [inbox, prefs] = await Promise.all([
    listInbox(prisma, userId, { limit: 100 }),
    getNotificationPrefs(prisma, userId),
  ]);
  return (
    <AppShell area={areaFor(ctx.roles)}>
      <PageHeader title={t("engage.notifications")} description={t("engage.inboxSupport")} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <InboxList initial={inbox.items} initialUnread={inbox.unread} />
        <NotificationPrefsForm initial={prefs} whatsappAvailable={whatsAppStatus().enabled} />
      </div>
    </AppShell>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <AppShell area="patient">
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
        </AppShell>
      }
    >
      <Content />
    </Suspense>
  );
}
