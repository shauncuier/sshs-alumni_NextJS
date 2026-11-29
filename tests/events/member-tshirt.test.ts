import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { makeEvent, makeMember, resetDatabase } from "../helpers/db";
import { memberCanChangeTshirt } from "@/lib/events/tshirt-sizes";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user };
});

import { PUT } from "@/app/api/me/registrations/[id]/tshirt/route";
import { listMemberRegistrations } from "@/lib/events/registrations";

const ORIGIN = "http://localhost:3000";
const DAY = 24 * 60 * 60 * 1000;
const put = (regId: string, body: unknown) =>
  PUT(
    new Request(`${ORIGIN}/api/me/registrations/${regId}/tshirt`, {
      method: "PUT",
      body: JSON.stringify(body),
      headers: { origin: ORIGIN, "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id: regId }) }
  );

async function setup(event: Parameters<typeof makeEvent>[0] = {}, status: "CONFIRMED" | "PENDING_PAYMENT" | "CANCELLED" | "CHECKED_IN" = "CONFIRMED") {
  const ev = await makeEvent({ date: new Date(Date.now() + 30 * DAY), ...event });
  const member = await makeMember();
  const reg = await prisma.eventRegistration.create({ data: { eventId: ev.id, userId: member.id, totalFee: 1500, status, tshirtSize: "M" } });
  session.user = { id: member.id, email: member.email, role: "ALUMNI" };
  return { ev, member, reg };
}

beforeEach(async () => {
  session.user = null;
  await resetDatabase();
});

describe("when a member may change their T-shirt size", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  const event = { date: new Date("2026-12-26T00:00:00Z"), registrationDeadline: null };
  it("until the event day, while pending or confirmed", () => {
    expect(memberCanChangeTshirt({ status: "PENDING_PAYMENT" }, event, now)).toBe(true);
    expect(memberCanChangeTshirt({ status: "CONFIRMED" }, event, now)).toBe(true);
    expect(memberCanChangeTshirt({ status: "CONFIRMED" }, event, new Date("2026-12-26T12:00:00Z"))).toBe(true);
    expect(memberCanChangeTshirt({ status: "CONFIRMED" }, event, new Date("2026-12-27T00:00:01Z"))).toBe(false);
  });
  it("not after the registration deadline, once cancelled or once checked in", () => {
    expect(memberCanChangeTshirt({ status: "CONFIRMED" }, { ...event, registrationDeadline: new Date("2026-11-30T00:00:00Z") }, now)).toBe(false);
    expect(memberCanChangeTshirt({ status: "CANCELLED" }, event, now)).toBe(false);
    expect(memberCanChangeTshirt({ status: "CHECKED_IN" }, event, now)).toBe(false);
  });
});

describe("a member changes the T-shirt size on their own registration", () => {
  it("saves the new size, changes nothing else, logs it, and My Events shows it", async () => {
    const { member, reg } = await setup();
    const res = await put(reg.id, { size: "XL" });
    expect(res.status).toBe(200);

    const after = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id } });
    expect(after.tshirtSize).toBe("XL");
    expect(after.totalFee).toBe(1500);
    expect(after.status).toBe("CONFIRMED");

    const log = await prisma.activityLog.findFirstOrThrow({ where: { action: "registration.tshirt_changed_by_member" } });
    expect(log.actorEmail).toBe(member.email);
    expect(log.summary).toContain("from M to XL");

    const [mine] = await listMemberRegistrations(member.id);
    expect(mine.tshirtSize).toBe("XL");
    expect(mine.tshirtEditable).toBe(true);
  });

  it("refuses someone else's registration, a visitor and an unknown size", async () => {
    const { reg } = await setup();
    const other = await makeMember();
    session.user = { id: other.id, email: other.email, role: "ALUMNI" };
    expect((await put(reg.id, { size: "S" })).status).toBe(404);

    session.user = null;
    expect((await put(reg.id, { size: "S" })).status).toBe(401);

    const owner = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id }, include: { user: true } });
    session.user = { id: owner.userId, email: owner.user.email, role: "ALUMNI" };
    expect((await put(reg.id, { size: "4XL" })).status).toBe(400);
    expect((await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id } })).tshirtSize).toBe("M");
  });

  it("is locked after the registration deadline, and for cancelled or checked-in registrations", async () => {
    const late = await setup({ registrationDeadline: new Date(Date.now() - DAY) });
    expect((await put(late.reg.id, { size: "L" })).status).toBe(409);
    expect((await listMemberRegistrations(late.member.id))[0].tshirtEditable).toBe(false);

    for (const status of ["CANCELLED", "CHECKED_IN"] as const) {
      const { reg } = await setup({}, status);
      expect((await put(reg.id, { size: "L" })).status, status).toBe(409);
      expect((await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id } })).tshirtSize).toBe("M");
    }
  });
});
