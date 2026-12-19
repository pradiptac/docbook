"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Megaphone, Play, X } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { CmsText } from "./cms-text";

const TONES = {
  info: "bg-[#E3EDFB] text-[#173F78]",
  success: "bg-[#DCF1EC] text-[#0B4F4A]",
  warm: "bg-[#FBF0DF] text-[#6B4A16]",
} as const;

const dismissedKey = (id: string) => `cms-dismissed-${id}`;
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/** Thin announcement bar; remembers when a visitor closes it. */
export function AnnouncementBar({
  id,
  text,
  link,
  tone,
  dismissible,
  preview,
}: {
  id: string;
  text: unknown;
  link: { href: string; label: unknown } | null;
  tone: keyof typeof TONES;
  dismissible: boolean;
  preview: boolean;
}) {
  const t = useT();
  const stored = useSyncExternalStore(
    subscribe,
    () => (preview ? false : window.localStorage.getItem(dismissedKey(id)) === "1"),
    () => false,
  );
  const [closed, setClosed] = useState(false);
  if (stored || closed) return null;
  return (
    <div className={cn("relative flex items-center justify-center gap-3 rounded-full px-4 py-2.5 text-sm", TONES[tone] ?? TONES.info)}>
      <Megaphone className="size-4 shrink-0" aria-hidden />
      <p className="text-pretty">
        <CmsText value={text} />
        {link?.href ? (
          <>
            {" "}
            <Link href={link.href} className="font-semibold underline underline-offset-4">
              <CmsText value={link.label} />
            </Link>
          </>
        ) : null}
      </p>
      {dismissible ? (
        <button
          type="button"
          onClick={() => {
            if (!preview) window.localStorage.setItem(dismissedKey(id), "1");
            setClosed(true);
          }}
          className="ml-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-current"
          aria-label={t("home.closeBanner")}
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

export type VideoSource =
  | { kind: "youtube" | "vimeo"; embed: string }
  | { kind: "file"; src: string };

/** Click-to-play video: nothing from YouTube/Vimeo loads until the visitor asks. */
export function VideoPlayer({
  source,
  poster,
  posterAlt,
}: {
  source: VideoSource;
  poster: string | null;
  posterAlt: string;
}) {
  const t = useT();
  const [playing, setPlaying] = useState(false);
  if (source.kind === "file") {
    return (
      <video
        className="aspect-video w-full cms-rounded bg-black object-cover"
        src={source.src}
        poster={poster ?? undefined}
        controls
        preload="metadata"
        playsInline
      />
    );
  }
  if (playing) {
    return (
      <iframe
        className="aspect-video w-full cms-rounded bg-black"
        src={source.embed}
        title={posterAlt || "Video"}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="group relative block aspect-video w-full overflow-hidden cms-rounded bg-[linear-gradient(135deg,#dcf1ec,#e3edfb)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--cms-accent)]"
      aria-label={t("home.playVideo")}
    >
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt={posterAlt} className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      ) : null}
      <span className="absolute inset-0 bg-[radial-gradient(closest-side,transparent,rgb(15_46_44/0.25))]" />
      <span className="absolute left-1/2 top-1/2 inline-flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[var(--cms-accent)] shadow-lg transition-transform group-hover:scale-110">
        <span className="absolute inset-0 animate-ping rounded-full bg-white/60 motion-reduce:hidden" />
        <Play className="relative size-6 translate-x-0.5 fill-current" aria-hidden />
      </span>
    </button>
  );
}
