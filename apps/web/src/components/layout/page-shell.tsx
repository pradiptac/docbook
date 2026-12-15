import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";

export function PageShell({
  children,
  showHeader = true,
  width = "md",
}: {
  children: ReactNode;
  showHeader?: boolean;
  width?: "sm" | "md" | "lg" | "xl";
}) {
  const max =
    width === "sm"
      ? "max-w-md"
      : width === "xl"
        ? "max-w-6xl"
        : width === "lg"
          ? "max-w-3xl"
          : "max-w-2xl";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {showHeader ? <SiteHeader compact /> : null}
      <main
        className={`mx-auto flex w-full ${max} flex-1 flex-col gap-6 px-6 py-12 sm:py-16`}
      >
        {children}
      </main>
    </div>
  );
}
