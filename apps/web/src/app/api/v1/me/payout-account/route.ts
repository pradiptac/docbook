import { getOwnPayoutAccount, putOwnPayoutAccount } from "@/lib/payout-routes";

/** The signed-in doctor's payout account (account number: last 4 only). */
export async function GET() {
  return getOwnPayoutAccount("doctor");
}

export async function PUT(request: Request) {
  return putOwnPayoutAccount("doctor", request);
}
