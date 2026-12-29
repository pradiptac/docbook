import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { prisma as db, type TourismPartnerType } from "@docbook/database";
import {
  addTourismPartnerDocument,
  addTourismPlanItem,
  answerTourismInvite,
  answerTourismPartnerApproval,
  answerTourismPartnerQuestion,
  askTourismPatientAsPartner,
  assignTourismCoordinator,
  changeTourismCaseStatus,
  createTourismCase,
  createTourismPartnerRequest,
  decideTourismPartner,
  decideTourismQuote,
  declineTourismPartnerRequest,
  deleteTourismPartner,
  getMyTourismPartner,
  getTourismCase,
  getTourismPartnerStatus,
  getTourismPlan,
  inviteTourismMember,
  listTourismPartnerRequests,
  listTourismPartnersForReview,
  listTourismRequestsForPartner,
  readTourismPartnerDocument,
  removeTourismPartnerDocument,
  removeTourismPlanItem,
  saveTourismPartner,
  searchTourismPartners,
  sendTourismQuote,
  setTourismMemberAccess,
  shareTourismPhone,
  submitTourismPartner,
  takeBackTourismPartner,
  takeBackTourismPartnerRequest,
  TOURISM_PARTNER_MAX_DOCUMENTS,
  TOURISM_PARTNER_TEXT_VERSION,
  TOURISM_PHONE_TEXT_VERSION,
  updateTourismPlanItem,
  updateTourismProgress,
  withdrawTourismPartnerRequest,
  withdrawTourismQuote,
  type TourismPartnerInput,
  type TourismPartnerRequestInput,
  type TourismPlanItemInput,
  type TourismStatus,
} from ".";
import { AuthorizationError } from "../authz/permissions";
import { istDateString } from "../engagement/dates";
import {
  processErasureRequest,
  processExportRequest,
  requestDataErasure,
  requestDataExport,
} from "../privacy/service";
import { getObjectStore } from "../storage/object-store";
import { testPdf } from "../storage/test-pdf";

/* This file's own switch and types: the real settings are never touched. */
const state = vi.hoisted(() => ({
  on: true,
  types: null as string[] | null,
}));
vi.mock("./config", async (original) => {
  const real = await original<{ TOURISM_PARTNER_TYPES: readonly string[] }>();
  return {
    ...real,
    getTourismConfig: async () => ({ enabled: state.on }),
    getTourismPartnerTypes: async () =>
      state.types ?? [...real.TOURISM_PARTNER_TYPES],
    assertTourismOn: async () => {
      if (!state.on)
        throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
    },
  };
});

/* Travel partners on the real database. Everything made here carries this
 * prefix and is removed. */
const run = `tp${Date.now().toString(36)}`;
/** Health words and names. Nothing a partner or a travel-only helper gets may have them. */
const HEALTH = "Qwzliver";
const HOSPITAL = `Zyxward ${run}`;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const PDF = testPdf();

const userIds: string[] = [];
let patient = "";
let admin = "";
let coordinator = "";
let helper = "";
let doctorUser = "";
let doctorProfileId = "";
let hotel = { user: "", id: "" };
let driver = { user: "", id: "" };
const helperPhone = `+91${6_000_000_000 + Math.floor(Math.random() * 3_000_000_000)}`;
const PHONE = "+971501234567";

async function mkUser(label: string, extra: object = {}) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  await db.user.create({
    data: {
      id,
      name: `${run} ${label}`,
      email: `${id}@example.com`.toLowerCase(),
      ...extra,
    },
  });
  userIds.push(id);
  return id;
}

const business = (
  extra: Partial<TourismPartnerInput> = {},
): TourismPartnerInput => ({
  type: "HOTEL",
  businessName: `${run} Rooms`,
  contactName: "Meena",
  phone: "+91 98765 43210",
  email: "rooms@example.com",
  cities: ["Chennai"],
  languages: ["en", "ta"],
  about: "Clean rooms",
  registration: "REG-1",
  ...extra,
});

async function mkPartner(
  label: string,
  type: TourismPartnerType,
  user?: string,
) {
  const owner = user ?? (await mkUser(label));
  await saveTourismPartner(
    db,
    owner,
    business({ type, businessName: `${run} ${label}` }),
  );
  await addTourismPartnerDocument(db, owner, {
    kind: "registration",
    fileName: "proof.pdf",
    body: PDF,
  });
  await submitTourismPartner(db, owner);
  const { id } = await db.tourismPartner.findUniqueOrThrow({
    where: { ownerUserId: owner },
  });
  await decideTourismPartner(db, admin, id, {
    answer: "approve",
    submissions: 1,
  });
  return { user: owner, id };
}

