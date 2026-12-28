import { describe, expect, it } from "vitest";
import type * as Client from "@docbook/api-client";
import type * as Server from "@docbook/business-logic";

/*
 * The app reads the tourism answers through hand-written types in
 * @docbook/api-client. The type checker fails here when the server's own types
 * no longer fit them.
 */
type Fits<S extends C, C> = [S, C];

export type Checks = [
  Fits<Server.TourismMyCase, Client.TourismMyCase>,
  Fits<Awaited<ReturnType<typeof Server.getTourismCase>>, Client.TourismCase>,
  Fits<Server.TourismRequestDto, Client.TourismRequest>,
  Fits<Server.TourismLinkedBooking, Client.TourismLinkedBooking>,
  Fits<Server.TourismPartnerRequestDto, Client.TourismPartnerRequest>,
  Fits<
    Server.TourismConsentWithOpenings,
    Client.TourismConsent & { openings: Client.TourismOpening[] }
  >,
  Fits<Server.TourismPlanEntry, Client.TourismPlanEntry>,
  Fits<Server.TourismProviderRequestDto, Client.TourismProviderRequest>,
  Fits<
    Awaited<ReturnType<typeof Server.listTourismRecordsForDoctor>>[number],
    Client.TourismSharedWithMe
  >,
  Fits<
    Awaited<ReturnType<typeof Server.listMyTourismInvitations>>[number],
    Client.TourismInvitation
  >,
  Fits<Server.TourismPartnerDeskRequestDto, Client.TourismDeskRequest>,
  Fits<Server.TourismPartnerPastDto, Client.TourismDeskPast>,
];

describe("tourism answers in the app", () => {
  it("fit the types of the API client", () => {
    // Checked by tsc; nothing to run.
    expect(true).toBe(true);
  });
});
