let left = 5;

/** Tells the server about a fault in the browser. At most five per page load; sends no query and nothing about the person. */
export function reportClientError(error: unknown): void {
  if (left <= 0 || process.env.NODE_ENV !== "production") return;
  const e = error as { name?: string; message?: string; stack?: string } | null | undefined;
  if (!e || typeof e !== "object" || !e.message) return;
  left -= 1;
  void fetch("/api/v1/client-errors", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: String(e.name ?? "Error").slice(0, 80),
      message: String(e.message).slice(0, 500),
      stack: String(e.stack ?? "").slice(0, 4000),
      path: window.location.pathname.slice(0, 300),
    }),
  }).catch(() => undefined);
}
