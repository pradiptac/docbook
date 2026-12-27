"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, HeartHandshake, Link2, Phone, UserMinus } from "lucide-react";
import type { TourismLinkDto, TourismMemberDto, TourismMemberRoleName } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { InitialsAvatar } from "@/components/dashboard/home-parts";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatDate } from "@/lib/format-ist";
import { callTourism, TourismCard, type TourismResult } from "./parts";

const ROLES: TourismMemberRoleName[] = ["COMPANION", "CAREGIVER"];

/** The patient's helpers: who they are, what they see, and how to add one. */
export function HelpersCard({ caseId, members, links, open }: { caseId: string; members: TourismMemberDto[]; links: TourismLinkDto[]; open: boolean }) {
  const t = useT();
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [way, setWay] = useState<"link" | "phone">("link");
  const [role, setRole] = useState<TourismMemberRoleName>("COMPANION");
  const [phone, setPhone] = useState("");
  const [made, setMade] = useState<{ url: string; until: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const live = links.filter((l) => l.state === "LIVE");
  const active = members.filter((m) => m.state === "ACCEPTED");
  const past = members.filter((m) => m.state === "REMOVED");

  async function run<R>(work: Promise<TourismResult<R>>): Promise<R | null> {
    setBusy(true);
    setError(null);
    setNote(null);
    const res = await work;
    setBusy(false);
    if (!res.ok) setError(res.message);
    router.refresh();
    return res.ok ? res.data : null;
  }

  async function createLink() {
    const limit = active.length >= 5 ? "tourism.eTooManyHelpers" : "tourism.eTooManyLinks";
    const link = await run(callTourism<{ path: string; expiresAt: string }>(t, "POST", `cases/${caseId}/invite-links`, { role }, limit));
    if (!link) return;
    setCopied(false);
    setMade({ url: `${window.location.origin}${link.path}`, until: link.expiresAt });
  }

  async function phoneCall(withdraw: boolean) {
    const digits = phone.replace(/\D/g, "").replace(/^(0|91)(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) return setError(t("tourism.eIndianMobile"));
    const done = await run(
      withdraw
        ? callTourism(t, "POST", `cases/${caseId}/members/withdraw`, { phone })
        : callTourism(t, "POST", `cases/${caseId}/members`, { phone, role }),
    );
    if (done) setNote(t(withdraw ? "tourism.phoneWithdrawn" : "tourism.phoneSent"));
  }

  async function copy() {
    if (!made) return;
    try {
      await navigator.clipboard.writeText(made.url);
      setCopied(true);
    } catch {
      // The address is in the box, to copy by hand.
    }
  }

  async function remove(m: TourismMemberDto) {
    const ok = await confirm({
      title: t("tourism.removeTitle", { name: m.name }),
      description: t("tourism.removeBody"),
      confirmLabel: t("tourism.remove"),
      cancelLabel: t("tourism.keepIt"),
      destructive: true,
    });
    if (ok) await run(callTourism(t, "DELETE", `cases/${caseId}/members/${m.id}`));
  }

  return (
    <TourismCard icon={HeartHandshake} hue="rose" title={t("tourism.helpers")} hint={t("tourism.helpersHint")}>
      {dialog}
      {active.length ? (
        <ul className="flex flex-col gap-3">
          {active.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <div className="flex items-center gap-3">
                <InitialsAvatar name={m.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{m.name}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t(`tourism.role.${m.role}`)} · {t("tourism.joined", { date: formatDate(m.acceptedAt) })}
                  </p>
                </div>
                <button type="button" disabled={busy} aria-label={t("tourism.removeTitle", { name: m.name })} className="uv-btn-ghost h-9 gap-1.5 px-2.5 text-sm max-md:min-h-11" onClick={() => void remove(m)}>
                  <UserMinus className="size-4" aria-hidden />
                  <span className="max-sm:sr-only">{t("tourism.remove")}</span>
                </button>
              </div>
              <label className="flex items-center gap-2.5 text-sm max-md:min-h-11">
                <input
                  type="checkbox"
                  className="size-4 accent-brand"
                  checked={m.seesDocuments}
                  disabled={busy}
                  onChange={(e) => void run(callTourism(t, "PATCH", `cases/${caseId}/members/${m.id}`, { seesDocuments: e.target.checked }))}
                />
                {t("tourism.shareHealth")}
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("tourism.noHelpers")}</p>
      )}

      {open ? (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <p className="text-sm font-medium">{t("tourism.addHelper")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              size="sm"
              aria-label={t("tourism.addHelper")}
              value={way}
              onValueChange={(v) => {
                setWay(v);
                setError(null);
                setNote(null);
              }}
              options={[
                { value: "link", label: t("tourism.byLink") },
                { value: "phone", label: t("tourism.byPhone") },
              ]}
            />
            <select aria-label={t("tourism.helperRole")} className="uv-field h-9 w-auto text-sm max-md:min-h-11" value={role} onChange={(e) => setRole(e.target.value as TourismMemberRoleName)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`tourism.role.${r}`)}
                </option>
              ))}
            </select>
          </div>
          {way === "link" ? (
            <>
              <p className="text-xs text-muted-foreground">{t("tourism.linkHint")}</p>
              {made ? (
                <div className="flex flex-col gap-2 rounded-xl bg-brand-soft p-3">
                  <div className="flex gap-2">
                    <Input readOnly value={made.url} aria-label={t("tourism.copyLink")} onFocus={(e) => e.target.select()} />
                    <button type="button" className="uv-btn-primary h-10 shrink-0 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void copy()}>
                      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                      {copied ? t("tourism.copied") : t("tourism.copyLink")}
                    </button>
                  </div>
                  <p className="text-xs text-brand-ink">{t("tourism.linkOnce", { date: formatDate(made.until) })}</p>
                </div>
              ) : null}
              <button type="button" disabled={busy} className="uv-btn-secondary h-9 w-fit gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => void createLink()}>
                <Link2 className="size-4" aria-hidden />
                {t("tourism.createLink")}
              </button>
            </>
          ) : (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void phoneCall(false);
              }}
            >
              <label htmlFor="helper-phone" className="text-xs text-muted-foreground">
                {t("tourism.indianMobile")}
              </label>
              <Input id="helper-phone" type="tel" inputMode="tel" autoComplete="off" value={phone} maxLength={20} onChange={(e) => setPhone(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={busy} className="uv-btn-secondary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11">
                  <Phone className="size-4" aria-hidden />
                  {t("tourism.sendInvite")}
                </button>
                <button type="button" disabled={busy} className="uv-btn-ghost h-9 px-3.5 text-sm max-md:min-h-11" onClick={() => void phoneCall(true)}>
                  {t("tourism.takeBack")}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}
      <p aria-live="polite" className="text-sm empty:hidden">
        {note}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {open && live.length ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <p className="text-sm font-medium">{t("tourism.openLinks")}</p>
          <ul className="flex flex-col gap-1.5">
            {live.map((l) => (
              <li key={l.id} className="flex items-center gap-2.5 text-sm">
                <Link2 className="size-4 shrink-0 text-hue-sky" aria-hidden />
                <span className="min-w-0 flex-1 tabular-nums">
                  {t(`tourism.role.${l.role}`)} · {t("tourism.untilDate", { date: formatDate(l.expiresAt) })}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  className="uv-btn-ghost h-8 px-2.5 text-xs max-md:min-h-11"
                  onClick={() => {
                    setMade(null);
                    void run(callTourism(t, "DELETE", `cases/${caseId}/invite-links/${l.id}`));
                  }}
                >
                  {t("tourism.withdraw")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {past.length ? (
        <ul className="flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
          {past.map((m) => (
            <li key={m.id}>
              {m.name}: {t("tourism.removedOn", { date: formatDate(m.removedAt) })}
            </li>
          ))}
        </ul>
      ) : null}
    </TourismCard>
  );
}
