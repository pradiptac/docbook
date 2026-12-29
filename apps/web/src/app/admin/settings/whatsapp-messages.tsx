import { prisma } from "@docbook/database";
import { listRecentWhatsAppMessages } from "@docbook/business-logic";
import { MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { HUE_TILE, hueFor } from "@/lib/hues";
import { formatIstDateTime } from "@/lib/format-ist";
import { cn } from "@/lib/utils";

const STATUS_HUE: Record<string, "mint" | "sky" | "amber" | "rose" | "lavender" | "peach" | "teal"> = {
  REPLIED: "sky",
  CONFIRMED: "mint",
  BOOKED: "mint",
  CANCELLED: "peach",
  SUPPORT: "lavender",
  FAILED: "rose",
  IGNORED: "amber",
  RATE_LIMITED: "amber",
  AWAIT_CITY: "teal",
  AWAIT_QUERY: "teal",
  AWAIT_CANCEL: "teal",
};

const COLUMNS: DataListColumn[] = [
  { id: "when", header: "When" },
  { id: "from", header: "From" },
  { id: "message", header: "Message" },
  { id: "intent", header: "Intent" },
  { id: "status", header: "Status" },
];

/** Admin → Settings → WhatsApp: last 200 inbound messages (phones masked). */
export async function WhatsAppRecentMessages() {
  const rows = await listRecentWhatsAppMessages(prisma, 200).catch(() => []);
  return (
    <section className="uv-panel flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <span className={cn("inline-flex size-9 items-center justify-center rounded-xl", HUE_TILE.mint)}>
          <MessageCircle className="size-4" aria-hidden />
        </span>
        <div>
          <h3 className="font-semibold text-foreground">Recent messages</h3>
          <p className="text-xs text-muted-foreground">Last 200 inbound WhatsApp messages. Numbers show only the last 4 digits.</p>
        </div>
      </div>
      <DataList
        listId="admin-whatsapp-inbound"
        label="Recent messages"
        columns={COLUMNS}
        rows={rows.map((r) => ({
          id: r.id,
          cells: {
            when: {
              v: formatIstDateTime(r.createdAt),
              sort: r.createdAt,
              node: <span className="whitespace-nowrap text-muted-foreground">{formatIstDateTime(r.createdAt)}</span>,
            },
            from: { v: r.phone, node: <span className="font-mono text-xs whitespace-nowrap">{r.phone}</span> },
            message: {
              v: r.body,
              node: (
                <span className="block max-w-[18rem] truncate" title={r.body}>
                  {r.body}
                </span>
              ),
            },
            intent: {
              v: r.intent,
              node: <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", HUE_TILE[hueFor(r.intent)])}>{r.intent}</span>,
            },
            status: { v: r.status, node: <Badge tone={STATUS_HUE[r.statusRaw] ?? "sky"}>{r.status}</Badge> },
          },
        }))}
        empty={<p className="text-sm text-muted-foreground">No messages yet.</p>}
      />
    </section>
  );
}
