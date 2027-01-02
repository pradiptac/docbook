"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

/** A fault in our own scripts; browser extensions and injected code are not ours. */
const ours = (e: unknown) => typeof e === "object" && e !== null && String((e as Error).stack ?? "").includes("/_next/");

/** Button presses and background loads that break without an error page. */
export function ClientErrorListener() {
  useEffect(() => {
    const onError = (ev: ErrorEvent) => void (ours(ev.error) && reportClientError(ev.error));
    const onRejection = (ev: PromiseRejectionEvent) => void (ours(ev.reason) && reportClientError(ev.reason));
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
