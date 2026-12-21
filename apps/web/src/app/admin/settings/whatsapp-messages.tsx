import { prisma } from "@docbook/database";
import { listRecentWhatsAppMessages } from "@docbook/business-logic";
import { MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

/** Admin → Settings → WhatsApp: last 50 inbound messages (phones masked). */
export async function WhatsAppRecentMessages() {
  const rows = await listRecentWhatsAppMessages(prisma, 50).catch(() => []);
  return (
    <section className="uv-panel flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <span className={cn("inline-flex size-9 items-center justify-center rounded-xl", HUE_TILE.mint)}>
          <MessageCircle className="size-4" aria-hidden />
        </span>
        <div>
          <h3 className="font-semibold text-foreground">Recent messages</h3>
          <p className="text-xs text-muted-foreground">Last 50 inbound WhatsApp messages. Numbers show only the last 4 digits.</p>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No messages yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">From</th>
                <th className="py-2 pr-3 font-medium">Message</th>
                <th className="py-2 pr-3 font-medium">Intent</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/60 last:border-0">
                  <td className="whitespace-nowrap py-2 pr-3 text-muted-foreground">{formatIstDateTime(r.createdAt)}</td>
                  <td className="whitespace-nowrap py-2 pr-3 font-mono text-xs">{r.phone}</td>
                  <td className="max-w-[18rem] truncate py-2 pr-3" title={r.body}>
                    {r.body}
                  </td>
                  <td className="py-2 pr-3">
                    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", HUE_TILE[hueFor(r.intent)])}>
                      {r.intent}
                    </span>
                  </td>
                  <td className="py-2">
                    <Badge tone={STATUS_HUE[r.statusRaw] ?? "sky"}>{r.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
