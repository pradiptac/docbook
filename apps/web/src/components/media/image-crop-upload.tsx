"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Cropper, { type Area, type MediaSize } from "react-easy-crop";
import { Dialog } from "@base-ui/react/dialog";
import { RotateCcw, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";

export type CropAspectPreset = {
  id: string;
  label: string;
  /** null = free / unlocked */
  aspect: number | null;
};

const DEFAULT_PRESETS: CropAspectPreset[] = [
  { id: "free", label: "Free", aspect: null },
  { id: "1:1", label: "1:1", aspect: 1 },
  { id: "4:3", label: "4:3", aspect: 4 / 3 },
  { id: "16:9", label: "16:9", aspect: 16 / 9 },
  { id: "3:1", label: "3:1", aspect: 3 },
];

type Props = {
  label: string;
  description?: string;
  accept?: string;
  aspectPresets?: CropAspectPreset[];
  defaultAspectId?: string;
  /** Called with the cropped Blob after Apply. Parent uploads. */
  onCropped: (blob: Blob, fileName: string) => Promise<void> | void;
  disabled?: boolean;
  className?: string;
  /** Compact trigger used inside tiles. */
  triggerLabel?: string;
  /** Hide the built-in trigger (open it through `controlRef` instead). */
  hideTrigger?: boolean;
  /** Lets a parent open the file picker or start cropping a given file. */
  controlRef?: MutableRefObject<CropUploadControl | null>;
  /** Extra form fields shown under the cropper (e.g. alt text). */
  extraFields?: ReactNode;
  /** Primary button text. */
  applyLabel?: string;
  /** Called when the dialog closes without applying. */
  onCancel?: () => void;
};

export type CropUploadControl = {
  pick: () => void;
  openFile: (file: File) => void;
};

async function canvasCrop(
  imageSrc: string,
  crop: Area,
  rotation: number,
): Promise<Blob> {
  const image = await loadImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  const rotRad = (rotation * Math.PI) / 180;
  const { width: bBoxWidth, height: bBoxHeight } = rotatedSize(
    image.width,
    image.height,
    rotRad,
  );

  canvas.width = bBoxWidth;
  canvas.height = bBoxHeight;

  ctx.translate(bBoxWidth / 2, bBoxHeight / 2);
  ctx.rotate(rotRad);
  ctx.translate(-image.width / 2, -image.height / 2);
  ctx.drawImage(image, 0, 0);

  const data = ctx.getImageData(crop.x, crop.y, crop.width, crop.height);
  canvas.width = crop.width;
  canvas.height = crop.height;
  ctx.putImageData(data, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Failed to encode crop."));
        else resolve(blob);
      },
      "image/png",
      0.92,
    );
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener("load", () => resolve(img));
    img.addEventListener("error", () => reject(new Error("Image load failed.")));
    img.crossOrigin = "anonymous";
    img.src = src;
  });
}

function rotatedSize(width: number, height: number, rotationRad: number) {
  return {
    width:
      Math.abs(Math.cos(rotationRad) * width) +
      Math.abs(Math.sin(rotationRad) * height),
    height:
      Math.abs(Math.sin(rotationRad) * width) +
      Math.abs(Math.cos(rotationRad) * height),
  };
}

