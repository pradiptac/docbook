import { prisma } from "@docbook/database";
import {
  sendTourismQuote,
  withdrawTourismQuote,
} from "@docbook/business-logic";
import {
  tourismQuoteSchema,
  tourismQuoteWithdrawSchema,
} from "@docbook/validation";
import { tourismBody, tourismRoute } from "@/lib/tourism-route";

type Ctx = { params: Promise<{ id: string }> };

/** Send a quote or replace your own: totalPaise, dateFrom, dateTo, validUntil, included, notIncluded, cancellation, replaces (id of the quote on the screen, or null). */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      sendTourismQuote(
        prisma,
        userId,
        id,
        await tourismBody(request, tourismQuoteSchema),
      ),
    { inPerson: true, limit: { key: "quote", perHour: 60 } },
  );
}

/** Take the quote back (body: quoteId). The request stays open. */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return tourismRoute(
    async (userId) =>
      withdrawTourismQuote(
        prisma,
        userId,
        id,
        (await tourismBody(request, tourismQuoteWithdrawSchema)).quoteId,
      ),
    { inPerson: true, limit: { key: "quote", perHour: 60 } },
  );
}