async function mkCase(
  status: TourismStatus = "PROVIDER_MATCHING",
  patientUserId = patient,
) {
  await db.tourismCase.updateMany({
    where: { patientUserId, status: { notIn: ["CLOSED", "CANCELLED"] } },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  const c = await createTourismCase(db, patientUserId, {
    treatmentInterest: `${HEALTH} transplant`,
    destinationCity: "Chennai",
    summary: `${HEALTH} since spring`,
    accessibilityNeeds: "Wheelchair",
    contactPhone: PHONE,
    contactEmail: `${run}@example.com`,
  });
  await assignTourismCoordinator(db, admin, c.id, coordinator);
  await db.tourismCase.update({ where: { id: c.id }, data: { status } });
  return c;
}

const input = (
  partnerId = hotel.id,
  extra: Partial<TourismPartnerRequestInput> = {},
): TourismPartnerRequestInput => ({
  partnerId,
  city: "Chennai",
  dateFrom: istDateString(new Date(), 10),
  dateTo: istDateString(new Date(), 20),
  travellers: 2,
  language: "ta",
  message: "Quiet room near the city centre",
  idempotencyKey: randomUUID(),
  ...extra,
});
const yes = (needs: string | null = null) => ({
  send: true as const,
  needs,
  textVersion: TOURISM_PARTNER_TEXT_VERSION,
  textLanguage: "en",
});
const phoneYes = () => ({
  share: true as const,
  phone: PHONE,
  textVersion: TOURISM_PHONE_TEXT_VERSION,
  textLanguage: "en",
});
const quote = (extra: object = {}) => ({
  totalPaise: 12_345_67,
  dateFrom: istDateString(new Date(), 10),
  dateTo: istDateString(new Date(), 20),
  validUntil: istDateString(new Date(), 5),
  included: "Breakfast",
  notIncluded: "Laundry",
  cancellation: "Free until 2 days before",
  replaces: null as string | null,
  ...extra,
});
const quoteOf = async (requestId: string) =>
  (
    await db.tourismPartnerQuote.findFirstOrThrow({
      where: { requestId, endedAt: null },
    })
  ).id;

/** Written and sent, and further when asked. */
async function sent(
  caseId: string,
  options: {
    partner?: { user: string; id: string };
    quote?: boolean;
    choose?: boolean;
    phone?: boolean;
    who?: string;
  } = {},
) {
  const partner = options.partner ?? hotel;
  const who = options.who ?? patient;
  const { id } = await createTourismPartnerRequest(
    db,
    coordinator,
    caseId,
    input(partner.id),
  );
  await answerTourismPartnerApproval(db, who, id, yes());
  if (options.quote || options.choose || options.phone)
    await sendTourismQuote(db, partner.user, id, quote());
  if (options.choose || options.phone)
    await decideTourismQuote(db, who, id, {
      answer: "choose",
      quoteId: await quoteOf(id),
    });
  if (options.phone) await shareTourismPhone(db, who, id, phoneYes());
  return id;
}
const row = (id: string) =>
  db.tourismPartnerRequest.findUniqueOrThrow({ where: { id } });
const hasRole = async (userId: string) =>
  (await db.userRole.count({
    where: { userId, role: "TOURISM_PARTNER" },
  })) === 1;

const code = (work: Promise<unknown>) =>
  work.then(
    () => "ok",
    (e: { status?: number; code?: string }) =>
      e.code ? `${e.status} ${e.code}` : Promise.reject(e),
  );
const seen = async (userId: string, id: string) =>
  (await listTourismRequestsForPartner(db, userId)).requests.find(
    (r) => r.id === id,
  );

/** Every answer of a partner on one request: the same not-found. */
async function expectNoAnswers(userId: string, id: string) {
  expect(
    await Promise.all([
      code(sendTourismQuote(db, userId, id, quote())),
      code(withdrawTourismQuote(db, userId, id, "x")),
      code(askTourismPatientAsPartner(db, userId, id, "When?")),
      code(declineTourismPartnerRequest(db, userId, id)),
      code(
        updateTourismProgress(db, userId, id, {
          from: null,
          to: "CONFIRMED",
          bookingReference: "B1",
        }),
      ),
    ]),
  ).toEqual(Array(5).fill("404 NOT_FOUND"));
}
async function expectGone(userId: string, id: string) {
  expect(await seen(userId, id)).toBeUndefined();
  await expectNoAnswers(userId, id);
}

beforeAll(async () => {
  patient = await mkUser("patient");
  admin = await mkUser("admin", { roles: { create: { role: "SUPER_ADMIN" } } });
  coordinator = await mkUser("coordinator", {
    roles: { create: { role: "TOURISM_COORDINATOR" } },
  });
  helper = await mkUser("helper", {
    phone: helperPhone,
    phoneVerifiedAt: new Date(),
  });
  doctorUser = await mkUser("doctor");
  doctorProfileId = (
    await db.doctorProfile.create({
      data: {
        userId: doctorUser,
        slug: doctorUser,
        verificationStatus: "APPROVED",
        displayName: `Dr ${HOSPITAL}`,
        // A place with a verified doctor is on the list of cities.
        locations: {
          create: {
            name: "Rooms",
            addressLine1: "1 Test Road",
            city: "Chennai",
            state: "Tamil Nadu",
            pinCode: "600001",
          },
        },
      },
    })
  ).id;
  hotel = await mkPartner("Hotel", "HOTEL");
  driver = await mkPartner("Driver", "TRANSPORT");
});

beforeEach(() => {
  state.on = true;
  state.types = null;
});

afterAll(async () => {
  const mine = { in: userIds };
  const [cases, requests, partners, docs] = await Promise.all([
    db.tourismCase.findMany({
      where: { patientUserId: mine },
      select: { id: true },
    }),
    db.privacyRequest.findMany({
      where: { userId: mine },
      select: { id: true },
    }),
    db.tourismPartner.findMany({
      where: { ownerUserId: mine },
      select: { id: true },
    }),
    db.tourismPartnerDocument.findMany({
      where: { partner: { ownerUserId: mine } },
    }),
  ]);
  for (const d of docs) await getObjectStore().delete(d.objectKey);
  await db.auditLog.deleteMany({
    where: {
      OR: [
        {
          entityId: {
            in: [...cases, ...requests, ...partners].map((r) => r.id),
          },
        },
        { entityType: "tourism_partner", actorId: mine },
      ],
    },
  });
  await db.privacyRequest.deleteMany({ where: { userId: mine } });
  await db.appointment.deleteMany({ where: { patientUserId: mine } });
  await db.user.deleteMany({ where: { id: mine } });
  await db.$disconnect();
});

describe("applying", () => {
  it("goes from a draft with proof to a decision, and the role follows it", async () => {
    const user = await mkUser("applicant");
    expect(await getTourismPartnerStatus(db, user)).toBeNull();
    await saveTourismPartner(db, user, business());
    expect(await code(submitTourismPartner(db, user))).toMatch(/^400|^409/);
    await addTourismPartnerDocument(db, user, {
      kind: "licence",
      fileName: "a.png",
      body: PNG,
    });
    const { id } = (await getMyTourismPartner(db, user))!;
    const decide = (
      answer: "approve" | "refuse" | "suspend" | "reinstate",
      submissions = 1,
      reason?: string,
    ) =>
      code(
        decideTourismPartner(db, admin, id, { answer, submissions, reason }),
      );

    // A draft is nobody's to decide, and nobody's to see.
    expect(await decide("approve", 0)).toBe("409 INVALID_STATE");
    expect(
      JSON.stringify(
        await listTourismPartnersForReview(db, admin, "SUBMITTED"),
      ),
    ).not.toContain(id);
    await submitTourismPartner(db, user);
    expect(
      (await listTourismPartnersForReview(db, admin, "SUBMITTED")).partners.map(
        (p) => p.id,
      ),
    ).toContain(id);
    expect(await code(saveTourismPartner(db, user, business()))).toBe(
      "409 INVALID_STATE",
    );

    // Taken back and sent again: the reviewer's old screen no longer counts.
    await takeBackTourismPartner(db, user);
    await submitTourismPartner(db, user);
    expect(await decide("approve", 1)).toBe("409 INVALID_STATE");
    expect(await decide("refuse", 2)).toBe("400 VALIDATION_ERROR");
    expect(await decide("refuse", 2, "Blurred licence")).toBe("ok");
    expect(await getMyTourismPartner(db, user)).toMatchObject({
      status: "REFUSED",
      reason: "Blurred licence",
    });
    expect(await hasRole(user)).toBe(false);

    await submitTourismPartner(db, user);
    expect(await decide("approve", 3)).toBe("ok");
    expect(await hasRole(user)).toBe(true);
    expect(await decide("suspend", 3, "Complaints")).toBe("ok");
    expect(await hasRole(user)).toBe(false);
    expect(await decide("reinstate", 3)).toBe("ok");
    expect(await hasRole(user)).toBe(true);
    // What was checked stays; how to reach them can change.
    expect(
      await code(
        saveTourismPartner(db, user, business({ businessName: "Other" })),
      ),
    ).toBe("409 CHECKED_DETAILS");
    expect(
      await code(
        saveTourismPartner(db, user, business({ contactName: "Ravi" })),
      ),
    ).toBe("ok");

    const audit = await db.auditLog.findMany({
      where: { entityId: id },
      orderBy: { createdAt: "asc" },
    });
    const actions = audit.map((a) => a.action).join(" ");
    for (const a of ["refused", "approved", "suspended", "reinstated"])
      expect(actions).toContain(a);
    expect(JSON.stringify(audit)).not.toMatch(/Blurred|Complaints|Meena|Rooms/);
  });

  it("is reviewed by Super Admins only, and never by the owner", async () => {
    for (const who of [coordinator, patient, hotel.user]) {
      expect(
        await code(listTourismPartnersForReview(db, who, "APPROVED")),
      ).toBe("404 NOT_FOUND");
      expect(
        await code(
          decideTourismPartner(db, who, driver.id, {
            answer: "suspend",
            submissions: 1,
            reason: "x",
          }),
        ),
      ).toBe("404 NOT_FOUND");
    }
    expect(await code(saveTourismPartner(db, admin, business()))).toBe(
      "403 FORBIDDEN",
    );
    // Applied first, made an admin later.
    const user = await mkUser("later");
    await saveTourismPartner(db, user, business());
    await addTourismPartnerDocument(db, user, {
      kind: "other",
      fileName: "a.pdf",
      body: PDF,
    });
    await submitTourismPartner(db, user);
    await db.userRole.create({ data: { userId: user, role: "SUPER_ADMIN" } });
    const { id } = await db.tourismPartner.findUniqueOrThrow({
      where: { ownerUserId: user },
    });
    expect(
      await code(
        decideTourismPartner(db, user, id, {
          answer: "approve",
          submissions: 1,
        }),
      ),
    ).toBe("403 FORBIDDEN");
  });

  it("takes only the open kinds, and one business a person", async () => {
    state.types = ["TRANSPORT"];
    const user = await mkUser("kinds");
    expect(await code(saveTourismPartner(db, user, business()))).toMatch(
      /TYPE_CLOSED$/,
    );
    expect(
      await code(saveTourismPartner(db, user, business({ type: "TRANSPORT" }))),
    ).toBe("ok");
    await saveTourismPartner(
      db,
      user,
      business({ type: "TRANSPORT", contactName: "Two" }),
    );
    expect(
      await db.tourismPartner.count({ where: { ownerUserId: user } }),
    ).toBe(1);
    // Approved partners of a closed kind keep working.
    expect(
      (await listTourismRequestsForPartner(db, hotel.user)).businessName,
    ).toContain("Hotel");
  });

  it("has one winner when it is taken back and approved, or sent twice, at once", async () => {
    for (let i = 0; i < 4; i++) {
      const user = await mkUser(`race${i}`);
      await saveTourismPartner(db, user, business());
      await addTourismPartnerDocument(db, user, {
        kind: "other",
        fileName: "a.pdf",
        body: PDF,
      });
      const twice = await Promise.all([
        code(submitTourismPartner(db, user)),
        code(submitTourismPartner(db, user)),
      ]);
      expect(twice.sort()).toEqual(["409 INVALID_STATE", "ok"]);
      const { id } = await db.tourismPartner.findUniqueOrThrow({
        where: { ownerUserId: user },
      });
      const [back, approve] = await Promise.all([
        code(takeBackTourismPartner(db, user)),
        code(
          decideTourismPartner(db, admin, id, {
            answer: "approve",
            submissions: 1,
          }),
        ),
      ]);
      expect([back, approve].filter((x) => x === "ok")).toHaveLength(1);
      expect(await hasRole(user)).toBe(approve === "ok");
    }
  });
});

describe("proof documents", () => {
  it("are opened by the owner and Super Admins only, and each admin opening is recorded", async () => {
    const doc = await db.tourismPartnerDocument.findFirstOrThrow({
      where: { partnerId: hotel.id },
    });
    expect(
      (await readTourismPartnerDocument(db, hotel.user, doc.id)).body.equals(
        PDF,
      ),
    ).toBe(true);
    const opened = () =>
      db.auditLog.count({
        where: { entityId: hotel.id, action: { contains: "document_opened" } },
      });
    expect(await opened()).toBe(0);
    expect(await readTourismPartnerDocument(db, admin, doc.id)).toMatchObject({
      contentType: "application/pdf",
      fileName: "proof.pdf",
    });
    expect(await opened()).toBe(1);
    for (const who of [driver.user, coordinator, patient, doctorUser]) {
      expect(await code(readTourismPartnerDocument(db, who, doc.id))).toBe(
        "404 NOT_FOUND",
      );
    }
    state.on = false;
    for (const who of [hotel.user, admin])
      expect(await code(readTourismPartnerDocument(db, who, doc.id))).toBe(
        "404 NOT_FOUND",
      );
  });

  it("are checked by content, size and number, and stored under a name nobody can guess", async () => {
    const user = await mkUser("docs");
    const add = (body: Buffer, fileName = "x.pdf", kind = "other") =>
      code(addTourismPartnerDocument(db, user, { kind, fileName, body }));
    expect(await add(PDF)).toBe("404 NOT_FOUND");
    await saveTourismPartner(db, user, business());
    expect(
      await add(Buffer.from("<html><script>alert(1)</script>"), "proof.pdf"),
    ).toMatch(/^400/);
    expect(await add(Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]))).toBe(
      "413 FILE_TOO_LARGE",
    );
    expect(await add(PDF, "x.pdf", "passport")).toBe("400 VALIDATION_ERROR");
    const made = await Promise.all(
      Array.from({ length: TOURISM_PARTNER_MAX_DOCUMENTS + 2 }, () =>
        add(PDF, '../../a/b"\r\n.pdf'),
      ),
    );
    expect(made.filter((x) => x === "ok")).toHaveLength(
      TOURISM_PARTNER_MAX_DOCUMENTS,
    );
    const docs = await db.tourismPartnerDocument.findMany({
      where: { partner: { ownerUserId: user } },
    });
    for (const d of docs) {
      expect(d.fileName).toBe("....ab.pdf");
      expect(d.objectKey).toContain(`tourism-partners/${d.partnerId}`);
    }
    // Not another person's, and the file goes with the row.
    expect(
      await code(removeTourismPartnerDocument(db, hotel.user, docs[0]!.id)),
    ).toBe("404 NOT_FOUND");
    await removeTourismPartnerDocument(db, user, docs[0]!.id);
    await expect(getObjectStore().get(docs[0]!.objectKey)).rejects.toThrow();
    await deleteTourismPartner(db, user);
    for (const d of docs)
      await expect(getObjectStore().get(d.objectKey)).rejects.toThrow();
  });
});

