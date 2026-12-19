"use client";

import { useState } from "react";
import { Check, Copy, Download, MessageCircle, Printer, Share2 } from "lucide-react";

/**
 * Share kit: profile link, WhatsApp, native share, and a printable
 * "Scan to book" poster with a QR code.
 */
export function ShareKit({
  url,
  name,
  subtitle,
  brand,
  qr,
  kind,
}: {
  url: string;
  name: string;
  subtitle: string;
  brand: string;
  qr: string;
  kind: "doctor" | "clinic";
}) {
  const [copied, setCopied] = useState(false);
  const message =
    kind === "doctor"
      ? `Book an appointment with ${name} online: ${url}`
      : `Book a visit at ${name} online: ${url}`;

  async function copy() {
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function nativeShare() {
    if (navigator.share) {
      await navigator.share({ title: name, text: message, url }).catch(() => undefined);
    } else {
      await copy();
    }
  }

  function downloadQr() {
    const blob = new Blob([qr], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-qr.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="flex flex-col gap-4 print:hidden">
        <section className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-base font-semibold">Your booking link</h2>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 p-1.5 pl-3">
            <span className="min-w-0 flex-1 truncate font-mono text-sm">{url}</span>
            <button type="button" onClick={() => void copy()} className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs">
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-[#25D366] px-4 text-sm font-medium text-white hover:brightness-105"
            >
              <MessageCircle className="size-4" aria-hidden />
              Share on WhatsApp
            </a>
            <button type="button" onClick={() => void nativeShare()} className="uv-btn-secondary h-9 gap-2 px-4 text-sm">
              <Share2 className="size-4" aria-hidden />
              More ways to share
            </button>
          </div>
        </section>
        <section className="uv-panel flex flex-col gap-3 p-5">
          <h2 className="font-heading text-base font-semibold">Ideas that bring patients back</h2>
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li>• Print the poster for your reception desk or prescription pad.</li>
            <li>• Add the link to your WhatsApp Business profile and Google listing.</li>
            <li>• Send it after each visit so patients can rebook and leave a review.</li>
          </ul>
        </section>
      </div>

      <div className="flex flex-col gap-3">
        <div
          id="share-poster"
          className="relative overflow-hidden rounded-3xl border border-black/10 bg-white p-6 text-center text-neutral-900 shadow-sm print:border-0 print:shadow-none"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-[#E7F1F0]" aria-hidden />
          <div className="pointer-events-none absolute -bottom-20 -left-12 size-44 rounded-full bg-[#EAF4FB]" aria-hidden />
          <div className="relative flex flex-col items-center gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0F6E6A]">Scan to book</p>
            <p className="text-xl font-semibold leading-tight">{name}</p>
            <p className="-mt-2 text-sm text-neutral-600">{subtitle}</p>
            <div
              className="w-52 rounded-2xl bg-white p-2 ring-1 ring-black/5 [&_svg]:h-auto [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
            <p className="text-xs text-neutral-500">Open your phone camera and point it here</p>
            <p className="text-[11px] font-medium text-neutral-400">Powered by {brand}</p>
          </div>
        </div>
        <div className="flex gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="uv-btn-primary h-9 flex-1 gap-2 text-sm">
            <Printer className="size-4" aria-hidden />
            Print poster
          </button>
          <button type="button" onClick={downloadQr} className="uv-btn-secondary h-9 flex-1 gap-2 text-sm">
            <Download className="size-4" aria-hidden />
            QR (SVG)
          </button>
        </div>
      </div>
    </div>
  );
}
