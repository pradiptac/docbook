"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

/** The public page to send to a hotel, driver or agent. */
export function PartnerLink({ url }: { url: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // The address is on the page, to copy by hand.
    }
  }
  return (
    <div className="uv-panel flex flex-wrap items-center gap-3 p-4">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-teal-soft text-hue-teal">
        <Share2 className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium">{t("tourism.partner.apply")}</p>
        <p className="text-sm break-all text-muted-foreground">{url}</p>
      </div>
      <button type="button" className="uv-btn-secondary h-10 gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void copy()}>
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        <span aria-live="polite">{copied ? t("tourism.copied") : t("tourism.copyLink")}</span>
      </button>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="uv-btn-ghost inline-flex h-10 items-center gap-1.5 px-3 text-sm max-md:min-h-11"
      >
        <ExternalLink className="size-4" aria-hidden />
        {t("articles.view")}
      </a>
    </div>
  );
}
