"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MailCheck, MailX, TriangleAlert } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

type Described = { email: string; status: string; digest: boolean; productUpdates: boolean };

/**
 * Confirms a newsletter subscription or unsubscribes, with one button press.
 * Pressing (not opening the link) does it, so mail scanners can't act for people.
 */
export function NewsletterTokenAction({ kind, token, brand }: { kind: "confirm" | "unsubscribe"; token: string; brand: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid">(token ? "idle" : "invalid");
  const [email, setEmail] = useState<string | null>(null);
  const [already, setAlready] = useState(false);

  useEffect(() => {
    if (kind !== "unsubscribe" || !token) return;
    let live = true;
    fetch(`/api/v1/newsletter/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as Described | null;
        if (!live) return;
        if (!res.ok || !json) setState("invalid");
        else {
          setEmail(json.email);
          setAlready(json.status === "UNSUBSCRIBED");
        }
      })
      .catch(() => live && setState("invalid"));
    return () => {
      live = false;
    };
  }, [kind, token]);

  async function act() {
    setState("busy");
    const res = await fetch(`/api/v1/newsletter/${kind}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as { email?: string } | null;
    if (!res?.ok) {
      setState("invalid");
      return;
    }
    if (json?.email) setEmail(json.email);
    setState("done");
  }

  const Icon = state === "invalid" ? TriangleAlert : state === "done" ? CheckCircle2 : kind === "confirm" ? MailCheck : MailX;
  const tone = state === "invalid" ? "bg-warning-soft text-warning" : state === "done" ? "bg-success-soft text-success" : "bg-brand-soft text-brand-ink";

  let title: string;
  let body: string;
  if (state === "invalid") {
    title = t("newsletter.invalidTitle");
    body = t("newsletter.invalid");
  } else if (kind === "confirm") {
    title = state === "done" ? t("newsletter.confirmedTitle") : t("newsletter.confirmTitle");
    body = state === "done" ? t("newsletter.confirmedBody", { email: email ?? "" }) : t("newsletter.confirmBody", { brand });
  } else if (state === "done" || already) {
    title = t("newsletter.unsubDone");
    body = t("newsletter.unsubDoneBody", { email: email ?? "" });
  } else {
    title = t("newsletter.unsubTitle");
    body = t("newsletter.unsubBody", { brand, email: email ?? "…" });
  }

  return (
    <div className="mx-auto w-full max-w-md py-10 sm:py-16">
      <div className="db-pop-in flex flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-[0_24px_60px_-40px_rgb(15_42_40/0.5)] sm:p-8">
        <div className="flex items-start gap-4">
          <span className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
            <Icon className="size-7" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="font-sans text-2xl font-semibold tracking-[-0.02em] text-foreground">{title}</h1>
            <p className="text-[15px] leading-relaxed text-muted-foreground">{body}</p>
          </div>
        </div>
        {state === "idle" || state === "busy" ? (
          already ? null : (
            <button type="button" onClick={act} disabled={state === "busy"} className="uv-btn-primary h-11 w-full gap-2 rounded-xl text-sm font-semibold">
              {state === "busy" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {kind === "confirm" ? t("newsletter.confirmCta") : t("newsletter.unsubCta")}
            </button>
          )
        ) : null}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href="/health" className="font-medium text-brand hover:underline">
            {t("articles.navLabel")}
          </Link>
          <Link href="/" className="text-muted-foreground hover:text-foreground">
            {t("newsletter.backHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}
