import { ownPayoutStatement } from "@/lib/payout-routes";

/** The signed-in doctor's payout statement as CSV. */
export async function GET() {
  return ownPayoutStatement("doctor");
}
