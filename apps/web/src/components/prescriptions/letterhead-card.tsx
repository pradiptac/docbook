"use client";

import { useState } from "react";
import { FileText, Stamp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Clinic letterhead text for prescriptions written at the clinic. */
export function LetterheadCard({
  initial,
}: {
  initial: {
    tagline: string;
    footer: string;
    hasLogo: boolean;
    color: string | null;
  };
}) {
  const [tagline, setTagline] = useState(initial.tagline);
  const [footer, setFooter] = useState(initial.footer);
  const [saved, setSaved] = useState({
    tagline: initial.tagline,
    footer: initial.footer,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = tagline !== saved.tagline || footer !== saved.footer;

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/clinics/me/letterhead", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tagline, footer }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setMsg({ ok: false, text: "Could not save the letterhead." });
      return;
    }
    const body = (await res.json()) as {
      letterhead: { tagline: string; footer: string };
    };
    setTagline(body.letterhead.tagline);
    setFooter(body.letterhead.footer);
    setSaved({
      tagline: body.letterhead.tagline,
      footer: body.letterhead.footer,
    });
    setMsg({
      ok: true,
      text: "Saved. Prescriptions signed from now on use it.",
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
          <Stamp className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">Prescription letterhead</h2>
          <p className="text-sm text-muted-foreground">
            Prescriptions written at your clinic print on this letterhead: your
            logo, clinic name, branch address and phone at the top, the
            doctor&apos;s name and registration on the right.
            {initial.hasLogo
              ? ""
              : " Add a logo in Clinic profile to show it too."}
          </p>
        </div>
      </div>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Line under the clinic name</span>
        <input
          value={tagline}
          maxLength={120}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="e.g. Multispeciality clinic · Reg. no. KA/BLR/1234"
          className="h-10 rounded-xl border border-input bg-background px-3"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Footer</span>
        <input
          value={footer}
          maxLength={200}
          onChange={(e) => setFooter(e.target.value)}
          placeholder="e.g. Mon–Sat 9 am – 8 pm · Emergency 080 4000 9999"
          className="h-10 rounded-xl border border-input bg-background px-3"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={buttonVariants({ variant: "brand" })}
          disabled={busy || !dirty}
          onClick={() => void save()}
        >
          {busy ? "Saving…" : "Save letterhead"}
        </button>
        <a
          href="/api/v1/clinics/me/letterhead/sample"
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ variant: "secondary" }))}
        >
          <FileText className="size-4" aria-hidden /> Preview a sample
          prescription
        </a>
        {dirty ? (
          <span className="text-sm text-muted-foreground">
            Save first to see changes in the preview
          </span>
        ) : null}
      </div>
      {msg ? (
        <p
          role="status"
          className={cn(
            "text-sm",
            msg.ok ? "text-success" : "text-destructive",
          )}
        >
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}
