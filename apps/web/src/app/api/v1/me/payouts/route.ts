import { listOwnPayouts } from "@/lib/payout-routes";

/** The signed-in doctor's payouts, payout account and payout schedule. */
export async function GET() {
  return listOwnPayouts("doctor");
}
