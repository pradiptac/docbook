import { describe, expect, it } from "vitest";
import { MAX_PROFILE_FAQS } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { parseDoctorProfileExtras } from "./profile-extras";

const faq = (n: number) => ({ question: `Question number ${n}?`, answer: `A clear answer ${n}.` });

describe("doctor profile details validation", () => {
  it("accepts up to five FAQs and fills missing lists", () => {
    const parsed = parseDoctorProfileExtras({
      faqs: Array.from({ length: MAX_PROFILE_FAQS }, (_, i) => faq(i)),
    });
    expect(parsed.faqs).toHaveLength(5);
    expect(parsed.educations).toEqual([]);
    expect(parsed.memberships).toEqual([]);
  });

  it("refuses a sixth FAQ", () => {
    expect(() =>
      parseDoctorProfileExtras({ faqs: Array.from({ length: 6 }, (_, i) => faq(i)) }),
    ).toThrowError(/up to 5/);
  });

  it("refuses too-short questions and answers with a 400", () => {
    try {
      parseDoctorProfileExtras({ faqs: [{ question: "Hi", answer: "ok" }] });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(AuthorizationError);
      expect((e as AuthorizationError).status).toBe(400);
      expect((e as AuthorizationError).message).toMatch(/^faqs\.0\.question/);
    }
  });

  it("checks timeline years and trims text", () => {
    expect(() =>
      parseDoctorProfileExtras({
        experiences: [{ role: "Consultant", organisation: "City Hospital", startYear: 2020, endYear: 2018 }],
      }),
    ).toThrowError(/before the start year/);
    const ok = parseDoctorProfileExtras({
      experiences: [{ role: "  Consultant ", organisation: "City Hospital", city: "", startYear: 2018 }],
      awards: [{ title: "Best young doctor", awardedBy: "", year: 2021 }],
    });
    expect(ok.experiences[0]).toMatchObject({ role: "Consultant", city: null, startYear: 2018 });
    expect(ok.awards[0]?.awardedBy).toBeNull();
  });
});
