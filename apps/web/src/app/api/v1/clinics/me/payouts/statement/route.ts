import { ownPayoutStatement } from "@/lib/payout-routes";

/** The signed-in clinic owner's payout statement as CSV. */
export async function GET() {
  return ownPayoutStatement("clinic");
}
