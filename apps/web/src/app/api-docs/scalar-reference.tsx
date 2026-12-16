"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    Scalar?: {
      createApiReference: (
        selector: string,
        config: Record<string, unknown>,
      ) => void;
    };
  }
}

export function ScalarReference({ url }: { url: string }) {
  const mounted = useRef(false);

  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;

    const existing = document.querySelector(
      'script[data-docbook-scalar="1"]',
    );
    const start = () => {
      if (!window.Scalar) return;
      window.Scalar.createApiReference("#api-reference", {
        url,
        theme: "default",
        layout: "modern",
      });
    };

    if (window.Scalar) {
      start();
      return;
    }

    if (!existing) {
      const script = document.createElement("script");
      script.src =
        "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.25.116";
      script.async = true;
      script.dataset.docbookScalar = "1";
      script.onload = start;
      document.body.appendChild(script);
    } else {
      existing.addEventListener("load", start);
    }
  }, [url]);

  return <div id="api-reference" className="min-h-[70vh]" />;
}
