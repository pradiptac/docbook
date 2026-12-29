import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import { adminSearch } from "./search";

const tag = `zqsearch${Date.now().toString(36)}`;

describe("admin search", () => {
  beforeAll(async () => {
    await prisma.user.create({ data: { id: tag, name: `Asha ${tag}`, email: `${tag}@example.com` } });
    await prisma.supportTicket.create({
      data: { userId: tag, email: `${tag}@example.com`, subject: `Help ${tag}`, body: "private words" },
    });
  });
  afterAll(async () => {
    await prisma.supportTicket.deleteMany({ where: { userId: tag } });
    await prisma.user.deleteMany({ where: { id: tag } });
  });

  it("finds a person and their ticket, in any letter case, without the ticket's text", async () => {
    const hits = await adminSearch(prisma, ` ${tag.toUpperCase()} `);
    expect(hits.map((h) => h.kind).sort()).toEqual(["ticket", "user"]);
    expect(hits.find((h) => h.kind === "user")?.href).toBe(`/admin/users?q=${encodeURIComponent(`${tag}@example.com`)}`);
    expect(JSON.stringify(hits)).not.toContain("private words");
  });

  it("returns nothing for one letter or no match", async () => {
    expect(await adminSearch(prisma, "a")).toEqual([]);
    expect(await adminSearch(prisma, `${tag}-nobody`)).toEqual([]);
  });

  it("treats % and _ as plain letters", async () => {
    expect((await adminSearch(prisma, `${tag.slice(0, 6)}%`)).length).toBe(0);
  });
});