describe("a request to a partner", () => {
  it("shows the partner exactly the text the patient approved", async () => {
    const c = await mkCase();
    const { id } = await createTourismPartnerRequest(
      db,
      coordinator,
      c.id,
      input(),
    );
    await expectGone(hotel.user, id);
    expect(
      await db.inAppNotification.count({
        where: { userId: hotel.user, href: "/partner/tourism" },
      }),
    ).toBe(0);

    // The patient alone, and for the words and needs on the screen.
    expect(
      await code(answerTourismPartnerApproval(db, coordinator, id, yes())),
    ).toBe("403 FORBIDDEN");
    expect(await code(answerTourismPartnerApproval(db, admin, id, yes()))).toBe(
      "403 FORBIDDEN",
    );
    expect(
      await code(answerTourismPartnerApproval(db, hotel.user, id, yes())),
    ).toBe("404 NOT_FOUND");
    expect(
      await code(
        answerTourismPartnerApproval(db, patient, id, {
          ...yes(),
          textVersion: "0",
        }),
      ),
    ).toBe("409 INVALID_STATE");
    expect(
      await code(
        answerTourismPartnerApproval(db, patient, id, yes("Something else")),
      ),
    ).toBe("409 INVALID_STATE");
    const shown = (await listTourismPartnerRequests(db, patient, c.id))[0]!;
    await answerTourismPartnerApproval(db, patient, id, yes("Wheelchair"));

    const got = (await seen(hotel.user, id))!;
    // The whole list. A new field here is a new thing a partner learns.
    expect(Object.keys(got).sort()).toEqual([
      "accessibilityNeeds",
      "bookingReference",
      "cannotReason",
      "city",
      "dateFrom",
      "dateTo",
      "id",
      "language",
      "message",
      "phone",
      "progress",
      "questions",
      "quote",
      "receivedAt",
      "reference",
      "service",
      "status",
      "travellers",
      "visibleUntil",
    ]);
    for (const key of [
      "reference",
      "service",
      "city",
      "dateFrom",
      "dateTo",
      "travellers",
      "language",
      "message",
    ] as const) {
      expect(got[key], key).toEqual(shown[key]);
    }
    expect(got).toMatchObject({
      accessibilityNeeds: "Wheelchair",
      phone: null,
      quote: null,
      status: "SENT",
      service: "HOTEL",
    });
    expect(got.reference).not.toBe(c.reference);
    // Without the tick, no needs.
    const second = await sent(c.id, { partner: driver });
    expect((await seen(driver.user, second))!.accessibilityNeeds).toBeNull();
    // Each their own.
    expect(await seen(driver.user, id)).toBeUndefined();
    await expectNoAnswers(driver.user, id);
  });

  it("carries no health words, names or contacts to a partner at any step", async () => {
    const c = await mkCase();
    await db.tourismCaseNote.create({
      data: { caseId: c.id, body: `${HEALTH} ${HOSPITAL}` } as never,
    });
    const visit = await db.appointment.create({
      data: {
        doctorProfileId,
        patientUserId: patient,
        startsAt: new Date(Date.now() + 9 * 86_400_000),
        endsAt: new Date(Date.now() + 9.02 * 86_400_000),
        status: "CONFIRMED",
        feelingNote: HEALTH,
        idempotencyKey: randomUUID(),
      },
    });
    await db.tourismBookingLink.create({
      data: { caseId: c.id, appointmentId: visit.id } as never,
    });
    const other = await sent(c.id, { partner: driver, quote: true });
    const id = await sent(c.id);
    const secrets = [
      HEALTH,
      HOSPITAL,
      c.reference,
      c.id,
      PHONE,
      `${run}@example.com`,
      `${run} patient`,
      `${run} coordinator`,
      patient,
      coordinator,
      doctorUser,
      "Driver",
      other,
    ];
    const look = async () => {
      const all = JSON.stringify([
        await listTourismRequestsForPartner(db, hotel.user),
        await getMyTourismPartner(db, hotel.user),
        await db.inAppNotification.findMany({ where: { userId: hotel.user } }),
      ]);
      for (const s of secrets) expect(all).not.toContain(s);
    };
    await look();
    await askTourismPatientAsPartner(db, hotel.user, id, "Late arrival?");
    const q = await db.tourismPartnerQuestion.findFirstOrThrow({
      where: { requestId: id },
    });
    await answerTourismPartnerQuestion(db, patient, id, {
      questionId: q.id,
      answer: "Yes, 11 pm",
    });
    await look();
    await sendTourismQuote(db, hotel.user, id, quote());
    await decideTourismQuote(db, patient, id, {
      answer: "choose",
      quoteId: await quoteOf(id),
    });
    await look();
    await updateTourismProgress(db, hotel.user, id, {
      from: null,
      to: "CONFIRMED",
      bookingReference: "R-7",
    });
    await changeTourismCaseStatus(db, coordinator, c.id, {
      to: "CANCELLED",
      closureReason: `${HEALTH} over`,
    });
    await look();
    // The case, plan and records stay closed to a partner.
    expect(
      await Promise.all([
        code(getTourismCase(db, hotel.user, c.id)),
        code(getTourismPlan(db, hotel.user, c.id)),
        code(listTourismPartnerRequests(db, hotel.user, c.id)),
        code(searchTourismPartners(db, hotel.user, c.id, { type: "HOTEL" })),
      ]),
    ).toEqual(Array(4).fill("404 NOT_FOUND"));
  });

  it("refuses a message that names the patient, the treatment, a contact or a provider", async () => {
    const c = await mkCase();
    const visit = await db.appointment.create({
      data: {
        doctorProfileId,
        patientUserId: patient,
        startsAt: new Date(Date.now() + 7 * 86_400_000),
        endsAt: new Date(Date.now() + 7.02 * 86_400_000),
        status: "CONFIRMED",
        idempotencyKey: randomUUID(),
      },
    });
    await db.tourismBookingLink.create({
      data: { caseId: c.id, appointmentId: visit.id } as never,
    });
    for (const message of [
      `Room for a ${HEALTH} Transplant`,
      `For ${run} patient`,
      `Case ${c.reference}`,
      "Call 0501234567",
      `Near ${HOSPITAL}`,
    ]) {
      expect(
        await code(
          createTourismPartnerRequest(
            db,
            coordinator,
            c.id,
            input(hotel.id, { message }),
          ),
        ),
        message,
      ).toBe("400 PRIVATE_DETAILS");
    }
  });

  it("is written by the case's own staff, to approved partners outside the case, once per form", async () => {
    const c = await mkCase();
    for (const who of [patient, hotel.user, doctorUser]) {
      expect(
        await code(createTourismPartnerRequest(db, who, c.id, input())),
        who,
      ).toMatch(/^40[34]/);
    }
    const hits = await searchTourismPartners(db, coordinator, c.id, {
      type: "HOTEL",
      city: "Chennai",
      language: "ta",
    });
    expect(hits.partners.map((p) => p.id)).toContain(hotel.id);
    expect(Object.keys(hits.partners[0]!).sort()).toEqual([
      "about",
      "cities",
      "id",
      "languages",
      "name",
      "type",
    ]);
    expect(
      (
        await searchTourismPartners(db, coordinator, c.id, {
          type: "HOTEL",
          language: "pa",
        })
      ).partners.map((p) => p.id),
    ).not.toContain(hotel.id);
    expect(
      await code(
        createTourismPartnerRequest(
          db,
          coordinator,
          c.id,
          input(hotel.id, { city: "Pune" }),
        ),
      ),
    ).toBe("400 VALIDATION_ERROR");

    const same = input();
    const made = await Promise.all(
      [1, 2, 3].map(() =>
        createTourismPartnerRequest(db, coordinator, c.id, same),
      ),
    );
    expect(new Set(made.map((m) => m.id)).size).toBe(1);
    expect(
      await code(createTourismPartnerRequest(db, coordinator, c.id, input())),
    ).toBe("409 ALREADY_ASKED");
    await withdrawTourismPartnerRequest(db, coordinator, made[0]!.id);
    expect((await row(made[0]!.id)).status).toBe("WITHDRAWN");
    const paused = await mkCase("TRIAGE");
    expect(
      await code(
        createTourismPartnerRequest(db, coordinator, paused.id, input()),
      ),
    ).toBe("409 INVALID_STATE");
  });

  it("keeps the coordinator, the patient and helpers of a case apart from its partners", async () => {
    // The patient runs a hotel too: not for their own trip.
    const both = await mkUser("both", {
      phone: `+91${6_000_000_000 + Math.floor(Math.random() * 3_000_000_000)}`,
      phoneVerifiedAt: new Date(),
    });
    const inn = await mkPartner("Inn", "HOTEL", both);
    const own = await mkCase("PROVIDER_MATCHING", both);
    expect(
      await code(
        createTourismPartnerRequest(db, coordinator, own.id, input(inn.id)),
      ),
    ).toBe("400 VALIDATION_ERROR");
    expect(
      (
        await searchTourismPartners(db, coordinator, own.id, { type: "HOTEL" })
      ).partners.map((p) => p.id),
    ).not.toContain(inn.id);

    // A partner on the case cannot become its coordinator, nor the other way round.
    await db.userRole.create({
      data: { userId: both, role: "TOURISM_COORDINATOR" },
    });
    const c = await mkCase();
    const id = await sent(c.id, { partner: inn });
    expect(
      await code(assignTourismCoordinator(db, admin, c.id, both)),
    ).not.toBe("ok");
    expect(await seen(both, id)).toBeDefined();
    const d = await mkCase();
    await assignTourismCoordinator(db, admin, d.id, both);
    expect(
      await code(createTourismPartnerRequest(db, both, d.id, input(inn.id))),
    ).toBe("400 VALIDATION_ERROR");
    expect(
      await code(createTourismPartnerRequest(db, admin, d.id, input(inn.id))),
    ).toBe("400 VALIDATION_ERROR");
    // Even when set behind the back of the rules, nothing opens.
    const forced = await sent((await mkCase()).id, { partner: inn });
    const { caseId } = await row(forced);
    await db.tourismCase.update({
      where: { id: caseId },
      data: { coordinatorUserId: both },
    });
    await expectGone(both, forced);
  });
});

