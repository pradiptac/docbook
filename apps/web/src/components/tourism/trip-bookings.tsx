"use client";

import Link from "next/link";
import { CalendarCheck, FlaskConical, Stethoscope } from "lucide-react";
import type { TourismLinkedBooking } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDateTime } from "@/lib/format-ist";
import { useSave } from "./desk-case";
import { callTourism, TourismCard } from "./parts";
import { BookingStatus } from "./request-parts";

/** Real bookings on the trip: provider, time and status now. Staff and helpers see no more than that. */
export function TripBookings({ bookings, own = false, act = false }: { bookings: TourismLinkedBooking[]; own?: boolean; act?: boolean }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  async function remove(linkId: string) {
    if (!(await confirm({ title: t("tourism.req.removeTitle"), description: t("tourism.req.removeBody"), confirmLabel: t("tourism.req.remove"), cancelLabel: t("tourism.keepIt") }))) return;
    await save(callTourism(t, "DELETE", `booking-links/${linkId}`));
  }
  return (
    <TourismCard icon={CalendarCheck} hue="mint" title={t("tourism.req.bookings")} hint={t("tourism.req.bookingsHint")}>
      {dialog}
      {bookings.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {bookings.map((b) => {
            const Icon = b.kind === "lab" ? FlaskConical : Stethoscope;
            return (
              <li key={b.linkId} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start gap-2.5">
                  <Icon className={`mt-0.5 size-4 shrink-0 ${b.kind === "lab" ? "text-hue-peach" : "text-hue-teal"}`} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium break-words">{b.providerName}</p>
                    {b.place ? <p className="text-xs break-words text-muted-foreground">{b.place}</p> : null}
                    <p className="text-xs text-muted-foreground tabular-nums">{formatDateTime(b.startsAt)}</p>
                  </div>
                  <BookingStatus booking={b} t={t} />
                </div>
                {own ? (
                  <div className="flex flex-wrap items-center gap-x-1 ps-6.5">
                    <Link href={b.kind === "lab" ? "/patient/lab-tests" : "/patient/appointments"} className="py-1 pe-3 text-sm text-brand max-md:py-2.5">
                      {t("tourism.req.openBooking")}
                    </Link>
                    {act ? (
                      <button type="button" disabled={busy} className="uv-btn-ghost h-8 px-3 text-sm max-md:min-h-11" onClick={() => void remove(b.linkId)}>
                        {t("tourism.req.remove")}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("tourism.req.noLinks")}</p>
      )}
      {alert}
    </TourismCard>
  );
}
