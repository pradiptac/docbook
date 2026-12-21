import { getOwnPayoutAccount, putOwnPayoutAccount } from "@/lib/payout-routes";

/** The signed-in clinic owner's payout account (account number: last 4 only). */
export async function GET() {
  return getOwnPayoutAccount("clinic");
}

export async function PUT(request: Request) {
  return putOwnPayoutAccount("clinic", request);
}