describe("the end of access", () => {
  it("comes at once for every reason on its own", async () => {
    const reasons: Record<
      string,
      (id: string, caseId: string) => Promise<unknown>
    > = {
      "not approved": (_id) =>
        db.tourismPartner.update({
          where: { id: hotel.id },
          data: { status: "SUBMITTED" },
        }),
      "role taken": () =>
        db.userRole.deleteMany({
          where: { userId: hotel.user, role: "TOURISM_PARTNER" },
        }),
      "made an admin": () =>
        db.userRole.create({
          data: { userId: hotel.user, role: "SUPER_ADMIN" },
        }),
      "taken back": (id) => takeBackTourismPartnerRequest(db, patient, id),
      "time over": (id) =>
        db.tourismPartnerRequest.update({
          where: { id },
          data: { visibleUntil: new Date(Date.now() - 1000) },
        }),
      "case ended": (_id, caseId) =>
        db.tourismCase.update({
          where: { id: caseId },
          data: { status: "CLOSED", closedAt: new Date() },
        }),
    };
    for (const [reason, end] of Object.entries(reasons)) {
      const c = await mkCase();
      const id = await sent(c.id, { phone: true });
      expect((await seen(hotel.user, id))!.phone, reason).toBe(PHONE);
      await end(id, c.id);
      const work = await listTourismRequestsForPartner(db, hotel.user).then(
        (x) => x,
        () => ({ requests: [], past: [] }),
      );
      expect(work.requests, reason).toEqual([]);
      expect(JSON.stringify(work), reason).not.toContain(PHONE);
      expect(JSON.stringify(work), reason).not.toContain("Quiet room");
      await expectNoAnswers(hotel.user, id);
      await db.tourismPartner.update({
        where: { id: hotel.id },
        data: { status: "APPROVED" },
      });
      await db.userRole.deleteMany({
        where: { userId: hotel.user, role: "SUPER_ADMIN" },
      });
      await db.userRole.createMany({
        data: [{ userId: hotel.user, role: "TOURISM_PARTNER" }],
        skipDuplicates: true,
      });
    }
    const id = await sent((await mkCase()).id, { phone: true });
    state.on = false;
    expect(await code(listTourismRequestsForPartner(db, hotel.user))).toBe(
      "404 NOT_FOUND",
    );
    expect(await getTourismPartnerStatus(db, hotel.user)).toBeNull();
    await expectNoAnswers(hotel.user, id);
  });

  it("on suspension hides everything and takes the numbers back for good", async () => {
    const id = await sent((await mkCase()).id, { phone: true });
    await decideTourismPartner(db, admin, hotel.id, {
      answer: "suspend",
      submissions: 1,
      reason: "Check",
    });
    expect(await code(listTourismRequestsForPartner(db, hotel.user))).toBe(
      "404 NOT_FOUND",
    );
    await expectNoAnswers(hotel.user, id);
    expect((await row(id)).sharedPhone).toBeNull();
    expect(await code(shareTourismPhone(db, patient, id, phoneYes()))).not.toBe(
      "ok",
    );
    await decideTourismPartner(db, admin, hotel.id, {
      answer: "reinstate",
      submissions: 1,
    });
    expect(await seen(hotel.user, id)).toMatchObject({
      status: "CHOSEN",
      phone: null,
    });
  });

  it("leaves partners their own words on finished work, without the patient's", async () => {
    const c = await mkCase();
    const id = await sent(c.id, { choose: true });
    await updateTourismProgress(db, hotel.user, id, {
      from: null,
      to: "CONFIRMED",
      bookingReference: "R-99",
    });
    await db.tourismCase.update({
      where: { id: c.id },
      data: { status: "CLOSED", closedAt: new Date() },
    });
    const { past } = await listTourismRequestsForPartner(db, hotel.user);
    const mine = past.find((p) => p.bookingReference === "R-99")!;
    expect(Object.keys(mine).sort()).toEqual([
      "bookingReference",
      "cannotReason",
      "progress",
      "quote",
      "reference",
      "service",
    ]);
    expect(JSON.stringify(past)).not.toMatch(/Quiet room|Wheelchair/);
  });
});

