import { listOwnPayouts } from "@/lib/payout-routes";

/** The signed-in clinic owner's payouts, payout account and payout schedule. */
export async function GET() {
  return listOwnPayouts("clinic");
}
