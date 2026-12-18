"use client";

import { useEffect, useId, useState } from "react";

declare global {
  interface Window {
    Scalar?: {
      createApiReference: (
        elementOrSelector: string | HTMLElement,
        config: Record<string, unknown>,
      ) => { destroy?: () => void } | void;
    };
  }
}

// Pinned: 1.25.x standalone auto-mounts and does not expose
// window.Scalar.createApiReference, which this component calls.
const SCALAR_SRC =
  "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.89.0/dist/browser/standalone.js";

function loadScalarScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.Scalar?.createApiReference) return Promise.resolve();

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-docbook-scalar="1"]',
  );
  if (existing) {
    return new Promise((resolve, reject) => {
      if (window.Scalar?.createApiReference) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load API docs script.")),
        { once: true },
      );
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCALAR_SRC;
    script.async = true;
    script.dataset.docbookScalar = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load API docs script."));
    document.body.appendChild(script);
  });
}

export function ScalarReference({ url }: { url: string }) {
  const reactId = useId();
  const elementId = `api-reference-${reactId.replace(/:/g, "")}`;
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | undefined;

    void (async () => {
      try {
        await loadScalarScript();
        if (cancelled || !window.Scalar?.createApiReference) {
          if (!cancelled) {
            setError("API reference library did not initialize.");
          }
          return;
        }
        const el = document.getElementById(elementId);
        if (!el) return;
        el.replaceChildren();
        const api = window.Scalar.createApiReference(el, {
          url,
          theme: "default",
          layout: "modern",
        });
        destroy = api && typeof api === "object" ? api.destroy : undefined;
        if (!cancelled) setReady(true);
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Could not load API reference.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [url, elementId]);

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}{" "}
          <a className="underline underline-offset-2" href={url}>
            Open raw OpenAPI
          </a>
        </p>
      ) : null}
      {!ready && !error ? (
        <p className="text-sm text-muted-foreground">Loading API reference…</p>
      ) : null}
      <div id={elementId} className="min-h-[70vh]" />
    </div>
  );
}
