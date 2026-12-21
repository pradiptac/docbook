"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Check, Home, Loader2, MapPin, Stethoscope, Trash2, Building2 } from "lucide-react";
import type { LabTestCard } from "@docbook/business-logic";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { OffersBox, type OfferChoice } from "@/components/offers/offers-box";
import { labCart, useLabCart } from "@/components/labs/lab-cart";
import { rupees, slotLabel, turnaround } from "@/components/labs/lab-ui";
import { formatDateKey } from "@/lib/format-ist";

type Slot = { windowId: string; start: string; end: string; left: number };
type Suggestion = {
  token: string;
  doctorName: string;
  lab: { name: string; slug: string };
  note: string | null;
  testIds: string[];
  unavailable: number;
  bookingId: string | null;
};

function dayLabel(date: string, locale: string) {
  const d = new Date(`${date}T12:00:00+05:30`);
  return `${d.toLocaleDateString(locale === "en" ? "en-IN" : `${locale}-IN`, { weekday: "short", timeZone: "Asia/Kolkata" })}, ${formatDateKey(date)}`;
}

export function LabCartClient() {
  const t = useT();
  const { locale } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const suggestionToken = params.get("suggestion");
  const cart = useLabCart();
  const [fetchedTests, setFetchedTests] = useState<{ key: string; list: LabTestCard[] } | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [mode, setMode] = useState<"HOME" | "LAB_VISIT">("HOME");
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [pinState, setPinState] = useState<"idle" | "checking" | "ok" | "no" | "bad">("idle");
  const [phone, setPhone] = useState("");
  const [days, setDays] = useState<string[]>([]);
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  const [fetchedSlots, setFetchedSlots] = useState<{ key: string; slots: Slot[] } | null>(null);
  const [slot, setSlot] = useState<string>("");
  const [offers, setOffers] = useState<OfferChoice>({ couponCode: null, useCredit: false, payablePaise: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idem = useRef<string>("");

  // A doctor's suggestion fills the cart with their tests.
  useEffect(() => {
    if (!suggestionToken) return;
    let live = true;
    void (async () => {
      const res = await fetch(`/api/v1/me/lab-suggestions/${encodeURIComponent(suggestionToken)}`, { cache: "no-store" }).catch(() => null);
      if (!live) return;
      if (res?.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/lab-tests/cart?suggestion=${suggestionToken}`)}`);
        return;
      }
      const body = res?.ok ? ((await res.json()) as Suggestion) : null;
      if (!body) {
        setError(t("labs.suggestionMissing"));
        return;
      }
      setSuggestion(body);
      if (body.testIds.length) labCart.replace({ labSlug: body.lab.slug, labName: body.lab.name, ids: body.testIds });
    })();
    return () => {
      live = false;
    };
  }, [suggestionToken, router, t]);

  const idsKey = cart.ids.join(",");
  const tests: LabTestCard[] | null = !idsKey ? [] : fetchedTests?.key === idsKey ? fetchedTests.list : null;
  useEffect(() => {
    if (!idsKey) return;
    let live = true;
    void fetch(`/api/v1/lab-tests/by-ids?ids=${encodeURIComponent(idsKey)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ results: LabTestCard[] }>) : { results: [] }))
      .then((b) => {
        if (!live) return;
        const order = idsKey.split(",");
        setFetchedTests({ key: idsKey, list: [...b.results].sort((a, c) => order.indexOf(a.id) - order.indexOf(c.id)) });
      })
      .catch(() => live && setFetchedTests({ key: idsKey, list: [] }));
    return () => {
      live = false;
    };
  }, [idsKey]);

  const homeOk = Boolean(tests?.length) && tests!.every((x) => x.homeCollection);
  const effectiveMode = homeOk ? mode : "LAB_VISIT";
  const labSlug = cart.labSlug;

  // Days and slots for the chosen way of giving the sample.
  const slotKey = `${labSlug}|${effectiveMode}|${date}`;
  const slots: Slot[] | null = fetchedSlots?.key === slotKey ? fetchedSlots.slots : null;
  useEffect(() => {
    if (!labSlug || !tests?.length) return;
    let live = true;
    void fetch(`/api/v1/lab-tests/slots?clinicSlug=${encodeURIComponent(labSlug)}&mode=${effectiveMode}&date=${date}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ days: string[]; slots: Slot[] }>) : { days: [], slots: [] }))
      .then((b) => {
        if (!live) return;
        setDays(b.days);
        setFetchedSlots({ key: slotKey, slots: b.slots });
        setSlot((s) => (b.slots.some((x) => x.start === s) ? s : ""));
      });
    return () => {
      live = false;
    };
  }, [labSlug, effectiveMode, date, tests?.length, slotKey]);

  const target = useMemo(() => ({ kind: "lab_order" as const, testIds: cart.ids, mode: effectiveMode }), [cart.ids, effectiveMode]);
  const itemsPaise = (tests ?? []).reduce((s, x) => s + x.pricePaise, 0);

  async function checkPin() {
    const p = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(p)) {
      setPinState("bad");
      return;
    }
    setPinState("checking");
    const res = await fetch(`/api/v1/lab-tests/pincode?clinicSlug=${encodeURIComponent(labSlug)}&pincode=${p}`).catch(() => null);
    const body = res?.ok ? ((await res.json()) as { served: boolean }) : null;
    setPinState(body?.served ? "ok" : "no");
  }

  async function placeOrder() {
    setError(null);
    if (!slot) {
      setError(t("labs.errPickSlot"));
      return;
    }
    if (effectiveMode === "HOME") {
      if (address.trim().length < 8) {
        setError(t("labs.errAddress"));
        return;
      }
      if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
        setPinState("bad");
        setError(t("labs.errPincode"));
        return;
      }
    }
    setBusy(true);
    if (!idem.current) idem.current = `lab-${crypto.randomUUID()}`;
    const res = await fetch("/api/v1/me/lab-bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        testIds: cart.ids,
        mode: effectiveMode,
        slotStart: slot,
        idempotencyKey: idem.current,
        addressLine: effectiveMode === "HOME" ? address.trim() : null,
        pincode: effectiveMode === "HOME" ? pincode.trim() : null,
        contactPhone: phone.trim() || null,
        suggestionToken: suggestion?.token ?? null,
        couponCode: offers.couponCode,
        useCredit: offers.useCredit,
      }),
    }).catch(() => null);
    if (res?.status === 401) {
      router.push(`/login?next=${encodeURIComponent(suggestionToken ? `/lab-tests/cart?suggestion=${suggestionToken}` : "/lab-tests/cart")}`);
      return;
    }
    const body = (await res?.json().catch(() => null)) as { checkout?: { payment: { id: string } } | null; booking?: { id: string }; code?: string; message?: string } | null;
    if (!res?.ok || !body?.booking) {
      setBusy(false);
      idem.current = "";
      if (body?.code === "PINCODE_NOT_SERVED") setPinState("no");
      setError(body?.message ?? t("labs.errGeneric"));
      return;
    }
    labCart.clear();
    if (body.checkout?.payment.id) router.push(`/pay/${encodeURIComponent(body.checkout.payment.id)}`);
    else router.push(`/patient/lab-tests/${encodeURIComponent(body.booking.id)}`);
  }

  if (tests === null) return <div className="db-shimmer h-64 rounded-3xl" aria-hidden />;

  if (!cart.ids.length || !tests.length) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-3xl border border-dashed border-border bg-card p-8">
        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
        <p className="text-sm text-muted-foreground">{t("labs.cartEmpty")}</p>
        <Link href="/lab-tests" className="uv-btn-primary h-10">
          {t("labs.browseTests")}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-5">
        {suggestion ? (
          <div className="flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 p-4 text-sm">
            <Stethoscope className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <div className="flex flex-col gap-1">
              <p className="font-semibold">{t("labs.suggestedBy", { doctor: suggestion.doctorName })}</p>
              {suggestion.note ? <p className="text-muted-foreground">“{suggestion.note}”</p> : null}
              {suggestion.unavailable > 0 ? <p className="text-muted-foreground">{t("labs.suggestionSomeGone", { n: suggestion.unavailable })}</p> : null}
              {suggestion.bookingId ? (
                <Link href={`/patient/lab-tests/${suggestion.bookingId}`} className="font-medium text-brand underline-offset-4 hover:underline">
                  {t("labs.suggestionBooked")}
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        <section className="uv-panel flex flex-col gap-3 p-4" aria-labelledby="cart-items">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="cart-items" className="text-base font-semibold">
              {t("labs.fromLab", { lab: cart.labName || tests[0]!.lab.name })}
            </h2>
            <Link href={`/lab-tests?city=${encodeURIComponent(tests[0]!.lab.city ?? "")}`} className="text-sm text-brand hover:underline">
              {t("labs.addMore")}
            </Link>
          </div>
          <ul className="flex flex-col divide-y divide-border/70">
            {tests.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Link href={`/lab-tests/${x.slug}`} className="text-sm font-medium hover:text-brand">
                    {x.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {turnaround(t, x.turnaroundHours)}
                    {x.preparation ? ` · ${x.preparation}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums">{rupees(x.pricePaise)}</span>
                  <button
                    type="button"
                    onClick={() => labCart.remove(x.id)}
                    className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label={t("labs.removeTest", { name: x.name })}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4" aria-labelledby="how">
          <h2 id="how" className="text-base font-semibold">
            {t("labs.howSample")}
          </h2>
          <div role="radiogroup" aria-labelledby="how" className="grid gap-2 sm:grid-cols-2">
            {(["HOME", "LAB_VISIT"] as const).map((m) => {
              const disabled = m === "HOME" && !homeOk;
              const on = effectiveMode === m;
              const Icon = m === "HOME" ? Home : Building2;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={disabled}
                  onClick={() => setMode(m)}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${on ? "border-brand bg-brand-soft/60" : "border-border bg-card hover:border-brand/40"}`}
                >
                  <Icon className={`mt-0.5 size-5 shrink-0 ${on ? "text-brand" : "text-muted-foreground"}`} aria-hidden />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{m === "HOME" ? t("labs.modeHome") : t("labs.modeVisit")}</span>
                    <span className="text-xs text-muted-foreground">
                      {m === "HOME" ? (disabled ? t("labs.modeHomeOff") : t("labs.modeHomeHint")) : t("labs.modeVisitHint")}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {effectiveMode === "HOME" ? (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">{t("labs.address")}</span>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={2}
                  maxLength={300}
                  autoComplete="street-address"
                  placeholder={t("labs.addressPlaceholder")}
                  className="uv-input min-h-[72px] py-2"
                />
              </label>
              <div className="flex flex-col gap-1.5 text-sm">
                <label htmlFor="lab-pincode" className="font-medium">
                  {t("labs.pincode")}
                </label>
                <div className="flex gap-2">
                  <input
                    id="lab-pincode"
                    value={pincode}
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={6}
                    onChange={(e) => {
                      setPincode(e.target.value.replace(/\D/g, ""));
                      setPinState("idle");
                    }}
                    onBlur={() => pincode.length === 6 && void checkPin()}
                    aria-invalid={pinState === "no" || pinState === "bad"}
                    aria-describedby="pin-msg"
                    className="uv-input h-10 min-w-0 flex-1 tabular-nums"
                  />
                  <button type="button" onClick={() => void checkPin()} className="uv-btn-secondary h-10 px-3 text-sm">
                    {pinState === "checking" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : t("labs.check")}
                  </button>
                </div>
                <p id="pin-msg" role="status" className={`text-xs ${pinState === "ok" ? "text-brand" : pinState === "no" || pinState === "bad" ? "text-destructive" : "text-muted-foreground"}`}>
                  {pinState === "ok" ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="size-3.5" aria-hidden />
                      {t("labs.pinOk")}
                    </span>
                  ) : pinState === "no" ? (
                    t("labs.pinNo")
                  ) : pinState === "bad" ? (
                    t("labs.errPincode")
                  ) : (
                    t("labs.pinHint")
                  )}
                </p>
              </div>
            </div>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4" aria-hidden />
              {t("labs.visitAt", { lab: cart.labName || tests[0]!.lab.name })}
            </p>
          )}
          <label className="flex max-w-xs flex-col gap-1.5 text-sm">
            <span className="font-medium">{t("labs.contactPhone")}</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value.slice(0, 20))} inputMode="tel" autoComplete="tel" placeholder={t("labs.contactPhoneHint")} className="uv-input h-10" />
          </label>
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4" aria-labelledby="when">
          <h2 id="when" className="flex items-center gap-2 text-base font-semibold">
            <CalendarDays className="size-4 text-brand" aria-hidden />
            {effectiveMode === "HOME" ? t("labs.whenHome") : t("labs.whenVisit")}
          </h2>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t("labs.pickDay")}>
            {days.map((d) => (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={d === date}
                onClick={() => setDate(d)}
                className={`h-10 shrink-0 rounded-xl border px-3 text-sm whitespace-nowrap ${d === date ? "border-brand bg-brand text-primary-foreground" : "border-border bg-card hover:border-brand/40"}`}
              >
                {dayLabel(d, locale)}
              </button>
            ))}
          </div>
          {slots === null ? (
            <div className="db-shimmer h-12 rounded-xl" aria-hidden />
          ) : slots.length ? (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {slots.map((s) => (
                <li key={s.start}>
                  <button
                    type="button"
                    aria-pressed={slot === s.start}
                    onClick={() => setSlot(s.start)}
                    className={`flex w-full flex-col items-start rounded-xl border px-3 py-2 text-left text-sm ${slot === s.start ? "border-brand bg-brand-soft/70" : "border-border bg-card hover:border-brand/40"}`}
                  >
                    <span className="font-semibold tabular-nums">
                      {slotLabel(s.start, locale, false)} – {slotLabel(s.end, locale, false)}
                    </span>
                    <span className="text-xs text-muted-foreground">{t("labs.spotsLeft", { n: s.left })}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("labs.noSlots")}</p>
          )}
        </section>
      </div>

      <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
        <OffersBox
          target={target}
          onChange={setOffers}
          labels={{ list: t("labs.testsTotal"), extra: t("labs.collectionFee") }}
        />
        {error ? (
          <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <button type="button" onClick={() => void placeOrder()} disabled={busy} aria-busy={busy} className="uv-btn-primary h-11 w-full text-[15px] font-semibold disabled:opacity-60">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("labs.payAndBook", { amount: rupees(offers.payablePaise ?? itemsPaise) })}
        </button>
        <p className="text-xs text-muted-foreground">{t("labs.cancelNote")}</p>
      </aside>
    </div>
  );
}
