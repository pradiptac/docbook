import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";
import { ScalarReference } from "./scalar-reference";

export const metadata: Metadata = {
  title: "API docs",
  description: "Docbook REST API reference for partner apps: doctors, clinics, slots and bookings.",
  alternates: { canonical: "/api-docs" },
  openGraph: { title: "API docs", url: "/api-docs", type: "website" },
};

export default function ApiDocsPage() {
  return (
    <PageShell>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            API reference
          </h1>
          <p className="text-sm text-muted-foreground">
            OpenAPI 3.1 generated from{" "}
            <code className="text-xs">@docbook/validation</code> Zod schemas.
            Raw document:{" "}
            <a href="/api/v1/openapi" className="underline underline-offset-2">
              /api/v1/openapi
            </a>
          </p>
        </div>
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <ScalarReference url="/api/v1/openapi" />
        </div>
      </div>
    </PageShell>
  );
}
