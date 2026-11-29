import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { makeEvent, makeMember, resetDatabase } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user };
});

import { PUT } from "@/app/api/admin/events/[id]/registrations/[regId]/tshirt/route";

const ORIGIN = "http://localhost:3000";
const put = (eventId: string, regId: string, body: unknown) =>
  PUT(
    new Request(`${ORIGIN}/api/admin/events/${eventId}/registrations/${regId}/tshirt`, {
      method: "PUT",
      body: JSON.stringify(body),
      headers: { origin: ORIGIN, "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id: eventId, regId }) }
  );

async function setup() {
  const event = await makeEvent();
  const member = await makeMember();
  const reg = await prisma.eventRegistration.create({
    data: { eventId: event.id, userId: member.id, totalFee: 1500, status: "CONFIRMED", tshirtSize: "L" },
  });
  return { event, member, reg };
}

beforeEach(async () => {
  session.user = null;
  await resetDatabase();
});

describe("admins change a registration's T-shirt size", () => {
  it("an admin changes the size; nothing else on the registration changes, and it is logged", async () => {
    const { event, member, reg } = await setup();
    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };

    const res = await put(event.id, reg.id, { size: "XXL" });
    expect(res.status).toBe(200);
    expect((await res.json()).tshirtSize).toBe("XXL");

    const after = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id } });
    expect(after.tshirtSize).toBe("XXL");
    expect(after.totalFee).toBe(1500);
    expect(after.status).toBe("CONFIRMED");

    const log = await prisma.activityLog.findFirstOrThrow({ where: { action: "registration.tshirt_changed" } });
    expect(log.actorEmail).toBe(admin.email);
    expect(log.targetId).toBe(reg.id);
    expect(log.summary).toContain("from L to XXL");
    expect(member.id).toBeTruthy();
  });

  it("the same size again saves nothing new and writes no log", async () => {
    const { event, reg } = await setup();
    const admin = await makeMember({ role: "SUPER_ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "SUPER_ADMIN" };
    expect((await put(event.id, reg.id, { size: "L" })).status).toBe(200);
    expect(await prisma.activityLog.count({ where: { action: "registration.tshirt_changed" } })).toBe(0);
  });

  it("refuses an unknown size, a registration of another event and an unknown registration", async () => {
    const { event, reg } = await setup();
    const other = await makeEvent();
    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };

    expect((await put(event.id, reg.id, { size: "XXXL" })).status).toBe(400);
    expect((await put(event.id, reg.id, {})).status).toBe(400);
    expect((await put(other.id, reg.id, { size: "M" })).status).toBe(404);
    expect((await put(event.id, "00000000-0000-0000-0000-000000000000", { size: "M" })).status).toBe(404);
    expect((await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id } })).tshirtSize).toBe("L");
  });

  it("only admins may do it; members, moderators, the treasurer, gate volunteers and visitors may not", async () => {
    const { event, reg } = await setup();
    for (const role of ["ALUMNI", "MODERATOR", "TREASURER", "GATE"] as const) {
      const u = await makeMember({ role });
      session.user = { id: u.id, email: u.email, role };
      expect((await put(event.id, reg.id, { size: "S" })).status, role).toBe(403);
    }
    session.user = null;
    expect((await put(event.id, reg.id, { size: "S" })).status).toBe(403);
    expect((await prisma.eventRegistration.findUniqueOrThrow({ where: { id: reg.id } })).tshirtSize).toBe("L");
  });
});
