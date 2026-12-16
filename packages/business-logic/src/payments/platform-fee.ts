/**
 * Marketplace take-rate (D-052).
 * PLATFORM_FEE_BPS=500 → 5% of appointment fee added as platform line /
 * stored on payment.platformFeePaise.
 */
export function getPlatformFeeBps(): number {
  const raw = process.env.PLATFORM_FEE_BPS?.trim();
  if (!raw) return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.floor(n), 5000);
}

export function computePlatformFeePaise(grossFeePaise: number): number {
  const bps = getPlatformFeeBps();
  if (bps <= 0 || grossFeePaise <= 0) return 0;
  return Math.round((grossFeePaise * bps) / 10_000);
}

export function splitAppointmentAmount(feePaise: number): {
  doctorPaise: number;
  platformFeePaise: number;
  totalPaise: number;
} {
  const platformFeePaise = computePlatformFeePaise(feePaise);
  return {
    doctorPaise: feePaise,
    platformFeePaise,
    totalPaise: feePaise + platformFeePaise,
  };
}
