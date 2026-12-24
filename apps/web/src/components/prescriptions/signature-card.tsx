"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, FileText, PenLine, Trash2, Upload } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ENDPOINT = "/api/v1/doctors/me/signature";

/** Doctor's signature for prescriptions: upload a photo or draw it. */
export function SignatureCard({ hasSignature }: { hasSignature: boolean }) {
  const [has, setHas] = useState(hasSignature);
  const [stamp, setStamp] = useState(() => Date.now());
  const [mode, setMode] = useState<"view" | "draw">(
    hasSignature ? "view" : "draw",
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [inked, setInked] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c || mode !== "draw") return;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.clientWidth * ratio;
    c.height = c.clientHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1e2a4a";
    setInked(false);
  }, [mode]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  async function upload(blob: Blob) {
    setBusy(true);
    setMsg(null);
    const form = new FormData();
    form.append("file", blob, "signature.png");
    const res = await fetch(ENDPOINT, { method: "PUT", body: form }).catch(
      () => null,
    );
    setBusy(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as {
        message?: string;
      } | null;
      setMsg({
        ok: false,
        text: body?.message ?? "Could not save the signature.",
      });
      return;
    }
    setHas(true);
    setStamp(Date.now());
    setMode("view");
    setMsg({
      ok: true,
      text: "Signature saved. It prints on every prescription you sign from now on.",
    });
  }

  async function remove() {
    setBusy(true);
    await fetch(ENDPOINT, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    setHas(false);
    setMode("draw");
    setMsg({
      ok: true,
      text: "Signature removed. New prescriptions print your name without it.",
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
          <PenLine className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">Signature on prescriptions</h2>
          <p className="text-sm text-muted-foreground">
            Printed above your name and registration number on every
            prescription you sign. Draw it here, or upload a photo of your
            signature on plain white paper.
          </p>
        </div>
      </div>

      {mode === "view" && has ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${ENDPOINT}?v=${stamp}`}
            alt="Your signature"
            className="h-16 w-auto max-w-[260px] object-contain"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <canvas
            ref={canvas}
            aria-label="Draw your signature"
            className="h-40 w-full max-w-xl touch-none rounded-xl border border-dashed border-input bg-white"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drawing.current = true;
              const ctx = e.currentTarget.getContext("2d")!;
              const p = point(e);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const ctx = e.currentTarget.getContext("2d")!;
              const p = point(e);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
              if (!inked) setInked(true);
            }}
            onPointerUp={() => {
              drawing.current = false;
            }}
          />
          <p className="text-xs text-muted-foreground">
            Sign inside the box with your finger, a stylus or the mouse.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {mode === "draw" ? (
          <>
            <button
              type="button"
              className={buttonVariants({ variant: "brand" })}
              disabled={busy || !inked}
              onClick={() =>
                canvas.current?.toBlob((b) => b && void upload(b), "image/png")
              }
            >
              {busy ? "Saving…" : "Save signature"}
            </button>
            <button
              type="button"
              className={buttonVariants({ variant: "secondary" })}
              disabled={!inked}
              onClick={() => {
                const c = canvas.current!;
                c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
                setInked(false);
              }}
            >
              <Eraser className="size-4" aria-hidden /> Clear
            </button>
            {has ? (
              <button
                type="button"
                className={buttonVariants({ variant: "ghost" })}
                onClick={() => setMode("view")}
              >
                Cancel
              </button>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className={buttonVariants({ variant: "secondary" })}
            onClick={() => setMode("draw")}
          >
            <PenLine className="size-4" aria-hidden /> Draw again
          </button>
        )}
        <label
          className={cn(
            buttonVariants({ variant: "secondary" }),
            "cursor-pointer",
          )}
        >
          <Upload className="size-4" aria-hidden /> Upload photo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
        </label>
        {has ? (
          <button
            type="button"
            className={buttonVariants({ variant: "ghost" })}
            disabled={busy}
            onClick={() => void remove()}
          >
            <Trash2 className="size-4" aria-hidden /> Remove
          </button>
        ) : null}
        <a
          href="/api/v1/doctors/me/rx-sample"
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ variant: "ghost" }), "text-hue-teal")}
        >
          <FileText className="size-4" aria-hidden /> Preview a sample
          prescription
        </a>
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
