import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CheckCircle2, CircleSlash, MessageCircle } from "lucide-react";
import { prisma } from "@docbook/database";
import { listOutboundMessages, requireRoles, whatsAppStatus } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/whatsapp");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const status = whatsAppStatus();
  const log = await listOutboundMessages(prisma, 50);

  return (
    <div className="flex flex-col gap-5">
      <section className="uv-panel flex flex-wrap items-center gap-4 p-4">
        <span className={`grid size-11 place-items-center rounded-2xl ${status.enabled ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground"}`}>
          {status.enabled ? <CheckCircle2 className="size-5" aria-hidden /> : <CircleSlash className="size-5" aria-hidden />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{status.enabled ? `On · ${status.provider}` : "Off"}</span>
          <span className="text-sm text-muted-foreground">
            {status.enabled
              ? `Patients who turned on WhatsApp in their notification settings get these messages. Languages: ${status.languages.join(", ")}.`
              : status.requested
                ? `WHATSAPP_PROVIDER=${status.requested} is set but these are missing: ${status.missing.join(", ")}.`
                : "Set WHATSAPP_PROVIDER to meta or twilio with its keys in the server environment, then restart. Nothing is sent until then."}
          </span>
        </div>
        <div className="flex gap-2 text-xs">
          {(["SENT", "FAILED", "SKIPPED"] as const).map((k) => (
            <span key={k} className="rounded-full border border-border px-2.5 py-1 text-muted-foreground">
              {k.toLowerCase()} 7d <b className="tabular-nums text-foreground">{log.week[k] ?? 0}</b>
            </span>
          ))}
        </div>
      </section>

      <section className="uv-panel overflow-hidden">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Approved templates needed</h2>
        <p className="px-4 pt-3 text-xs text-muted-foreground">
          Create these in your WhatsApp Business account (Meta: template name; Twilio: Content SID via WHATSAPP_TEMPLATE_&lt;KEY&gt;). Body
          variables are filled in this order.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Used for</th>
                <th className="px-4 py-2 font-medium">Template</th>
                <th className="px-4 py-2 font-medium">Variables</th>
                <th className="px-4 py-2 font-medium">Env override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {status.templates.map((t) => (
                <tr key={t.key}>
                  <td className="px-4 py-2">{t.about}</td>
                  <td className="px-4 py-2 font-mono text-xs">{t.template}</td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">
                    {t.params.map((p, i) => `{{${i + 1}}} ${p}`).join(" · ")}
                  </td>
                  <td className="px-4 py-2 font-mono text-[11px] text-muted-foreground">
                    WHATSAPP_TEMPLATE_{t.key.toUpperCase()}
                    {t.overridden ? " ✓" : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="uv-panel overflow-hidden">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Recent messages</h2>
        {log.items.length === 0 ? (
          <p className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
            <MessageCircle className="size-4" aria-hidden /> No messages yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">When</th>
                  <th className="px-4 py-2 font-medium">To</th>
                  <th className="px-4 py-2 font-medium">Template</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {log.items.map((m) => (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap px-4 py-2">{when(m.at)}</td>
                    <td className="px-4 py-2 font-mono text-xs">{m.to || "—"}</td>
                    <td className="px-4 py-2 font-mono text-xs">{m.template}</td>
                    <td className="px-4 py-2 text-xs">{m.status.toLowerCase()}</td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">{m.error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminWhatsAppPage() {
  return (
    <>
      <PageHeader title="WhatsApp" description="Outbound WhatsApp status, the templates to get approved, and the send log." />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