describe("quotes and progress", () => {
  it("can change until chosen; the patient alone chooses the one on the screen", async () => {
    const id = await sent((await mkCase()).id, { quote: true });
    const first = await quoteOf(id);
    expect(await code(sendTourismQuote(db, hotel.user, id, quote()))).toBe(
      "409 INVALID_STATE",
    );
    await sendTourismQuote(
      db,
      hotel.user,
      id,
      quote({ totalPaise: 999_00, replaces: first }),
    );
    for (const who of [coordinator, admin]) {
      expect(
        await code(
          decideTourismQuote(db, who, id, { answer: "choose", quoteId: first }),
        ),
      ).toBe("403 FORBIDDEN");
    }
    expect(
      await code(
        decideTourismQuote(db, patient, id, {
          answer: "choose",
          quoteId: first,
        }),
      ),
    ).toBe("409 INVALID_STATE");
    const now = await quoteOf(id);
    await decideTourismQuote(db, patient, id, {
      answer: "choose",
      quoteId: now,
    });
    expect(
      await code(
        sendTourismQuote(db, hotel.user, id, quote({ replaces: now })),
      ),
    ).not.toBe("ok");
    expect(await code(withdrawTourismQuote(db, hotel.user, id, now))).not.toBe(
      "ok",
    );
    expect((await seen(hotel.user, id))!.quote).toMatchObject({
      totalPaise: 999_00,
      currency: "INR",
    });
  });

  it("checks the quote, and does not let an old one be chosen", async () => {
    const id = await sent((await mkCase()).id);
    for (const bad of [
      { totalPaise: 0 },
      { totalPaise: 10.5 },
      { dateTo: istDateString(new Date(), 1) },
      { validUntil: istDateString(new Date(), -1) },
      { included: " " },
      { cancellation: "" },
    ]) {
      expect(
        await code(sendTourismQuote(db, hotel.user, id, quote(bad))),
        JSON.stringify(bad),
      ).toBe("400 VALIDATION_ERROR");
    }
    await sendTourismQuote(db, hotel.user, id, quote());
    const quoteId = await quoteOf(id);
    await db.tourismPartnerQuote.update({
      where: { id: quoteId },
      data: { validUntil: new Date(Date.now() - 3 * 86_400_000) },
    });
    expect(
      await code(
        decideTourismQuote(db, patient, id, { answer: "choose", quoteId }),
      ),
    ).toBe("409 OPTION_EXPIRED");
  });

  it("shares a phone number only after its own yes, with the chosen partner, until it is taken back or the work is done", async () => {
    const c = await mkCase();
    const id = await sent(c.id, { quote: true });
    const other = await sent(c.id, { partner: driver, choose: true });
    expect(await code(shareTourismPhone(db, patient, id, phoneYes()))).toBe(
      "409 INVALID_STATE",
    );
    await decideTourismQuote(db, patient, id, {
      answer: "choose",
      quoteId: await quoteOf(id),
    });
    expect((await seen(hotel.user, id))!.phone).toBeNull();
    expect(await code(shareTourismPhone(db, coordinator, id, phoneYes()))).toBe(
      "403 FORBIDDEN",
    );
    expect(
      await code(
        shareTourismPhone(db, patient, id, { ...phoneYes(), textVersion: "0" }),
      ),
    ).toBe("409 INVALID_STATE");
    expect(
      await code(
        shareTourismPhone(db, patient, id, { ...phoneYes(), phone: "+911" }),
      ),
    ).not.toBe("ok");
    await shareTourismPhone(db, patient, id, phoneYes());
    expect((await seen(hotel.user, id))!.phone).toBe(PHONE);
    expect((await seen(driver.user, other))!.phone).toBeNull();
    const desk = (await listTourismPartnerRequests(db, coordinator, c.id)).find(
      (r) => r.id === id,
    )!;
    expect(desk).toMatchObject({ phoneShared: true, sharedPhone: null });
    await shareTourismPhone(db, patient, id, { share: false });
    expect((await seen(hotel.user, id))!.phone).toBeNull();
    await shareTourismPhone(db, patient, id, phoneYes());
    const move = (
      from: "CONFIRMED" | "IN_PROGRESS" | null,
      to: "CONFIRMED" | "IN_PROGRESS" | "DONE",
      extra = {},
    ) =>
      code(updateTourismProgress(db, hotel.user, id, { from, to, ...extra }));
    expect(await move(null, "CONFIRMED")).toBe("400 VALIDATION_ERROR");
    expect(await move(null, "DONE")).not.toBe("ok");
    expect(await move(null, "CONFIRMED", { bookingReference: "R1" })).toBe(
      "ok",
    );
    expect(await move(null, "CONFIRMED", { bookingReference: "R2" })).toBe(
      "409 INVALID_STATE",
    );
    expect(await move("CONFIRMED", "IN_PROGRESS")).toBe("ok");
    expect(await move("IN_PROGRESS", "DONE")).toBe("ok");
    expect((await row(id)).sharedPhone).toBeNull();
    for (const who of [patient, coordinator]) {
      expect(
        (await listTourismPartnerRequests(db, who, c.id)).find(
          (r) => r.id === id,
        ),
      ).toMatchObject({ progress: "DONE", bookingReference: "R1" });
    }
  });

  it("has one winner in every race", async () => {
    for (let i = 0; i < 4; i++) {
      const c = await mkCase();
      const id = await sent(c.id, { quote: true });
      const quoteId = await quoteOf(id);
      const [choose, withdraw] = await Promise.all([
        code(
          decideTourismQuote(db, patient, id, { answer: "choose", quoteId }),
        ),
        code(withdrawTourismQuote(db, hotel.user, id, quoteId)),
      ]);
      expect(
        [choose, withdraw].filter((x) => x === "ok"),
        "choose / withdraw",
      ).toHaveLength(1);
      expect((await row(id)).status).toBe(choose === "ok" ? "CHOSEN" : "SENT");
    }
    for (let i = 0; i < 4; i++) {
      const id = await sent((await mkCase()).id, { quote: true });
      const quoteId = await quoteOf(id);
      const [choose, change] = await Promise.all([
        code(
          decideTourismQuote(db, patient, id, { answer: "choose", quoteId }),
        ),
        code(
          sendTourismQuote(
            db,
            hotel.user,
            id,
            quote({ totalPaise: 1_00, replaces: quoteId }),
          ),
        ),
      ]);
      expect(
        [choose, change].filter((x) => x === "ok"),
        "choose / change",
      ).toHaveLength(1);
      expect(
        await db.tourismPartnerQuote.count({
          where: { requestId: id, endedAt: null },
        }),
      ).toBe(1);
    }
    for (let i = 0; i < 4; i++) {
      const c = await mkCase();
      const id = await sent(c.id, { choose: true });
      const [phone, suspend] = await Promise.all([
        code(shareTourismPhone(db, patient, id, phoneYes())),
        code(
          decideTourismPartner(db, admin, hotel.id, {
            answer: "suspend",
            submissions: 1,
            reason: "Race",
          }),
        ),
      ]);
      expect(suspend).toBe("ok");
      // Whoever was first, a suspended partner holds no number.
      expect((await row(id)).sharedPhone, phone).toBeNull();
      await decideTourismPartner(db, admin, hotel.id, {
        answer: "reinstate",
        submissions: 1,
      });
    }
    for (let i = 0; i < 4; i++) {
      const c = await mkCase();
      const { id } = await createTourismPartnerRequest(
        db,
        coordinator,
        c.id,
        input(),
      );
      const [approve, withdraw] = await Promise.all([
        code(answerTourismPartnerApproval(db, patient, id, yes())),
        code(withdrawTourismPartnerRequest(db, coordinator, id)),
      ]);
      expect(withdraw === "ok" || approve === "ok").toBe(true);
      if (withdraw === "ok") expect(await seen(hotel.user, id)).toBeUndefined();
      const [cancel] = await Promise.all([
        code(changeTourismCaseStatus(db, patient, c.id, { to: "CANCELLED" })),
        code(
          createTourismPartnerRequest(db, coordinator, c.id, input(driver.id)),
        ),
      ]);
      expect(cancel).toBe("ok");
      expect(
        await db.tourismPartnerRequest.count({
          where: {
            caseId: c.id,
            status: { in: ["AWAITING_APPROVAL", "SENT", "QUESTION", "QUOTE"] },
          },
        }),
      ).toBe(0);
    }
  });
});

