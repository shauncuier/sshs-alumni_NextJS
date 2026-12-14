import { beforeEach, expect, it } from "vitest";
import prisma from "@/lib/prisma";
import { makeMember, resetDatabase } from "../helpers/db";
import { GET as directory } from "@/app/api/alumni/route";

beforeEach(async () => {
  await resetDatabase();
});

it("lists seniors first: oldest SSC batch, then by name", async () => {
  const members = [
    { name: "Karim", batch: 2010 },
    { name: "Rahim", batch: 1990 },
    { name: "Abul", batch: 2010 },
    { name: "Jamal", batch: 1999 },
  ];
  for (const m of members) {
    const { id } = await makeMember();
    await prisma.alumniProfile.update({ where: { userId: id }, data: { fullName: m.name, sscBatch: m.batch } });
  }
  const { alumni } = await (await directory(new Request("http://x/api/alumni"))).json();
  expect(alumni.map((a: { fullName: string; sscBatch: number }) => `${a.sscBatch} ${a.fullName}`)).toEqual([
    "1990 Rahim",
    "1999 Jamal",
    "2010 Abul",
    "2010 Karim",
  ]);
});

it("pages through the whole directory and reports the real total, not just one page", async () => {
  // 2026-11-29: 116 verified members, the page showed 100 (one page, no way to see more).
  for (const [i, name] of ["A", "B", "C", "D", "E"].entries()) {
    const { id } = await makeMember();
    await prisma.alumniProfile.update({ where: { userId: id }, data: { fullName: name, sscBatch: 2000 + i } });
  }
  const page = async (query: string) => (await directory(new Request(`http://x/api/alumni?${query}`))).json();

  const first = await page("limit=2");
  expect(first.alumni.map((a: { fullName: string }) => a.fullName)).toEqual(["A", "B"]);
  expect(first.total).toBe(5);
  expect(first.hasMore).toBe(true);

  const second = await page("limit=2&offset=2");
  expect(second.alumni.map((a: { fullName: string }) => a.fullName)).toEqual(["C", "D"]);
  expect(second.hasMore).toBe(true);

  const last = await page("limit=2&offset=4");
  expect(last.alumni.map((a: { fullName: string }) => a.fullName)).toEqual(["E"]);
  expect(last.total).toBe(5);
  expect(last.hasMore).toBe(false);

  // Filters count only the matching members.
  const filtered = await page("batch=2003");
  expect(filtered.total).toBe(1);
  // Nonsense offsets are treated as 0.
  expect((await page("limit=2&offset=-5")).alumni[0].fullName).toBe("A");
});

it("search finds members by SSC year and by Bangla name", async () => {
  // 2026-12-14: home search only knew the oldest 200 members and never matched Bangla names.
  const people = [
    { name: "Rahim", bn: "রহিম", batch: 1995 },
    { name: "Karim", bn: "করিম", batch: 2008 },
  ];
  for (const p of people) {
    const { id } = await makeMember();
    await prisma.alumniProfile.update({
      where: { userId: id },
      data: { fullName: p.name, fullNameBn: p.bn, sscBatch: p.batch },
    });
  }
  const names = async (q: string) =>
    (await (await directory(new Request(`http://x/api/alumni?q=${encodeURIComponent(q)}`))).json()).alumni.map(
      (a: { fullName: string }) => a.fullName
    );
  expect(await names("2008")).toEqual(["Karim"]);
  expect(await names("রহিম")).toEqual(["Rahim"]);
  expect(await names("kar")).toEqual(["Karim"]);
});
