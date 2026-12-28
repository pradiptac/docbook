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
}
