"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="uv-btn-secondary h-9 px-4 text-sm"
    >
      <Printer className="size-4" aria-hidden /> {label}
    </button>
  );
}
