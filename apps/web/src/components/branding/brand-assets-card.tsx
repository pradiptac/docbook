"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ImageCropUpload,
  type CropAspectPreset,
} from "@/components/media/image-crop-upload";

type BrandingAssetKind = "logo" | "logo_dark" | "favicon" | "og_image";

type AssetUrls = {
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
};

const TILES: Array<{
  kind: BrandingAssetKind;
  title: string;
  hint: string;
  urlKey: keyof AssetUrls;
  presets: CropAspectPreset[];
  defaultAspectId: string;
}> = [
  {
    kind: "logo",
    title: "Light logo",
    hint: "Shown on light backgrounds in the header and auth screens.",
    urlKey: "logoUrl",
    presets: [
      { id: "free", label: "Free", aspect: null },
      { id: "3:1", label: "3:1", aspect: 3 },
      { id: "1:1", label: "1:1", aspect: 1 },
    ],
    defaultAspectId: "3:1",
  },
  {
    kind: "logo_dark",
    title: "Dark logo",
    hint: "Optional mark for dark themes.",
    urlKey: "logoDarkUrl",
    presets: [
      { id: "free", label: "Free", aspect: null },
      { id: "3:1", label: "3:1", aspect: 3 },
      { id: "1:1", label: "1:1", aspect: 1 },
    ],
    defaultAspectId: "3:1",
  },
  {
    kind: "favicon",
    title: "Favicon",
    hint: "Browser tab icon (square).",
    urlKey: "faviconUrl",
    presets: [{ id: "1:1", label: "1:1", aspect: 1 }],
    defaultAspectId: "1:1",
  },
  {
    kind: "og_image",
    title: "OG image",
    hint: "Social / Open Graph share image.",
    urlKey: "ogImageUrl",
    presets: [
      { id: "1.91:1", label: "1.91:1", aspect: 1.91 },
      { id: "16:9", label: "16:9", aspect: 16 / 9 },
      { id: "1:1", label: "1:1", aspect: 1 },
    ],
    defaultAspectId: "1.91:1",
  },
];

export function BrandAssetsCard({ initial }: { initial: AssetUrls }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [urls, setUrls] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busyKind, setBusyKind] = useState<BrandingAssetKind | null>(null);

  async function upload(kind: BrandingAssetKind, blob: Blob, fileName: string) {
    setError(null);
    setBusyKind(kind);
    try {
      const form = new FormData();
      form.set("kind", kind);
      form.set("file", blob, fileName);
      const res = await fetch("/api/v1/admin/branding/assets", {
        method: "POST",
        body: form,
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        url?: string;
        kind?: BrandingAssetKind;
      } | null;
      if (!res.ok) {
        throw new Error(body?.message ?? "Upload failed.");
      }
      const tile = TILES.find((t) => t.kind === kind)!;
      setUrls((prev) => ({ ...prev, [tile.urlKey]: body?.url ?? null }));
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusyKind(null);
    }
  }

  async function remove(kind: BrandingAssetKind) {
    setError(null);
    setBusyKind(kind);
    try {
      const res = await fetch(
        `/api/v1/admin/branding/assets?kind=${encodeURIComponent(kind)}`,
        { method: "DELETE" },
      );
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        throw new Error(body?.message ?? "Remove failed.");
      }
      const tile = TILES.find((t) => t.kind === kind)!;
      setUrls((prev) => ({ ...prev, [tile.urlKey]: null }));
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Remove failed.");
    } finally {
      setBusyKind(null);
    }
  }

  return (
    <section className="uv-panel flex flex-col gap-4 p-5">
      <div>
        <h2 className="font-heading text-base font-semibold">Brand assets</h2>
        <p className="text-sm text-muted-foreground">
          Upload platform logos, favicon, and Open Graph image. Files are
          cropped, re-encoded, and served from{" "}
          <code className="text-xs">/api/v1/branding/…</code>.
        </p>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="grid gap-4 sm:grid-cols-2">
        {TILES.map((tile) => {
          const url = urls[tile.urlKey];
          const busy = busyKind === tile.kind || pending;
          return (
            <li
              key={tile.kind}
              className="flex flex-col gap-3 rounded-[12px] border border-border p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">{tile.title}</p>
                  <p className="text-xs text-muted-foreground">{tile.hint}</p>
                </div>
              </div>
              <div className="flex h-24 items-center justify-center overflow-hidden rounded-[10px] bg-foreground/[.04]">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={url}
                    alt={`${tile.title} preview`}
                    className="max-h-full max-w-full object-contain p-2"
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">No image</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <ImageCropUpload
                  label={tile.title}
                  aspectPresets={tile.presets}
                  defaultAspectId={tile.defaultAspectId}
                  disabled={busy}
                  triggerLabel={url ? "Replace" : "Upload"}
                  onCropped={(blob, fileName) =>
                    upload(tile.kind, blob, fileName)
                  }
                />
                {url ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="inline-flex min-h-11 items-center rounded-[10px] border border-border px-3 text-sm text-destructive hover:bg-foreground/[.04] disabled:opacity-50"
                    onClick={() => void remove(tile.kind)}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
