import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma as db } from "@docbook/database";
import {
  addHealthRecord,
  deleteHealthRecord,
  readHealthRecordFile,
} from "./health-record";
import { testPdf } from "../storage/test-pdf";

/*
 * Who can open a health record file, on the real database and object store.
 * Written against the function as it was before medical tourism sharing, to
 * hold that behaviour in place: nobody here has a tourism grant, so every
 * answer must be the same whether the switch is off or on.
 */

const run = `hra${Date.now().toString(36)}`;
/* This file's own switch: other files change the real setting while this runs. */
const tourismSwitch = vi.hoisted(() => ({ value: "false" }));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (...args: Parameters<typeof real.getSystemSetting>) => {
      if (args[1] !== "tourism.enabled") return real.getSystemSetting(...args);
      void args[0].systemSetting; // Still counts as a look at the settings.
      return { value: tourismSwitch.value, source: "database" as const };
    },
  };
});
const FILE = testPdf(run);
const DENIED = "404 NOT_FOUND Record not found.";
const OPENED = `application/pdf ${run} report`;

const VISITS = {
  HELD: false,
  PENDING_CONFIRMATION: true,
  CONFIRMED: true,
  CHECKED_IN: true,
  IN_CONSULTATION: true,
  CANCELLED: false,
  EXPIRED: false,
  COMPLETED: true,
  NO_SHOW: true,
} as const;
const OPINIONS = {
  PENDING_PAYMENT: false,
  OPEN: true,
  ANSWERED: true,
  DECLINED: false,
  EXPIRED: false,
  CANCELLED: false,
} as const;
const REVIEWS = { requested: true, answered: true, withdrawn: false } as const;

const userIds: string[] = [];
let clinicId = "";
let owner = "";
/** One record shared with doctors, one not. */
const records = { shared: "", private: "" };
const people: Record<string, string> = {};

async function mkUser(label: string) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  await db.user.create({
    data: { id, name: label, email: `${id}@example.com`.toLowerCase() },
  });
  userIds.push(id);
  return id;
}

async function mkDoctor(label: string) {
  const id = await mkUser(label);
  const profile = await db.doctorProfile.create({
    data: { userId: id, slug: id, verificationStatus: "APPROVED" },
  });
  return { id, profileId: profile.id };
}

async function setSwitch(value: string) {
  tourismSwitch.value = value;
}