describe("the trip plan", () => {
  const item = (extra: Partial<TourismPlanItemInput> = {}) => ({
    type: "TRAVEL" as const,
    status: "PLANNED" as const,
    title: "Flight EK 542",
    place: "Dubai to Chennai",
    note: `Bring the ${HEALTH} papers`,
    start: { local: "2027-01-10T23:30", zone: "Asia/Dubai" },
    end: { local: "2027-01-11T05:00", zone: "Asia/Kolkata" },
    idempotencyKey: randomUUID(),
    ...extra,
  });

  it("keeps each time on the clocks of its place, across zones and midnight", async () => {
    const c = await mkCase();
    await addTourismPlanItem(db, patient, c.id, item());
    // West over the date line: arrives on an earlier date, but later.
    await addTourismPlanItem(
      db,
      coordinator,
      c.id,
      item({
        title: "Back",
        start: { local: "2027-02-02T10:00", zone: "Asia/Tokyo" },
        end: { local: "2027-02-01T20:00", zone: "America/Los_Angeles" },
      }),
    );
    const { entries, canEdit } = await getTourismPlan(db, patient, c.id);
    expect(canEdit).toBe(true);
    expect(
      entries.map((e) => [
        e.title,
        e.start.at,
        e.start.local,
        e.end!.at,
        e.end!.local,
        e.end!.zone,
      ]),
    ).toEqual([
      [
        "Flight EK 542",
        "2027-01-10T19:30:00.000Z",
        "2027-01-10T23:30",
        "2027-01-10T23:30:00.000Z",
        "2027-01-11T05:00",
        "Asia/Kolkata",
      ],
      [
        "Back",
        "2027-02-02T01:00:00.000Z",
        "2027-02-02T10:00",
        "2027-02-02T04:00:00.000Z",
        "2027-02-01T20:00",
        "America/Los_Angeles",
      ],
    ]);
    const add = (
      start: TourismPlanItemInput["start"],
      end: TourismPlanItemInput["end"] = null,
    ) => code(addTourismPlanItem(db, patient, c.id, item({ start, end })));
    const zone = "Europe/London";
    expect(await add({ local: "2027-03-28T01:30", zone })).toBe(
      "400 TIME_SKIPPED",
    );
    expect(await add({ local: "2027-10-31T01:30", zone })).toBe(
      "400 TIME_TWICE",
    );
    expect(
      await add({ local: "2027-10-31T01:30", zone, twice: "second" }),
    ).toBe("ok");
    expect(
      (await getTourismPlan(db, patient, c.id)).entries.at(-1)!.start,
    ).toMatchObject({ at: "2027-10-31T01:30:00.000Z", twice: "second" });
    expect(await add({ local: "2027-02-31T10:00", zone })).toBe(
      "400 VALIDATION_ERROR",
    );
    expect(await add({ local: "2027-02-20T10:00", zone: "Mars/Base" })).toBe(
      "400 VALIDATION_ERROR",
    );
    // 10:00 in Dubai is after 10:30 in Kolkata.
    expect(
      await add(
        { local: "2027-02-20T10:00", zone: "Asia/Dubai" },
        { local: "2027-02-20T10:30", zone: "Asia/Kolkata" },
      ),
    ).toBe("400 END_BEFORE_START");
  });

  it("shows real bookings live, and to a travel-only helper as a time only", async () => {
    const c = await mkCase();
    await inviteTourismMember(db, patient, c.id, {
      phone: helperPhone,
      role: "COMPANION",
    });
    const member = await db.tourismCaseMember.findFirstOrThrow({
      where: { caseId: c.id, userId: helper },
    });
    await answerTourismInvite(db, helper, member.id, "accept");
    const startsAt = new Date(Date.now() + 12 * 86_400_000);
    const visit = await db.appointment.create({
      data: {
        doctorProfileId,
        patientUserId: patient,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 1_800_000),
        status: "CONFIRMED",
        idempotencyKey: randomUUID(),
      },
    });
    await db.tourismBookingLink.create({
      data: { caseId: c.id, appointmentId: visit.id } as never,
    });
    await addTourismPlanItem(db, patient, c.id, item());
    await addTourismPlanItem(
      db,
      patient,
      c.id,
      item({ type: "APPOINTMENT", title: `${HEALTH} scan`, place: HOSPITAL }),
    );
    const request = await sent(c.id, { quote: true });

    const mine = (await getTourismPlan(db, patient, c.id)).entries;
    expect(mine.find((e) => e.source === "booking")).toMatchObject({
      title: `Dr ${HOSPITAL}`,
      booking: { status: "CONFIRMED" },
      start: { at: startsAt.toISOString(), zone: "Asia/Kolkata" },
    });

    const theirs = async () => [
      await getTourismPlan(db, helper, c.id),
      await getTourismCase(db, helper, c.id),
      await listTourismPartnerRequests(db, helper, c.id),
    ];
    const seenByHelper = await theirs();
    const text = JSON.stringify(seenByHelper);
    for (const s of [
      HEALTH,
      HOSPITAL,
      visit.id,
      doctorProfileId,
      request,
      PHONE,
    ])
      expect(text).not.toContain(s);
    const plan = seenByHelper[0] as Awaited<ReturnType<typeof getTourismPlan>>;
    expect(plan.canEdit).toBe(false);
    expect(
      plan.entries
        .filter((e) => e.type === "APPOINTMENT")
        .map((e) => [e.title, e.place, e.note, e.booking]),
    ).toEqual([
      [null, null, null, null],
      [null, null, null, null],
    ]);
    expect(plan.entries.find((e) => e.type === "TRAVEL")).toMatchObject({
      title: "Flight EK 542",
      note: null,
      version: null,
    });

    // Moved and then cancelled on the normal page: seen here at once, nothing was copied.
    const later = new Date(startsAt.getTime() + 86_400_000);
    await db.appointment.update({
      where: { id: visit.id },
      data: { startsAt: later, endsAt: new Date(later.getTime() + 1_800_000) },
    });
    expect(
      (await getTourismPlan(db, coordinator, c.id)).entries.find(
        (e) => e.source === "booking",
      )!.start.at,
    ).toBe(later.toISOString());
    await db.appointment.update({
      where: { id: visit.id },
      data: { status: "CANCELLED" },
    });
    expect(
      (await getTourismPlan(db, helper, c.id)).entries.filter(
        (e) => e.source === "booking",
      ),
    ).toEqual([]);

    // With health access they read it, and still change nothing.
    await setTourismMemberAccess(db, patient, c.id, member.id, true);
    expect(JSON.stringify(await getTourismPlan(db, helper, c.id))).toContain(
      HEALTH,
    );
    expect(await code(addTourismPlanItem(db, helper, c.id, item()))).toBe(
      "403 FORBIDDEN",
    );
    const target = mine.find((e) => e.source === "item")!;
    expect(
      await code(
        updateTourismPlanItem(db, helper, target.id, { ...item(), version: 1 }),
      ),
    ).toBe("403 FORBIDDEN");
    expect(await code(removeTourismPlanItem(db, helper, target.id, 1))).toBe(
      "403 FORBIDDEN",
    );
    for (const who of [doctorUser, hotel.user]) {
      expect(await code(getTourismPlan(db, who, c.id))).toBe("404 NOT_FOUND");
      expect(
        await code(
          updateTourismPlanItem(db, who, target.id, { ...item(), version: 1 }),
        ),
      ).toBe("404 NOT_FOUND");
    }
  });

  it("loses nobody's change, adds once per form and marks what is at the same time", async () => {
    const c = await mkCase();
    const same = item({ end: null });
    const made = await Promise.all(
      [1, 2, 3].map(() => addTourismPlanItem(db, patient, c.id, same)),
    );
    expect(new Set(made.map((m) => m.id)).size).toBe(1);
    const { id } = made[0]!;
    const both = await Promise.all(
      [patient, coordinator].map((who) =>
        code(
          updateTourismPlanItem(db, who, id, {
            ...item({ title: who, end: null }),
            version: 1,
          }),
        ),
      ),
    );
    expect(both.sort()).toEqual(["409 INVALID_STATE", "ok"]);
    expect(await code(removeTourismPlanItem(db, patient, id, 1))).toBe(
      "409 INVALID_STATE",
    );

    const at = (h: number, more = {}) =>
      item({
        start: { local: `2027-01-10T${h}:00`, zone: "Asia/Kolkata" },
        end: { local: `2027-01-10T${h + 2}:00`, zone: "Asia/Kolkata" },
        ...more,
      });
    await removeTourismPlanItem(db, patient, id, 2);
    await addTourismPlanItem(db, patient, c.id, at(10, { title: "a" }));
    await addTourismPlanItem(db, patient, c.id, at(11, { title: "b" }));
    await addTourismPlanItem(db, patient, c.id, at(13, { title: "c" }));
    await addTourismPlanItem(
      db,
      patient,
      c.id,
      at(11, { title: "d", status: "CANCELLED" }),
    );
    await addTourismPlanItem(
      db,
      patient,
      c.id,
      at(10, { title: "stay", type: "STAY" }),
    );
    const marks = Object.fromEntries(
      (await getTourismPlan(db, patient, c.id)).entries.map((e) => [
        e.title,
        e.overlaps,
      ]),
    );
    expect(marks).toEqual({
      a: true,
      b: true,
      c: false,
      d: false,
      stay: false,
    });
  });

  it("points to a chosen partner of this trip only, as it stands now", async () => {
    const c = await mkCase();
    const id = await sent(c.id, { quote: true });
    const link = item({ type: "STAY", partnerRequestId: id });
    expect(await code(addTourismPlanItem(db, patient, c.id, link))).toBe(
      "400 VALIDATION_ERROR",
    );
    await decideTourismQuote(db, patient, id, {
      answer: "choose",
      quoteId: await quoteOf(id),
    });
    await addTourismPlanItem(db, patient, c.id, link);
    const service = async () =>
      (await getTourismPlan(db, patient, c.id)).entries[0]!.service;
    expect(await service()).toMatchObject({
      requestId: id,
      active: true,
      progress: null,
    });
    await updateTourismProgress(db, hotel.user, id, {
      from: null,
      to: "CANNOT",
      reason: "Flooded",
    });
    expect(await service()).toMatchObject({
      active: false,
      progress: "CANNOT",
    });
  });
});

