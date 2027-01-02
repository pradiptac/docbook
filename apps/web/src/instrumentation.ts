import type { Instrumentation } from "next";

/**
 * Runs once when the web server starts, before it answers requests: reads the
 * payment, email and SMS keys saved in Settings, which much of the code asks
 * for synchronously. Never stops the server: if the database is not there yet
 * those services stay unavailable until the next try.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const [{ prisma }, { startIntegrationKeys }] = await Promise.all([
      import("@docbook/database"),
      import("@docbook/business-logic"),
    ]);
    await startIntegrationKeys(prisma);
  } catch {
    console.error("[docbook:web] saved integration keys were not loaded at start");
  }
  // Alerts for Super Admins; `next dev` has nobody to tell.
  if (process.env.NODE_ENV !== "production") return;
  const [{ prisma }, { startSiteWatch }] = await Promise.all([import("@docbook/database"), import("@docbook/business-logic")]);
  startSiteWatch(prisma, "web");
}

/** Every error a page, an action or an API route did not handle itself: counted in Admin > Errors. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ prisma }, { reportError }] = await Promise.all([import("@docbook/database"), import("@docbook/business-logic")]);
  reportError(prisma, { source: "web", place: `${request.method} ${context.routePath || request.path}`, error });
};