/** Tables read or written during the last `open`. */
let touched = new Set<string>();
const watched = new Proxy(db, {
  get(target, key) {
    touched.add(String(key));
    const value = Reflect.get(target, key);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

async function open(viewerUserId: string, recordId: string) {
  touched = new Set();
  try {
    const file = await readHealthRecordFile(watched, viewerUserId, recordId);
    if (!file.body.equals(FILE)) return "wrong bytes";
    return `${file.contentType} ${file.title}`;
  } catch (e) {
    const { status, code, message } = e as Record<string, string>;
    return `${status} ${code} ${message}`;
  }
}

beforeAll(async () => {
  owner = await mkUser("owner");
  for (const kind of ["shared", "private"] as const) {
    const r = await addHealthRecord(db, owner, {
      body: FILE,
      fileName: "report.pdf",
      title: `${run} report`,
      kind: "lab_report",
    });
    records[kind] = r.id;
    await db.healthRecord.update({
      where: { id: r.id },
      data: { sharedWithDoctors: kind === "shared" },
    });
  }

  for (const label of ["stranger", "clinicOwner", "clinicStaff", "assistant", "caregiver"]) {
    people[label] = await mkUser(label);
  }
  people.admin = await mkUser("admin");
  await db.userRole.create({ data: { userId: people.admin, role: "SUPER_ADMIN" } });
  await db.caregiverLink.create({
    data: {
      caregiverUserId: people.caregiver!,
      patientUserId: owner,
      relation: "child",
      status: "ACTIVE",
      approvedAt: new Date(),
    },
  });
  const clinic = await db.clinic.create({
    data: {
      name: run,
      slug: `${run}-clinic`,
      verificationStatus: "APPROVED",
      memberships: {
        create: [
          { userId: people.clinicOwner!, role: "OWNER" },
          { userId: people.clinicStaff!, role: "STAFF" },
        ],
      },
    },
  });
  clinicId = clinic.id;

  let n = 0;
  const visit = (doctorProfileId: string, status: keyof typeof VISITS) => {
    n += 1;
    const startsAt = new Date(Date.now() + n * 3_600_000);
    return db.appointment.create({
      data: {
        doctorProfileId,
        patientUserId: owner,
        startsAt,
        endsAt: new Date(+startsAt + 900_000),
        status,
        idempotencyKey: `${run}-${n}`,
      },
    });
  };
  for (const status of Object.keys(VISITS) as (keyof typeof VISITS)[]) {
    const doctor = await mkDoctor(`visit_${status}`);
    people[`visit ${status}`] = doctor.id;
    await visit(doctor.profileId, status);
    if (status === "CONFIRMED") {
      // Around a doctor who may open files: their assistant and their clinic.
      await db.doctorAssistant.create({
        data: { doctorProfileId: doctor.profileId, userId: people.assistant! },
      });
    }
  }
  for (const status of Object.keys(OPINIONS) as (keyof typeof OPINIONS)[]) {
    for (const listed of ["shared", "private"] as const) {
      const doctor = await mkDoctor(`opinion_${status}_${listed}`);
      people[`opinion ${status} ${listed}`] = doctor.id;
      await db.secondOpinion.create({
        data: {
          patientUserId: owner,
          doctorProfileId: doctor.profileId,
          status,
          question: "q",
          recordIds: [records[listed]],
          feePaise: 0,
          doctorSharePaise: 0,
          platformFeePaise: 0,
          idempotencyKey: `${run}-${status}-${listed}`,
        },
      });
    }
  }
  for (const status of Object.keys(REVIEWS)) {
    const doctor = await mkDoctor(`review_${status}`);
    people[`review ${status}`] = doctor.id;
    await db.reportReview.create({
      data: {
        healthRecordId: records.private,
        patientUserId: owner,
        doctorProfileId: doctor.profileId,
        status,
      },
    });
  }
}, 60_000);

afterAll(async () => {
  for (const id of Object.values(records)) {
    await deleteHealthRecord(db, owner, id).catch(() => undefined);
  }
  await db.appointment.deleteMany({ where: { patientUserId: owner } });
  await db.clinic.deleteMany({ where: { id: clinicId } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe.each(["false", "true"])("health record files, tourism switch %s", (value) => {
  beforeAll(() => setSwitch(value));

  it("opens and refuses exactly as before", async () => {
    const both = (ok: boolean) => (ok ? OPENED : DENIED);
    const expected: Record<string, [string, string]> = {
      owner: [OPENED, OPENED],
      stranger: [DENIED, DENIED],
      clinicOwner: [DENIED, DENIED],
      clinicStaff: [DENIED, DENIED],
      assistant: [DENIED, DENIED],
      caregiver: [DENIED, DENIED],
      admin: [DENIED, DENIED],
    };
    for (const [status, ok] of Object.entries(VISITS)) {
      expected[`visit ${status}`] = [both(ok), DENIED];
    }
    for (const [status, ok] of Object.entries(OPINIONS)) {
      expected[`opinion ${status} shared`] = [both(ok), DENIED];
      expected[`opinion ${status} private`] = [DENIED, both(ok)];
    }
    for (const [status, ok] of Object.entries(REVIEWS)) {
      expected[`review ${status}`] = [DENIED, both(ok)];
    }
    const actual: typeof expected = {};
    for (const [label, id] of Object.entries({ owner, ...people })) {
      const answer = async (recordId: string) => {
        const result = await open(id, recordId);
        // Whoever gets in the usual way never reaches the tourism check.
        if (result === OPENED) {
          expect([...touched].filter((k) => /tourism|systemSetting|audit|\$/i.test(k))).toEqual([]);
        }
        return result;
      };
      actual[label] = [await answer(records.shared), await answer(records.private)];
    }
    expect(actual).toEqual(expected);
    expect(await open(owner, "missing")).toBe(DENIED);
  });
});
