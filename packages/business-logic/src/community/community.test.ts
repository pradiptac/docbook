import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { detectEmergencyText } from "@docbook/validation";
import type { EmailMessage, EmailProvider } from "../notifications/provider";
import {
  PUBLIC_QUESTION_SELECT,
  PUBLIC_QUESTION_WHERE,
  answerBlockReason,
  answerHealthQuestion,
  askHealthQuestion,
  firstNameOf,
  getPublicQuestion,
  moderateHealthQuestion,
  nextQuestionStatus,
} from "./questions";
import {
  authorCanEdit,
  createDoctorArticle,
  decideArticle,
  nextArticleStatus,
  readingMinutes,
  submitDoctorArticle,
  updateDoctorArticle,
} from "./articles";
import {
  confirmNewsletter,
  createNewsletterToken,
  listUnsubscribeHeaders,
  parseNewsletterToken,
  sendQueuedNewsletter,
  subscribeNewsletter,
  unsubscribeNewsletter,
  verifyNewsletterToken,
} from "./newsletter";

const SECRET = "test-secret-test-secret-test-secret";
const NOW = new Date("2026-12-19T06:00:00Z");
type Row = Record<string, unknown>;

function sink(): EmailProvider & { sent: EmailMessage[] } {
  const sent: EmailMessage[] = [];
  return {
    name: "test",
    sent,
    async send(m) {
      sent.push(m);
      return { provider: "test", messageId: String(sent.length) };
    },
  };
}

/** Settings and audit/inbox tables every flow touches. */
function baseTables(notifications: Row[] = []) {
  return {
    systemSetting: { findUnique: async () => null },
    auditLog: { create: async () => ({}) },
    inAppNotification: { create: async ({ data }: { data: Row }) => (notifications.push(data), data) },
    notificationPreference: { findUnique: async () => null },
    userDevice: { findMany: async () => [] },
  };
}

/* ---------------- Q&A moderation state machine ---------------- */

