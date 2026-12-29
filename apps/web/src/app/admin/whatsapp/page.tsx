import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CheckCircle2, CircleSlash, MessageCircle } from "lucide-react";
import { prisma } from "@docbook/database";
import { listOutboundMessages, requireRoles, whatsAppStatus } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/format-ist";

const when = (iso: string) => formatDateTime(iso);

const TEMPLATE_COLUMNS: DataListColumn[] = [
  { id: "use", header: "Used for" },
  { id: "template", header: "Template" },
  { id: "variables", header: "Variables" },
  { id: "env", header: "Env override" },
];

const MESSAGE_COLUMNS: DataListColumn[] = [
  { id: "when", header: "When" },
  { id: "to", header: "To" },
  { id: "template", header: "Template" },
  { id: "status", header: "Status" },
  { id: "note", header: "Note" },
];

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/whatsapp");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const status = whatsAppStatus();
  const log = await listOutboundMessages(prisma, 200);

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
        <div className="p-4">
          <DataList
            listId="admin-whatsapp-templates"
            label="Approved templates needed"
            columns={TEMPLATE_COLUMNS}
            rows={status.templates.map((t) => {
              const variables = t.params.map((p, i) => `{{${i + 1}}} ${p}`).join(" · ");
              const env = `WHATSAPP_TEMPLATE_${t.key.toUpperCase()}${t.overridden ? " ✓" : ""}`;
              return {
                id: t.key,
                cells: {
                  use: { v: t.about },
                  template: { v: t.template, node: <span className="font-mono text-xs">{t.template}</span> },
                  variables: { v: variables, node: <span className="text-xs text-muted-foreground">{variables}</span> },
                  env: { v: env, node: <span className="font-mono text-[11px] text-muted-foreground">{env}</span> },
                },
              };
            })}
          />
        </div>
      </section>

      <section className="uv-panel overflow-hidden">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Recent messages</h2>
        <div className="p-4">
          <DataList
            listId="admin-whatsapp-messages"
            label="Recent messages"
            columns={MESSAGE_COLUMNS}
            rows={log.items.map((m) => ({
              id: m.id,
              cells: {
                when: { v: when(m.at), sort: m.at, node: <span className="whitespace-nowrap">{when(m.at)}</span> },
                to: { v: m.to || null, node: m.to ? <span className="font-mono text-xs">{m.to}</span> : null },
                template: { v: m.template, node: <span className="font-mono text-xs">{m.template}</span> },
                status: { v: m.status.toLowerCase() },
                note: { v: m.error, node: <span className="text-xs text-muted-foreground">{m.error ?? ""}</span> },
              },
            }))}
            empty={
              <p className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                <MessageCircle className="size-4" aria-hidden /> No messages yet.
              </p>
            }
          />
        </div>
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
