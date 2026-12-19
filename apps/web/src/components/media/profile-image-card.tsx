"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import {
  ImageCropUpload,
  type CropAspectPreset,
} from "@/components/media/image-crop-upload";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ui/confirm-dialog";

const SQUARE_PRESETS: CropAspectPreset[] = [
  { id: "1:1", label: "1:1", aspect: 1 },
  { id: "free", label: "Free", aspect: null },
];

/**
 * Current photo/logo with Change (crop + upload) and Remove.
 * `endpoint` serves GET (preview), PUT (multipart `file`) and DELETE.
 */
export function ProfileImageCard({
  endpoint,
  label,
  description,
  initials,
  hasImage: initialHasImage,
  shape = "circle",
  aspectPresets = SQUARE_PRESETS,
  onChanged,
  className,
}: {
  endpoint: string;
  label: string;
  description?: string;
  initials: string;
  hasImage: boolean;
  shape?: "circle" | "square";
  aspectPresets?: CropAspectPreset[];
  onChanged?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const [hasImage, setHasImage] = useState(initialHasImage);
  const [version, setVersion] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const rounded = shape === "circle" ? "rounded-full" : "rounded-2xl";

  async function readError(res: Response, fallback: string) {
    const body = (await res.json().catch(() => null)) as {
      message?: string;
    } | null;
    return body?.message ?? fallback;
  }

  async function upload(blob: Blob, fileName: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("file", new File([blob], fileName, { type: blob.type || "image/png" }));
      const res = await fetch(endpoint, { method: "PUT", body: form });
      if (!res.ok) {
        setError(await readError(res, "Couldn't upload the image. Try again."));
        return;
      }
      setHasImage(true);
      setVersion(Date.now());
      setMessage(`${label} updated.`);
      onChanged?.();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const ok = await confirm({
      title: `Remove the ${label.toLowerCase()}?`,
      description: "You can upload a new one at any time.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(endpoint, { method: "DELETE" });
      if (!res.ok) {
        setError(await readError(res, "Couldn't remove the image. Try again."));
        return;
      }
      setHasImage(false);
      setMessage(`${label} removed.`);
      onChanged?.();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-5", className)}>
      {confirmDialog}
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, uncached preview
        <img
          src={`${endpoint}?v=${version}`}
          alt={`Current ${label.toLowerCase()}`}
          className={cn("size-24 shrink-0 border border-border object-cover", rounded)}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "inline-flex size-24 shrink-0 items-center justify-center bg-brand/10 text-2xl font-semibold text-brand",
            rounded,
          )}
        >
          {initials}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">
            {description ??
              "JPG, PNG or WebP up to 10MB. You can crop and rotate before saving."}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <ImageCropUpload
            label={label}
            triggerLabel={hasImage ? `Change ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
            disabled={busy}
            defaultAspectId={aspectPresets[0]?.id}
            aspectPresets={aspectPresets}
            onCropped={upload}
          />
          {hasImage ? (
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
              disabled={busy}
              onClick={() => void remove()}
            >
              <Trash2 aria-hidden className="size-4" />
              Remove
            </button>
          ) : null}
        </div>
        <p aria-live="polite" className="text-sm">
          {busy ? <span className="text-muted-foreground">Saving…</span> : null}
          {!busy && error ? <span className="text-destructive">{error}</span> : null}
          {!busy && !error && message ? (
            <span className="text-muted-foreground">{message}</span>
          ) : null}
        </p>
      </div>
    </div>
  );
}
