import Link from "next/link";
import { Mail } from "lucide-react";
import { prisma } from "@docbook/database";
import { buildAdminDigest, getSystemSetting, type DigestAlertKey } from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { SendDigestButton } from "./send-digest-button";
import { formatDateKey } from "@/lib/format-ist";

const ALERT_HUE: Record<DigestAlertKey, Hue> = {
  zero_searches: "amber",
  unbookable: "rose",
  verifications: "lavender",
  tickets: "sky",
  failed_payments: "peach",
};

/** Preview of the Monday email's alerts, with "Send now to me". */
export async function WeeklyDigestPanel() {
  const [d, setting] = await Promise.all([buildAdminDigest(prisma), getSystemSetting(prisma, "analytics.weekly_digest")]);
  const on = setting.value !== "false";
  return (
    <section className="uv-panel flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-heading text-base font-medium">
          <span className={cn("inline-flex size-7 items-center justify-center rounded-lg [&_svg]:size-4", HUE_TILE.teal)}>
            <Mail aria-hidden />
          </span>
          Weekly email
        </h2>
        <SendDigestButton />
      </div>
      <p className="text-sm text-muted-foreground">
        {on ? "Goes to every Super Admin on Monday mornings" : "Monday email is off"} · {formatDateKey(d.range.from)} to {formatDateKey(d.range.to)} ·{" "}
        <Link href="/admin/settings?section=analytics" className="underline-offset-4 hover:underline">
          Settings
        </Link>
      </p>
      {d.alerts.length ? (
        <ul className="flex flex-wrap gap-2">
          {d.alerts.map((a) => (
            <li key={a.key}>
              <Link
                href={a.href}
                title={a.detail ?? undefined}
                className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium", HUE_TILE[ALERT_HUE[a.key]])}
              >
                {a.title}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="w-fit rounded-full bg-hue-mint-soft px-3 py-1 text-sm font-medium text-hue-mint">Nothing needs attention this week</p>
      )}
      {d.zeroSearches.length ? (
        <p className="text-xs text-muted-foreground">
          Searches with no results: {d.zeroSearches.map((s) => `${s.term} (${s.count})`).join(", ")}
        </p>
      ) : null}
    </section>
  );
}
