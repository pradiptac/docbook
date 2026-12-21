"use client";

import { Printer } from "lucide-react";

/** "Print" button for print-friendly pages; hidden on paper. */
export function PrintButton({ label = "Print", className = "uv-btn-primary h-9 text-sm" }: { label?: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={`print:hidden ${className}`}>
      <Printer className="size-4" aria-hidden />
      {label}
    </button>
  );
}
