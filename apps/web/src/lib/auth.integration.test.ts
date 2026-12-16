import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  assertNoClientRoleEscalation,
  getMePayload,
  requireUserResourceAccess,
  AuthorizationError,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const emailA = `patient.a.${suffix}@example.com`;
const emailB = `patient.b.${suffix}@example.com`;
const password = "Password123!";

describe("auth integration", () => {
  let userAId = "";
  let userBId = "";

  beforeAll(async () => {
    const a = await auth.api.signUpEmail({
      body: { name: "Patient A", email: emailA, password },
    });
    const b = await auth.api.signUpEmail({
      body: { name: "Patient B", email: emailB, password },
    });
    userAId = a.user.id;
    userBId = b.user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [emailA, emailB] } },
    });
    await prisma.$disconnect();
  });

  it("provisions PATIENT role and profile on signup", async () => {
    const me = await getMePayload(prisma, userAId);
    expect(me).not.toBeNull();
    expect(me?.roles).toContain("PATIENT");
    expect(me?.patientProfileId).toBeTruthy();
  });

  it("rejects duplicate email signup", async () => {
    await expect(
      auth.api.signUpEmail({
        body: { name: "Dup", email: emailA, password },
      }),
    ).rejects.toBeTruthy();
  });

  it("signs in with valid credentials", async () => {
    const session = await auth.api.signInEmail({
      body: { email: emailA, password },
    });
    expect(session.user.email).toBe(emailA);
  });

  it("rejects unauthenticated profile access pattern", async () => {
    const me = await getMePayload(prisma, userAId);
    expect(me).not.toBeNull();
    expect(() =>
      requireUserResourceAccess(userAId, userBId, me!.roles),
    ).toThrow(AuthorizationError);
  });

  it("rejects client role escalation", () => {
    expect(() =>
      assertNoClientRoleEscalation(["SUPER_ADMIN"]),
    ).toThrow(AuthorizationError);
  });
});
