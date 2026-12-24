"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  FileJson,
  Mail,
  MessageCircle,
  MessageSquareText,
  Share2,
  Store,
} from "lucide-react";

/**
 * Share a signed prescription: WhatsApp, SMS, email, a pharmacy's WhatsApp,
 * or copy the verify link. The link opens the public verify page, which
 * shows the medicines and quantities but not the patient's contact details.
 */
export function ShareRxButton({
  prescriptionId,
  rxNumber,
  verifyUrl,
  doctorName,
}: {
  prescriptionId: string;
  rxNumber: string | null;
  verifyUrl: string;
  doctorName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pharmacy, setPharmacy] = useState("");
  const [copied, setCopied] = useState(false);
  const [up, setUp] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !box.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const text =
    `Prescription ${rxNumber ?? ""} from ${doctorName}. See the medicines and check it is genuine: ${verifyUrl}`.replace(
      /\s+/g,
      " ",
    );
  const enc = encodeURIComponent(text);
  const digits = pharmacy.replace(/\D/g, "");
  const pharmacyPhone =
    digits.length === 10
      ? `91${digits}`
      : digits.length === 12 && digits.startsWith("91")
        ? digits
        : null;

  async function share() {
    await navigator
      .share({
        title: `Prescription ${rxNumber ?? ""}`.trim(),
        text,
        url: verifyUrl,
      })
      .catch(() => undefined);
    setOpen(false);
  }

  async function copy() {
    await navigator.clipboard?.writeText(verifyUrl).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const item =
    "flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm hover:bg-muted";
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        className="uv-btn-secondary h-9 text-sm"
        onClick={(e) => {
          // Open upward when the menu would run under the bottom of the screen
          // (and the phone's bottom navigation).
          const r = e.currentTarget.getBoundingClientRect();
          setUp(window.innerHeight - r.bottom < 400 && r.top > 400);
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Share2 className="size-4" aria-hidden />
        Share
      </button>
      {open ? (
        <div
          role="menu"
          className={`absolute left-0 z-30 ${up ? "bottom-full mb-1.5" : "mt-1.5"} flex w-[min(18rem,calc(100vw-2.5rem))] flex-col gap-0.5 rounded-xl border border-border bg-popover p-1.5 shadow-lg`}
        >
          <a
            role="menuitem"
            className={item}
            href={`https://wa.me/?text=${enc}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="size-4 text-hue-mint" aria-hidden />
            WhatsApp
          </a>
          <a role="menuitem" className={item} href={`sms:?&body=${enc}`}>
            <MessageSquareText className="size-4 text-hue-sky" aria-hidden />
            SMS
          </a>
          <a
            role="menuitem"
            className={item}
            href={`mailto:?subject=${encodeURIComponent(`Prescription ${rxNumber ?? ""}`.trim())}&body=${enc}`}
          >
            <Mail className="size-4 text-hue-lavender" aria-hidden />
            Email
          </a>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => void copy()}
          >
            {copied ? (
              <Check className="size-4 text-hue-mint" aria-hidden />
            ) : (
              <Copy className="size-4 text-hue-teal" aria-hidden />
            )}
            {copied ? "Link copied" : "Copy link"}
          </button>
          {typeof navigator !== "undefined" && "share" in navigator ? (
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => void share()}
            >
              <Share2 className="size-4 text-hue-amber" aria-hidden />
              More apps
            </button>
          ) : null}
          <div className="mt-1 flex flex-col gap-1.5 border-t border-border px-1 pt-2 pb-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Store className="size-3.5 text-hue-peach" aria-hidden />
              Send to a pharmacy on WhatsApp
            </span>
            <div className="flex gap-1.5">
              <input
                className="uv-input h-9 min-w-0 flex-1 text-sm tabular-nums"
                value={pharmacy}
                onChange={(e) => setPharmacy(e.target.value)}
                placeholder="Pharmacy mobile"
                inputMode="tel"
                aria-label="Pharmacy mobile number"
                maxLength={16}
              />
              <a
                className={`uv-btn-primary h-9 text-sm ${pharmacyPhone ? "" : "pointer-events-none opacity-50"}`}
                aria-disabled={!pharmacyPhone}
                href={
                  pharmacyPhone
                    ? `https://wa.me/${pharmacyPhone}?text=${enc}`
                    : undefined
                }
                target="_blank"
                rel="noreferrer"
              >
                Send
              </a>
            </div>
          </div>
          <a
            role="menuitem"
            className={`${item} mt-1 border-t border-border pt-1 text-muted-foreground`}
            href={`/api/v1/prescriptions/${prescriptionId}/fhir?download=1`}
          >
            <FileJson className="size-4 text-hue-amber" aria-hidden />
            Health record file (ABHA / FHIR)
          </a>
        </div>
      ) : null}
    </div>
  );
}
