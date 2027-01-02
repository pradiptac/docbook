"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportClientError } from "@/lib/report-client-error";

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    // With a digest it came from the server, which has noted it already.
    if (!error.digest) reportClientError(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col justify-center gap-4 px-6 py-16">
      <p className="uv-label">Something went wrong</p>
      <h1 className="font-heading text-3xl font-semibold tracking-tight">
        We couldn&apos;t load this page
      </h1>
      <p className="text-muted-foreground">
        This is usually temporary. Please try again — your bookings and records
        are safe.
      </p>
      {error.digest ? (
        <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="uv-btn-primary h-10"
          onClick={() => retry()}
        >
          Try again
        </button>
        <Link href="/" className="uv-btn-ghost h-10">
          Home
        </Link>
      </div>
    </main>
  );
}