describe("question moderation state machine", () => {
  it("moves pending questions through approve, answer and reject", () => {
    expect(nextQuestionStatus("PENDING", "approve")).toBe("APPROVED");
    expect(nextQuestionStatus("APPROVED", "answer")).toBe("ANSWERED");
    expect(nextQuestionStatus("ANSWERED", "answer")).toBe("ANSWERED");
    expect(nextQuestionStatus("PENDING", "reject")).toBe("REJECTED");
    expect(nextQuestionStatus("ANSWERED", "reject")).toBe("REJECTED");
  });

  it("refuses moves that skip moderation", () => {
    expect(nextQuestionStatus("PENDING", "answer")).toBeNull();
    expect(nextQuestionStatus("REJECTED", "answer")).toBeNull();
    expect(nextQuestionStatus("APPROVED", "approve")).toBeNull();
    expect(nextQuestionStatus("REJECTED", "reject")).toBeNull();
    expect(nextQuestionStatus("APPROVED", "restore")).toBeNull();
  });

  it("restores to answered when visible answers remain, and drops back when they are hidden", () => {
    expect(nextQuestionStatus("REJECTED", "restore", true)).toBe("ANSWERED");
    expect(nextQuestionStatus("REJECTED", "restore", false)).toBe("APPROVED");
    expect(nextQuestionStatus("ANSWERED", "answers_hidden")).toBe("APPROVED");
  });

  it("approving notifies doctors in the speciality and the asker", async () => {
    const notifications: Row[] = [];
    const q: Row = { id: "q1", slug: "knee-pain-abc123", title: "Knee pain when climbing stairs", status: "PENDING", specialityId: "ortho", askerUserId: "pat", _count: { answers: 0 } };
    const db = {
      ...baseTables(notifications),
      healthQuestion: {
        findUnique: async () => q,
        update: async ({ data }: { data: Row }) => Object.assign(q, data),
      },
      speciality: { findUnique: async () => ({ name: "Orthopaedics", isActive: true }) },
      doctorProfile: { findMany: async () => [{ userId: "doc-ortho-1" }, { userId: "doc-ortho-2" }] },
    } as unknown as PrismaClient;
    const out = await moderateHealthQuestion(db, "admin", "q1", { action: "approve" }, NOW);
    expect(out.status).toBe("APPROVED");
    expect(out.doctorsNotified).toBe(2);
    expect(notifications.map((n) => n.userId)).toEqual(["doc-ortho-1", "doc-ortho-2", "pat"]);
    expect(notifications[0]?.kind).toBe("question");
    await expect(moderateHealthQuestion(db, "admin", "q1", { action: "approve" }, NOW)).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("keeps the rejection reason and tells the asker", async () => {
    const notifications: Row[] = [];
    const q: Row = { id: "q2", slug: "s", title: "t", status: "PENDING", specialityId: "x", askerUserId: "pat", _count: { answers: 0 } };
    const db = {
      ...baseTables(notifications),
      healthQuestion: { findUnique: async () => q, update: async ({ data }: { data: Row }) => Object.assign(q, data) },
    } as unknown as PrismaClient;
    await moderateHealthQuestion(db, "admin", "q2", { action: "reject", reason: "Please add the child's age." }, NOW);
    expect(q.status).toBe("REJECTED");
    expect(q.rejectionReason).toBe("Please add the child's age.");
    expect(notifications[0]?.body).toBe("Please add the child's age.");
  });
});

/* ---------------- Anonymity ---------------- */

describe("question anonymity", () => {
  it("public queries never select the asker's account", () => {
    const keys = Object.keys(PUBLIC_QUESTION_SELECT);
    expect(keys).not.toContain("askerUserId");
    expect(keys).not.toContain("asker");
    expect(keys).not.toContain("anonymous");
    expect(keys).toContain("askerFirstName");
    expect(PUBLIC_QUESTION_WHERE.status).toBe("ANSWERED");
  });

  it("keeps only a first name, never an email or phone", () => {
    expect(firstNameOf("priya sharma")).toBe("Priya");
    expect(firstNameOf("pat@test.local")).toBeNull();
    expect(firstNameOf("9876543210")).toBeNull();
    expect(firstNameOf("")).toBeNull();
  });

  function askDb(created: Row[]) {
    return {
      ...baseTables(),
      speciality: { findUnique: async () => ({ id: "gp", isActive: true }) },
      healthConcern: { findUnique: async () => null },
      healthQuestion: {
        count: async () => 0,
        create: async ({ data }: { data: Row }) => (created.push(data), { id: "q", slug: data.slug, status: "PENDING" }),
      },
      user: { findUnique: async () => ({ name: "Priya Sharma" }) },
    } as unknown as PrismaClient;
  }
  const base = {
    title: "Fever for three days, what should I do?",
    details: "My temperature has been around 101 F for three days with body ache and a mild cough.",
    specialityId: "gp",
    ageYears: 34,
    gender: "female",
  };

  it("stores no name for anonymous questions and a first name otherwise", async () => {
    const created: Row[] = [];
    await askHealthQuestion(askDb(created), "pat", { ...base, anonymous: true }, NOW);
    await askHealthQuestion(askDb(created), "pat", { ...base, anonymous: false }, NOW);
    expect(created[0]?.askerFirstName).toBeNull();
    expect(created[0]?.anonymous).toBe(true);
    expect(created[1]?.askerFirstName).toBe("Priya");
    expect(created[0]?.status).toBeUndefined();
  });

  it("flags emergency words when asked", async () => {
    const created: Row[] = [];
    const out = await askHealthQuestion(
      askDb(created),
      "pat",
      { ...base, title: "Sudden chest pain and sweating", details: "Since 20 minutes I have chest pain spreading to my left arm, what to do?" },
      NOW,
    );
    expect(out.emergency.emergency).toBe(true);
    expect(created[0]?.emergencyFlag).toBe(true);
  });

  it("enforces the daily limit", async () => {
    const db = askDb([]) as unknown as { healthQuestion: { count: () => Promise<number> } };
    db.healthQuestion.count = async () => 3;
    await expect(askHealthQuestion(db as unknown as PrismaClient, "pat", base, NOW)).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
  });

  it("the public page loader asks Prisma only for public fields", async () => {
    let seen: Row | null = null;
    const db = {
      healthQuestion: {
        findFirst: async ({ select }: { select: Row }) => {
          seen = select;
          return {
            id: "q", slug: "s", title: "t", details: "d", ageYears: null, gender: "undisclosed", forSelf: true,
            askerFirstName: null, createdAt: NOW, answeredAt: NOW, updatedAt: NOW, specialityId: "gp",
            speciality: { name: "General Physician", slug: "general-physician" }, concern: null, answers: [],
          };
        },
        findMany: async () => [],
      },
    } as unknown as PrismaClient;
    const page = await getPublicQuestion(db, "s");
    expect(Object.keys(seen!)).not.toContain("asker");
    expect(Object.keys(seen!)).not.toContain("askerUserId");
    expect(JSON.stringify(page)).not.toMatch(/askerUserId|email|phone/);
  });
});

/* ---------------- Doctor speciality gating ---------------- */

describe("doctor speciality gating", () => {
  const verified = { verificationStatus: "APPROVED", isDemo: false, specialityIds: ["derm"] };

  it("allows only verified, real doctors in the question's speciality on open questions", () => {
    expect(answerBlockReason(verified, { status: "APPROVED", specialityId: "derm" })).toBeNull();
    expect(answerBlockReason(verified, { status: "ANSWERED", specialityId: "derm" })).toBeNull();
    expect(answerBlockReason(verified, { status: "APPROVED", specialityId: "cardio" })).toBe("wrong_speciality");
    expect(answerBlockReason(verified, { status: "PENDING", specialityId: "derm" })).toBe("not_open");
    expect(answerBlockReason(verified, { status: "REJECTED", specialityId: "derm" })).toBe("not_open");
    expect(answerBlockReason({ ...verified, verificationStatus: "PENDING_REVIEW" }, { status: "APPROVED", specialityId: "derm" })).toBe("not_verified");
    expect(answerBlockReason({ ...verified, isDemo: true }, { status: "APPROVED", specialityId: "derm" })).toBe("not_verified");
    expect(answerBlockReason(null, { status: "APPROVED", specialityId: "derm" })).toBe("not_doctor");
  });

  function answerDb(question: Row, notifications: Row[] = [], answers: Row[] = []) {
    return {
      ...baseTables(notifications),
      doctorProfile: {
        findUnique: async () => ({
          id: "doc1", slug: "dr-a", verificationStatus: "APPROVED", isDemo: false, displayName: "Dr. Asha Rao",
          user: { name: "Asha" }, specialities: [{ specialityId: "derm", speciality: { name: "Dermatology" } }],
        }),
      },
      healthQuestion: {
        findUnique: async () => question,
        update: async ({ data }: { data: Row }) => Object.assign(question, data),
      },
      healthAnswer: {
        findUnique: async () => answers[0] ?? null,
        create: async ({ data }: { data: Row }) => {
          const row = { id: "a1", ...data };
          answers.push(row);
          return row;
        },
        update: async ({ data }: { data: Row }) => Object.assign(answers[0]!, data),
      },
    } as unknown as PrismaClient;
  }
  const body = { body: "Apply a gentle moisturiser twice a day and avoid hot showers; see a dermatologist if it spreads." };

  it("refuses a doctor from another speciality", async () => {
    const q = { id: "q", slug: "s", title: "t", status: "APPROVED", specialityId: "cardio", askerUserId: "pat", answeredAt: null };
    await expect(answerHealthQuestion(answerDb(q), "u-doc", "q", body, NOW)).rejects.toMatchObject({ code: "WRONG_SPECIALITY", status: 403 });
  });

  it("answers, marks the question answered and tells the asker once", async () => {
    const notifications: Row[] = [];
    const answers: Row[] = [];
    const q: Row = { id: "q", slug: "itchy-skin", title: "Itchy skin", status: "APPROVED", specialityId: "derm", askerUserId: "pat", answeredAt: null };
    const db = answerDb(q, notifications, answers);
    const first = await answerHealthQuestion(db, "u-doc", "q", body, NOW);
    expect(first.created).toBe(true);
    expect(q.status).toBe("ANSWERED");
    expect(q.answeredAt).toEqual(NOW);
    const again = await answerHealthQuestion(db, "u-doc", "q", { body: `${body.body} Updated.` }, NOW);
    expect(again.created).toBe(false);
    expect(notifications.filter((n) => n.userId === "pat")).toHaveLength(1);
  });
});

/* ---------------- Newsletter double opt-in ---------------- */

describe("newsletter double opt-in", () => {
  it("signs tokens to one address, purpose and expiry", () => {
    const token = createNewsletterToken({ id: "sub1abcdefgh", email: "A@x.in", purpose: "confirm", flags: { digest: true, productUpdates: true } }, SECRET, NOW.getTime());
    const parsed = parseNewsletterToken(token)!;
    expect(parsed.flags).toBe("dp");
    expect(verifyNewsletterToken(parsed, "confirm", "a@x.in", SECRET, NOW.getTime())).toBe(true);
    expect(verifyNewsletterToken(parsed, "confirm", "b@x.in", SECRET, NOW.getTime())).toBe(false);
    expect(verifyNewsletterToken(parsed, "unsub", "a@x.in", SECRET, NOW.getTime())).toBe(false);
    expect(verifyNewsletterToken(parsed, "confirm", "a@x.in", "other-secret", NOW.getTime())).toBe(false);
    expect(verifyNewsletterToken(parsed, "confirm", "a@x.in", SECRET, NOW.getTime() + 8 * 86_400_000)).toBe(false);
    const tampered = parseNewsletterToken(token.replace(".dp.", ".p."))!;
    expect(verifyNewsletterToken(tampered, "confirm", "a@x.in", SECRET, NOW.getTime())).toBe(false);
    expect(parseNewsletterToken("garbage")).toBeNull();
  });

  function newsletterDb(subs: Row[]) {
    return {
      ...baseTables(),
      newsletterSubscriber: {
        findUnique: async ({ where }: { where: Row }) => subs.find((s) => (where.id ? s.id === where.id : s.email === where.email)) ?? null,
        create: async ({ data }: { data: Row }) => {
          const row = { id: `sub${subs.length + 1}abcdefgh`, ...data };
          subs.push(row);
          return row;
        },
        update: async ({ where, data }: { where: Row; data: Row }) => Object.assign(subs.find((s) => s.id === where.id)!, data),
      },
    } as unknown as PrismaClient;
  }

  it("subscribes as pending, confirms from the email link, then one-click unsubscribes", async () => {
    const subs: Row[] = [];
    const db = newsletterDb(subs);
    const mail = sink();
    await subscribeNewsletter(db, { email: "Reader@Example.com" }, { email: mail, secret: SECRET, now: NOW });
    expect(subs[0]).toMatchObject({ email: "reader@example.com", status: "PENDING", digest: true, productUpdates: false });
    expect(mail.sent).toHaveLength(1);
    const link = /\/newsletter\/confirm\?token=([^\s"]+)/.exec(mail.sent[0]!.text)![1]!;
    const token = decodeURIComponent(link);

    // A second sign-up within minutes does not send another email.
    await subscribeNewsletter(db, { email: "reader@example.com" }, { email: mail, secret: SECRET, now: new Date(NOW.getTime() + 60_000) });
    expect(mail.sent).toHaveLength(1);

    const confirmed = await confirmNewsletter(db, token, { secret: SECRET, now: NOW });
    expect(confirmed.digest).toBe(true);
    expect(subs[0]).toMatchObject({ status: "ACTIVE", confirmedAt: NOW });
    expect(confirmed.email).not.toBe("reader@example.com");

    await expect(unsubscribeNewsletter(db, token, { secret: SECRET, now: NOW })).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    const unsub = createNewsletterToken({ id: subs[0]!.id as string, email: "reader@example.com", purpose: "unsub" }, SECRET);
    await unsubscribeNewsletter(db, unsub, { secret: SECRET, now: NOW });
    expect(subs[0]).toMatchObject({ status: "UNSUBSCRIBED", unsubscribedAt: NOW });
    await unsubscribeNewsletter(db, unsub, { secret: SECRET, now: NOW });
    expect(subs[0]?.status).toBe("UNSUBSCRIBED");
  });

  it("ignores bots that fill the hidden field", async () => {
    const subs: Row[] = [];
    const mail = sink();
    await subscribeNewsletter(newsletterDb(subs), { email: "bot@x.in", website: "spam" }, { email: mail, secret: SECRET, now: NOW });
    expect(subs).toHaveLength(0);
    expect(mail.sent).toHaveLength(0);
  });

  it("sends queued issues with one-click unsubscribe headers", async () => {
    const issue: Row = { id: "iss", kind: "PRODUCT_UPDATE", periodKey: "update-1", subject: "What's new", body: "Hello doctors.\n\nNew tools are here.", status: "QUEUED", cursor: null, createdAt: NOW, recipientCount: 0 };
    const mail = sink();
    const db = {
      ...baseTables(),
      newsletterIssue: {
        findFirst: async () => (issue.status === "QUEUED" || issue.status === "SENDING" ? issue : null),
        updateMany: async ({ data }: { data: Row }) => (Object.assign(issue, data), { count: 1 }),
        update: async ({ data }: { data: Row }) => {
          const { recipientCount, ...rest } = data as { recipientCount: { increment: number } };
          Object.assign(issue, rest);
          issue.recipientCount = (issue.recipientCount as number) + recipientCount.increment;
          return issue;
        },
      },
      newsletterSubscriber: { findMany: async () => [{ id: "s1abcdefgh", email: "doc@x.in" }] },
    } as unknown as PrismaClient;
    const sent = await sendQueuedNewsletter(db, NOW, mail, SECRET);
    expect(sent).toBe(1);
    expect(issue.status).toBe("SENT");
    expect(issue.recipientCount).toBe(1);
    const headers = mail.sent[0]!.headers!;
    expect(headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(headers["List-Unsubscribe"]).toMatch(/^<.*\/api\/v1\/newsletter\/unsubscribe\?token=.+>$/);
    expect(mail.sent[0]!.html).toContain("Unsubscribe");
    expect(listUnsubscribeHeaders("https://x/u")["List-Unsubscribe"]).toBe("<https://x/u>");
  });
});

/* ---------------- Article approval flow ---------------- */

describe("article approval flow", () => {
  it("follows draft → submitted → published, with send-back", () => {
    expect(nextArticleStatus("DRAFT", "submit")).toBe("SUBMITTED");
    expect(nextArticleStatus("SUBMITTED", "request_changes")).toBe("CHANGES_REQUESTED");
    expect(nextArticleStatus("CHANGES_REQUESTED", "submit")).toBe("SUBMITTED");
    expect(nextArticleStatus("SUBMITTED", "publish")).toBe("PUBLISHED");
    expect(nextArticleStatus("PUBLISHED", "unpublish")).toBe("DRAFT");
    expect(nextArticleStatus("PUBLISHED", "submit")).toBeNull();
    expect(nextArticleStatus("DRAFT", "request_changes")).toBeNull();
    expect(authorCanEdit("SUBMITTED")).toBe(false);
    expect(authorCanEdit("CHANGES_REQUESTED")).toBe(true);
  });

  it("counts reading time from the text", () => {
    expect(readingMinutes("<p>short</p>")).toBe(1);
    expect(readingMinutes(`<p>${"word ".repeat(1000)}</p>`)).toBe(5);
  });

  function articleDb(notifications: Row[]) {
    const articles: Row[] = [];
    const doctor = { id: "doc1", userId: "u-doc", verificationStatus: "APPROVED", isDemo: false };
    const view = (a: Row) => ({
      ...a,
      speciality: null,
      authorDoctor: { slug: "dr-a", displayName: "Dr. Asha", user: { name: "Asha" }, userId: "u-doc" },
      reviewerDoctor: null,
      updatedAt: NOW,
      submittedAt: (a.submittedAt as Date) ?? null,
      publishedAt: (a.publishedAt as Date) ?? null,
    });
    const db = {
      ...baseTables(notifications),
      doctorProfile: {
        findUnique: async ({ where }: { where: Row }) =>
          where.userId === "u-doc" || where.id === "doc1" ? doctor : null,
      },
      speciality: { findUnique: async () => ({ isActive: true }) },
      healthConcern: { findMany: async () => [] },
      healthArticle: {
        findUnique: async ({ where }: { where: Row }) => {
          const a = articles.find((x) => (where.id ? x.id === where.id : x.slug === where.slug));
          return a ? view(a) : null;
        },
        create: async ({ data }: { data: Row }) => {
          const row = { id: `art${articles.length + 1}`, status: "DRAFT", ...data };
          articles.push(row);
          return view(row);
        },
        update: async ({ where, data }: { where: Row; data: Row }) => view(Object.assign(articles.find((a) => a.id === where.id)!, data)),
      },
    } as unknown as PrismaClient;
    return { db, articles, doctor };
  }

  const draft = {
    title: "Keeping your heart healthy after forty",
    summary: "Simple daily habits that protect your heart, and when to see a doctor.",
    bodyHtml: `<p>${"Walk briskly for thirty minutes on most days and eat more vegetables. ".repeat(8)}</p><script>alert(1)</script><img src="x" onerror="alert(1)">`,
  };

  it("doctor drafts (sanitised), submits, editor publishes and the author hears about it", async () => {
    const notifications: Row[] = [];
    const { db, articles } = articleDb(notifications);
    const a = await createDoctorArticle(db, "u-doc", draft);
    expect(articles[0]!.bodyHtml).not.toMatch(/script|onerror/);
    expect(a.status).toBe("DRAFT");

    const submitted = await submitDoctorArticle(db, "u-doc", a.id, NOW);
    expect(submitted.status).toBe("SUBMITTED");
    await expect(updateDoctorArticle(db, "u-doc", a.id, draft)).rejects.toMatchObject({ code: "ARTICLE_LOCKED" });

    await expect(decideArticle(db, "admin", a.id, { action: "request_changes" }, NOW)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const back = await decideArticle(db, "admin", a.id, { action: "request_changes", note: "Add a section on diet." }, NOW);
    expect(back.status).toBe("CHANGES_REQUESTED");
    expect(back.reviewNote).toBe("Add a section on diet.");

    await updateDoctorArticle(db, "u-doc", a.id, { ...draft, title: "Keeping your heart healthy after 40" });
    await submitDoctorArticle(db, "u-doc", a.id, NOW);
    const live = await decideArticle(db, "admin", a.id, { action: "publish", reviewerDoctorId: "doc1" }, NOW);
    expect(live.status).toBe("PUBLISHED");
    expect(articles[0]!.publishedAt).toEqual(NOW);
    expect(articles[0]!.reviewedAt).toEqual(NOW);
    expect(notifications.map((n) => n.title)).toEqual(["Your article needs a few changes", "Your article is live"]);
  });

  it("only verified doctors can submit", async () => {
    const { db, doctor } = articleDb([]);
    const a = await createDoctorArticle(db, "u-doc", draft);
    doctor.verificationStatus = "PENDING_REVIEW";
    await expect(submitDoctorArticle(db, "u-doc", a.id, NOW)).rejects.toMatchObject({ code: "DOCTOR_NOT_VERIFIED" });
  });
});

/* ---------------- Emergency words ---------------- */

describe("emergency words", () => {
  it("spots emergencies and self-harm in English, Hinglish and Hindi", () => {
    expect(detectEmergencyText("I can't breathe properly")).toEqual({ emergency: true, selfHarm: false });
    expect(detectEmergencyText("papa ko seene mein dard hai")).toMatchObject({ emergency: true });
    expect(detectEmergencyText("सीने में दर्द हो रहा है")).toMatchObject({ emergency: true });
    expect(detectEmergencyText("I keep thinking about suicide")).toEqual({ emergency: true, selfHarm: true });
    expect(detectEmergencyText("Mild acne on my forehead")).toEqual({ emergency: false, selfHarm: false });
  });
});