describe("records of what happened", () => {
  it("have no words, prices, names or numbers in the timeline, the audit log or a notice", async () => {
    const c = await mkCase();
    const id = await sent(c.id, { phone: true });
    await updateTourismProgress(db, hotel.user, id, {
      from: null,
      to: "CONFIRMED",
      bookingReference: "REF-SECRET",
    });
    await addTourismPlanItem(db, patient, c.id, {
      type: "OTHER",
      status: "PLANNED",
      title: "TITLE-SECRET",
      start: { local: "2027-01-10T10:00", zone: "Asia/Kolkata" },
      idempotencyKey: randomUUID(),
    });
    const [events, audit, notices] = await Promise.all([
      db.tourismCaseEvent.findMany({ where: { caseId: c.id } }),
      db.auditLog.findMany({ where: { entityId: { in: [c.id, hotel.id] } } }),
      db.inAppNotification.findMany({ where: { userId: { in: userIds } } }),
    ]);
    expect(events.map((e) => e.type)).toEqual(
      expect.arrayContaining([
        "partner_created",
        "partner_approved",
        "partner_quote_sent",
        "partner_quote_chosen",
        "partner_phone_shared",
        "partner_progress",
        "itinerary_added",
      ]),
    );
    const all = JSON.stringify([events, audit, notices]);
    for (const hidden of [
      HEALTH,
      HOSPITAL,
      PHONE,
      "SECRET",
      "Quiet room",
      "1234567",
      `${run} Hotel`,
    ])
      expect(all).not.toContain(hidden);
    const theirs = notices.filter((n) => n.userId === hotel.user);
    expect(theirs.length).toBeGreaterThan(0);
    for (const n of theirs)
      expect(["/partner/tourism", "/partner/tourism/business"]).toContain(
        n.href,
      );
  });
});

