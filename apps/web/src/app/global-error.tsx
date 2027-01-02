"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

export default function GlobalError({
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
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f3faf9",
          color: "#173b3f",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif",
        }}
      >
        <main
          style={{
            maxWidth: 440,
            padding: "2rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          <p style={{ margin: 0, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "#2f8f8a" }}>
            Something went wrong
          </p>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600 }}>
            We couldn&apos;t load the app
          </h1>
          <p style={{ margin: 0, color: "#4f6f72" }}>
            This is usually temporary. Please try again in a moment.
          </p>
          {error.digest ? (
            <p style={{ margin: 0, fontSize: 12, color: "#6b8a8c" }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 8,
              width: "fit-content",
              height: 40,
              padding: "0 1.25rem",
              border: 0,
              borderRadius: 999,
              background: "#2f8f8a",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
