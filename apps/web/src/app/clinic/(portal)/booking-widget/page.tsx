import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { AuthorizationError, getEmbedSettings } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { publicBaseUrl } from "@/lib/share-qr";
import { EmbedSettingsPanel } from "@/components/embed/embed-settings";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/booking-widget");
  const { t } = await getTranslator();
  const data = await getEmbedSettings(prisma, ctx.me.user.id, "clinic", publicBaseUrl()).catch((e: unknown) => {
    if (e instanceof AuthorizationError) return e.message;
    throw e;
  });
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{t("labs.embedTitle")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("labs.embedIntro")}</p>
      </div>
      {typeof data === "string" ? <p className="uv-panel p-4 text-sm text-muted-foreground">{data}</p> : <EmbedSettingsPanel initial={data} />}
    </div>
  );
}

export default function BookingWidgetPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