describe("export, erasure and deletion", () => {
  const erase = async (user: string) =>
    processErasureRequest(db, (await requestDataErasure(db, user)).id, admin);
  const exported = async (user: string) =>
    (await processExportRequest(db, (await requestDataExport(db, user)).id))
      .payload as unknown as {
      tourism: {
        cases: Record<string, object[]>[];
        partnerBusiness?: Record<string, unknown>;
      };
    };

  it("gives the patient everything, then keeps only the partner's own quote", async () => {
    const leaver = await mkUser("leaver");
    const c = await mkCase("PROVIDER_MATCHING", leaver);
    const { id } = await createTourismPartnerRequest(
      db,
      coordinator,
      c.id,
      input(),
    );
    await answerTourismPartnerApproval(db, leaver, id, yes("Wheelchair"));
    await askTourismPatientAsPartner(db, hotel.user, id, "Which floor?");
    const q = await db.tourismPartnerQuestion.findFirstOrThrow({
      where: { requestId: id },
    });
    await answerTourismPartnerQuestion(db, leaver, id, {
      questionId: q.id,
      answer: "Ground floor",
    });
    await sendTourismQuote(db, hotel.user, id, quote());
    await decideTourismQuote(db, leaver, id, {
      answer: "choose",
      quoteId: await quoteOf(id),
    });
    await shareTourismPhone(db, leaver, id, phoneYes());
    await addTourismPlanItem(db, leaver, c.id, {
      type: "OTHER",
      status: "PLANNED",
      title: "Museum",
      start: { local: "2027-01-10T10:00", zone: "Asia/Kolkata" },
      idempotencyKey: randomUUID(),
    });

    const [trip] = (await exported(leaver)).tourism.cases;
    expect(trip!.partnerRequests).toMatchObject([
      {
        message: "Quiet room near the city centre",
        accessibilityNeeds: "Wheelchair",
        sharedPhone: PHONE,
        questions: [{ answer: "Ground floor" }],
        quotes: [{ totalPaise: 12_345_67 }],
      },
    ]);
    expect(trip!.tripPlan).toMatchObject([
      { title: "Museum", startZone: "Asia/Kolkata" },
    ]);

    await db.tourismPartnerRequest.update({
      where: { id },
      data: { cannotReason: "Room for them is full", bookingReference: "R-1" },
    });
    await erase(leaver);
    await expectGone(hotel.user, id);
    const left = await db.tourismPartnerRequest.findUniqueOrThrow({
      where: { id },
      include: { questions: true, quotes: true },
    });
    expect(left).toMatchObject({
      city: null,
      dateFrom: null,
      dateTo: null,
      travellers: null,
      language: null,
      message: null,
      accessibilityNeeds: null,
      cannotReason: null,
      bookingReference: null,
      sharedPhone: null,
      phoneSharedAt: null,
      questions: [],
    });
    expect(left.quotes).toHaveLength(1);
    expect(
      await db.tourismItineraryItem.count({ where: { caseId: c.id } }),
    ).toBe(0);
  });

  it("gives partners their own business without the patients' words, then erases it with the files", async () => {
    const gone = await mkPartner("Leaving", "INTERPRETER");
    const c = await mkCase();
    const id = await sent(c.id, { partner: gone, phone: true });
    const waiting = await createTourismPartnerRequest(
      db,
      coordinator,
      (await mkCase()).id,
      input(gone.id, { message: "Never sent" }),
    );
    const { partnerBusiness } = (await exported(gone.user)).tourism;
    expect(partnerBusiness).toMatchObject({
      businessName: `${run} Leaving`,
      documents: [{ fileName: "proof.pdf" }],
      requests: [{ quotes: [{ included: "Breakfast" }] }],
    });
    expect(JSON.stringify(partnerBusiness)).not.toMatch(
      /Quiet room|Never sent|\+9715/,
    );

    const file = await db.tourismPartnerDocument.findFirstOrThrow({
      where: { partnerId: gone.id },
    });
    await erase(gone.user);
    await expect(getObjectStore().get(file.objectKey)).rejects.toThrow();
    expect(
      await db.tourismPartnerDocument.count({ where: { partnerId: gone.id } }),
    ).toBe(0);
    expect(await hasRole(gone.user)).toBe(false);
    const left = await db.tourismPartner.findUniqueOrThrow({
      where: { id: gone.id },
    });
    expect(left).toMatchObject({
      status: "SUSPENDED",
      businessName: null,
      contactName: null,
      phone: null,
      email: null,
      about: null,
      registration: null,
      cities: [],
      languages: [],
    });
    expect((await row(waiting.id)).status).toBe("CLOSED");
    expect(await row(id)).toMatchObject({
      sharedPhone: null,
      bookingReference: null,
    });
    expect(
      await db.tourismPartnerQuote.findFirstOrThrow({
        where: { requestId: id },
      }),
    ).toMatchObject({
      totalPaise: 12_345_67,
      included: null,
      cancellation: null,
    });
    // The business cannot be brought back empty.
    expect(
      await code(
        decideTourismPartner(db, admin, gone.id, {
          answer: "reinstate",
          submissions: 1,
        }),
      ),
    ).toBe("409 INVALID_STATE");
  });

  it("deletes people without blocking or taking anyone else's rows", async () => {
    const [writer, gone] = [
      await mkUser("writer", { roles: { create: { role: "SUPER_ADMIN" } } }),
      await mkPartner("Deleted", "LOCAL_HELPER"),
    ];
    const c = await mkCase();
    const kept = await createTourismPartnerRequest(db, writer, c.id, input());
    const lost = await sent(c.id, { partner: gone, choose: true });
    const plan = await addTourismPlanItem(db, writer, c.id, {
      type: "HELPER",
      status: "PLANNED",
      title: "Help",
      start: { local: "2027-01-10T10:00", zone: "Asia/Kolkata" },
      partnerRequestId: lost,
      idempotencyKey: randomUUID(),
    });
    const docs = await db.tourismPartnerDocument.findMany({
      where: { partnerId: gone.id },
    });
    await db.user.delete({ where: { id: writer } });
    await db.user.delete({ where: { id: gone.user } });
    for (const d of docs) await getObjectStore().delete(d.objectKey);
    expect((await row(kept.id)).createdByUserId).toBeNull();
    expect(await db.tourismPartnerRequest.count({ where: { id: lost } })).toBe(
      0,
    );
    expect(
      await db.tourismItineraryItem.findUniqueOrThrow({
        where: { id: plan.id },
      }),
    ).toMatchObject({
      partnerRequestId: null,
      createdByUserId: null,
      title: "Help",
    });
    expect(await db.tourismCase.count({ where: { id: c.id } })).toBe(1);
  });
});
