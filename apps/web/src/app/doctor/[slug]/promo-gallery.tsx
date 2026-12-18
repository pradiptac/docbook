"use client";

import { useMemo, useState } from "react";
import type { PromoTemplateDef } from "@docbook/business-logic";

type Props = {
  slug: string;
  titleName: string;
  /** Admin platform name for share copy. */
  brandName?: string;
  templates: PromoTemplateDef[];
  isOwner: boolean;
  profilePath: string;
  /** API path prefix without trailing slash, e.g. /api/v1/doctors/slug/promo */
  promoApiBase: string;
  entityLabel?: "doctor" | "clinic";
};

const MOBILE_ORDER = [
  "t05",
  "t08",
  "t01",
  "t02",
  "t04",
  "t06",
  "t07",
  "t09",
  "t03",
  "t10",
] as const;

export function PromoGallery({
  slug,
  titleName,
  brandName = "Docbook",
  templates,
  isOwner,
  profilePath,
  promoApiBase,
  entityLabel = "doctor",
}: Props) {
  const [copied, setCopied] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>(MOBILE_ORDER[0]);
  const shareText = `Book with ${titleName} on ${brandName}`;

  const ordered = useMemo(() => {
    const rank = new Map(MOBILE_ORDER.map((id, i) => [id, i]));
    return [...templates].sort(
      (a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99),
    );
  }, [templates]);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return profilePath;
    return `${window.location.origin}${profilePath}`;
  }, [profilePath]);

  function campaignUrl(templateId: string) {
    const join = shareUrl.includes("?") ? "&" : "?";
    return `${shareUrl}${join}utm_source=promo&utm_campaign=${templateId}`;
  }

  async function copyLink(templateId: string) {
    try {
      await navigator.clipboard.writeText(campaignUrl(templateId));
      setCopied(templateId);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  }

  async function sharePage() {
    const url = `${shareUrl}?utm_source=share`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: titleName,
          text: shareText,
          url,
        });
        return;
      } catch {
        // cancelled
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied("share");
    window.setTimeout(() => setCopied(null), 1800);
  }

  function whatsappShare(templateId?: string) {
    const url = templateId
      ? campaignUrl(templateId)
      : `${shareUrl}?utm_source=whatsapp`;
    const text = encodeURIComponent(`${shareText}\n${url}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  }

  async function shareTemplate(template: PromoTemplateDef) {
    const src = `${promoApiBase}/${template.id}`;
    const url = campaignUrl(template.id);
    try {
      if (navigator.share && navigator.canShare) {
        const res = await fetch(src);
        const blob = await res.blob();
        const file = new File([blob], `${slug}-${template.id}.png`, {
          type: "image/png",
        });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: titleName,
            text: shareText,
            url,
          });
          return;
        }
      }
    } catch {
      // fall through
    }
    whatsappShare(template.id);
  }

  const ownerTitle =
    entityLabel === "clinic" ? "Promo kit" : "Promo kit";
  const visitorTitle =
    entityLabel === "clinic" ? "Share this clinic" : "Share";

  return (
    <section
      id="promote"
      className="doctor-landing-section doctor-promo scroll-mt-20"
      data-reveal
    >
      <div className="doctor-landing-section-inner">
        <div className="flex flex-col gap-3">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {isOwner ? ownerTitle : visitorTitle}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {isOwner
              ? "Swipe templates — share to WhatsApp or Instagram Stories in one tap."
              : `Share this ${entityLabel} booking page with family on WhatsApp.`}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void sharePage()}
              className="uv-btn-ghost h-11 min-h-11 flex-1 touch-manipulation sm:flex-none"
            >
              {copied === "share" ? "Copied" : "Share link"}
            </button>
            <button
              type="button"
              onClick={() => whatsappShare()}
              className="uv-btn-primary h-11 min-h-11 flex-1 touch-manipulation sm:flex-none"
            >
              WhatsApp
            </button>
          </div>
        </div>

        <div
          className="doctor-promo-rail mt-5"
          onScroll={(e) => {
            const el = e.currentTarget;
            const cards = [
              ...el.querySelectorAll<HTMLElement>("[data-promo-id]"),
            ];
            const mid = el.scrollLeft + el.clientWidth / 2;
            let best = cards[0]?.dataset.promoId ?? activeId;
            let bestDist = Infinity;
            for (const card of cards) {
              const center = card.offsetLeft + card.offsetWidth / 2;
              const dist = Math.abs(center - mid);
              if (dist < bestDist) {
                bestDist = dist;
                best = card.dataset.promoId ?? best;
              }
            }
            if (best !== activeId) setActiveId(best);
          }}
        >
          {ordered.map((template) => {
            const src = `${promoApiBase}/${template.id}`;
            const downloadName = `${slug}-${template.id}.png`;
            const isStory = template.height / template.width > 1.4;
            return (
              <article
                key={template.id}
                data-promo-id={template.id}
                className={`doctor-promo-card ${isStory ? "is-story" : ""}`}
              >
                <div className="doctor-promo-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`${template.name} promo for ${titleName}`}
                    className="h-full w-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
                <div className="flex flex-col gap-2 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold">{template.name}</h3>
                    <span className="text-[11px] text-muted-foreground">
                      {template.aspectLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className="uv-btn-primary h-11 touch-manipulation text-sm"
                      onClick={() => void shareTemplate(template)}
                    >
                      Share
                    </button>
                    <a
                      href={src}
                      download={downloadName}
                      className="uv-btn-ghost h-11 touch-manipulation text-center text-sm leading-[2.75rem]"
                    >
                      Save
                    </a>
                  </div>
                  <button
                    type="button"
                    className="h-10 text-sm font-medium text-primary touch-manipulation"
                    onClick={() => void copyLink(template.id)}
                  >
                    {copied === template.id
                      ? "Link copied"
                      : "Copy booking link"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div className="doctor-promo-dots" aria-hidden>
          {ordered.map((t) => (
            <span
              key={t.id}
              className={`doctor-promo-dot ${activeId === t.id ? "is-active" : ""}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