export function ImageCropUpload({
  label,
  description,
  accept = "image/png,image/jpeg,image/webp",
  aspectPresets = DEFAULT_PRESETS,
  defaultAspectId = "1:1",
  onCropped,
  disabled,
  className,
  triggerLabel = "Upload",
  hideTrigger = false,
  controlRef,
  extraFields,
  applyLabel = "Apply & upload",
  onCancel,
}: Props) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState("image.png");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [aspectId, setAspectId] = useState(defaultAspectId);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const aspect =
    aspectPresets.find((p) => p.id === aspectId)?.aspect ??
    aspectPresets[0]?.aspect ??
    1;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    return () => {
      if (imageSrc) URL.revokeObjectURL(imageSrc);
    };
  }, [imageSrc]);

  const resetTransforms = useCallback(() => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setAspectId(defaultAspectId);
    setError(null);
  }, [defaultAspectId]);

  function close() {
    setOpen(false);
    setPending(false);
    setError(null);
    if (imageSrc) URL.revokeObjectURL(imageSrc);
    setImageSrc(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function openFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Choose a PNG, JPEG or WebP image.");
      return;
    }
    setImageSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setFileName(file.name || "image.png");
    resetTransforms();
    setOpen(true);
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    openFile(file);
  }

  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      pick: () => inputRef.current?.click(),
      openFile,
    };
    return () => {
      controlRef.current = null;
    };
  });

  async function apply() {
    if (!imageSrc || !croppedArea) return;
    setPending(true);
    setError(null);
    try {
      const blob = await canvasCrop(imageSrc, croppedArea, rotation);
      await onCropped(blob, fileName.replace(/\.[^.]+$/, "") + ".png");
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Crop failed.");
      setPending(false);
    }
  }

  const modal =
    mounted && open && imageSrc
      ? createPortal(
          <Dialog.Root
            open={open}
            onOpenChange={(next) => {
              if (!next) {
                close();
                onCancel?.();
              } else setOpen(true);
            }}
          >
            <Dialog.Portal>
              <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-[60] bg-black/40" />
              <Dialog.Viewport className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center p-4">
                <Dialog.Popup
                  aria-labelledby={titleId}
                  className="db-modal-panel pointer-events-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-[16px] border border-border bg-background p-5 shadow-high outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Dialog.Title
                        id={titleId}
                        className="font-heading text-lg font-semibold"
                      >
                        Crop {label}
                      </Dialog.Title>
                      {description ? (
                        <Dialog.Description className="text-sm text-muted-foreground">
                          {description}
                        </Dialog.Description>
                      ) : (
                        <Dialog.Description className="sr-only">
                          Adjust zoom, rotation, and crop area, then apply.
                        </Dialog.Description>
                      )}
                    </div>
                    <Dialog.Close
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[10px] text-sm text-muted-foreground hover:bg-foreground/[.04]"
                      aria-label="Cancel crop"
                    >
                      Cancel
                    </Dialog.Close>
                  </div>

                  <div className="relative h-64 w-full overflow-hidden rounded-[12px] bg-black/90 sm:h-80">
                    <Cropper
                      image={imageSrc}
                      crop={crop}
                      zoom={zoom}
                      rotation={rotation}
                      aspect={aspect ?? undefined}
                      onCropChange={setCrop}
                      onZoomChange={setZoom}
                      onRotationChange={setRotation}
                      onCropComplete={(_area, pixels) => setCroppedArea(pixels)}
                      onMediaLoaded={(_media: MediaSize) => {
                        /* keep defaults */
                      }}
                      objectFit="contain"
                      showGrid
                    />
                  </div>

                  <div className="flex flex-col gap-3">
                    <div
                      role="group"
                      aria-label="Aspect ratio"
                      className="flex flex-wrap gap-2"
                    >
                      {aspectPresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className={cn(
                            "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[10px] border px-3 text-sm",
                            aspectId === preset.id
                              ? "border-foreground bg-foreground/[.06] font-medium"
                              : "border-border text-muted-foreground hover:bg-foreground/[.04]",
                          )}
                          aria-pressed={aspectId === preset.id}
                          onClick={() => setAspectId(preset.id)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <label className="flex items-center gap-3 text-sm">
                      <ZoomOut aria-hidden className="size-4 shrink-0" />
                      <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="min-h-11 w-full"
                        aria-label="Zoom"
                      />
                      <ZoomIn aria-hidden className="size-4 shrink-0" />
                    </label>

                    <label className="flex items-center gap-3 text-sm">
                      <span className="w-16 shrink-0 text-muted-foreground">
                        Rotate
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={1}
                        value={rotation}
                        onChange={(e) => setRotation(Number(e.target.value))}
                        className="min-h-11 w-full"
                        aria-label="Rotation"
                      />
                      <span className="w-10 tabular-nums text-muted-foreground">
                        {rotation}°
                      </span>
                    </label>
                  </div>

                  {error ? (
                    <p className="text-sm text-destructive" role="alert">
                      {error}
                    </p>
                  ) : null}

                  {extraFields}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-border px-3 text-sm hover:bg-foreground/[.04]"
                      onClick={resetTransforms}
                      disabled={pending}
                    >
                      <RotateCcw aria-hidden className="size-4" />
                      Reset
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center rounded-[10px] border border-border px-3 text-sm hover:bg-foreground/[.04]"
                      onClick={() => {
                        close();
                        onCancel?.();
                      }}
                      disabled={pending}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="uv-btn-primary inline-flex min-h-11 items-center px-4 text-sm disabled:opacity-50"
                      onClick={() => void apply()}
                      disabled={pending || !croppedArea}
                    >
                      {pending ? "Uploading…" : applyLabel}
                    </button>
                  </div>
                </Dialog.Popup>
              </Dialog.Viewport>
            </Dialog.Portal>
          </Dialog.Root>,
          document.body,
        )
      : null;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={onFileChange}
        aria-label={`Choose ${label} image`}
      />
      {hideTrigger ? null : (
        <button
          type="button"
          disabled={disabled}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-border px-3 text-sm font-medium hover:bg-foreground/[.04] disabled:opacity-50"
          onClick={() => inputRef.current?.click()}
        >
          <Upload aria-hidden className="size-4" />
          {triggerLabel}
        </button>
      )}
      {modal}
    </div>
  );
}
