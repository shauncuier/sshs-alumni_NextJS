import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import prisma from "@/lib/prisma";
import { makeMember, resetDatabase } from "../helpers/db";
import { makeImage } from "../helpers/images";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user };
});

import { POST } from "@/app/api/admin/users/[id]/photo/route";
import { photoDiskPath } from "@/lib/events/souvenir-list";

const ORIGIN = "http://localhost:3000";
const upload = async (userId: string, image: Buffer) => {
  const fd = new FormData();
  fd.append("photo", new File([new Uint8Array(image)], "photo.jpg", { type: "image/jpeg" }));
  return POST(new Request(`${ORIGIN}/api/admin/users/${userId}/photo`, { method: "POST", body: fd, headers: { origin: ORIGIN } }), {
    params: Promise.resolve({ id: userId }),
  });
};
const exists = (p: string | null) => (p ? fs.stat(p).then(() => true, () => false) : Promise.resolve(false));

beforeEach(async () => {
  session.user = null;
  await resetDatabase();
});
afterAll(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});

describe("admins replace a member's photo (souvenir book, printed lists, ID card)", () => {
  it("an admin's photo becomes the member's profile photo and print master, and is logged", async () => {
    const member = await makeMember();
    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };

    const res = await upload(member.id, await makeImage(900, 1200));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.avatarUrl).toMatch(/^\/api\/media\/avatars\/[a-f0-9]{32}\/avatar\.webp$/);

    const profile = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: member.id } });
    expect(profile.avatarUrl).toBe(body.avatarUrl);
    expect(profile.avatarOriginalUrl).toMatch(/\/original\.jpg$/);
    // The souvenir zip reads the print master from disk.
    expect(await exists(photoDiskPath(profile.avatarOriginalUrl))).toBe(true);

    const log = await prisma.activityLog.findFirstOrThrow({ where: { action: "member.photo_replaced" } });
    expect(log.actorEmail).toBe(admin.email);
    expect(log.targetId).toBe(member.id);
    expect(log.summary).toContain(member.email);
  });

  it("only admins may do it; members, moderators, the treasurer and gate volunteers may not", async () => {
    const member = await makeMember();
    const before = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: member.id } });
    const image = await makeImage(800, 800);
    for (const role of ["ALUMNI", "MODERATOR", "TREASURER", "GATE"] as const) {
      const u = await makeMember({ role });
      session.user = { id: u.id, email: u.email, role };
      expect((await upload(member.id, image)).status, role).toBe(403);
    }
    session.user = null;
    expect((await upload(member.id, image)).status).toBe(403);
    const after = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: member.id } });
    expect(after.avatarUrl).toBe(before.avatarUrl);
  });

  it("refuses a photo that is too small, a missing file and an unknown member", async () => {
    const member = await makeMember();
    const admin = await makeMember({ role: "SUPER_ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "SUPER_ADMIN" };

    const small = await upload(member.id, await makeImage(300, 300));
    expect(small.status).toBe(400);
    expect((await small.json()).error).toMatch(/600/);

    const empty = new FormData();
    const none = await POST(new Request(`${ORIGIN}/api/admin/users/${member.id}/photo`, { method: "POST", body: empty, headers: { origin: ORIGIN } }), {
      params: Promise.resolve({ id: member.id }),
    });
    expect(none.status).toBe(400);

    expect((await upload("00000000-0000-0000-0000-000000000000", await makeImage(800, 800))).status).toBe(404);
    expect(await prisma.activityLog.count({ where: { action: "member.photo_replaced" } })).toBe(0);
  });
});
