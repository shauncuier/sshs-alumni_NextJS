import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { makeMember, resetDatabase } from "../helpers/db";
import { makeImage } from "../helpers/images";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user, getMemberSession: async () => (session.user ? { user: session.user } : null) };
});

import { processAvatar, removeAvatarDir, saveAvatar } from "@/lib/media/avatars";
import { updateUser } from "@/lib/admin/users";
import { applyToJob, getPublicJob, listOpenJobs } from "@/lib/jobs";
import { createRequest, listApprovedMentors } from "@/lib/mentorship";
import { GET as directory } from "@/app/api/alumni/route";
import { GET as profileRoute } from "@/app/api/alumni/[id]/route";
import { GET as avatarFile } from "@/app/api/media/avatars/[id]/[file]/route";

const dirs: string[] = [];
afterAll(async () => {
  for (const d of dirs) await removeAvatarDir(d);
});

beforeEach(async () => {
  session.user = null;
  await resetDatabase();
});

async function setUp() {
  const admin = await makeMember({ role: "ADMIN", email: "boss@example.test" });
  const actor = { id: admin.id, email: admin.email, role: "ADMIN" };
  const kept = await makeMember();
  const gone = await makeMember();
  const saved = await saveAvatar(await processAvatar(await makeImage(800, 800)));
  dirs.push(saved.dir);
  const profile = await prisma.alumniProfile.update({ where: { userId: gone.id }, data: { avatarUrl: saved.avatarUrl, slug: "gone-member-2000" } });
  const mentor = (userId: string, email: string) =>
    prisma.mentor.create({
      data: { userId, email, name: email, designation: "Engineer", organization: "Org", domain: "Software & AI", locationCity: "Chattogram", bio: "Happy to help.", availableDays: [], skills: [], topicsOffered: ["CV review"], status: "APPROVED" },
    });
  const job = (postedById: string, email: string) =>
    prisma.job.create({
      data: {
        title: "Engineer", company: "Org", location: "Chattogram", workplaceType: "Hybrid", jobType: "Full-time", department: "Engineering",
        experienceLevel: "Entry Level", description: "Build things.", requirements: [], benefits: [], deadline: new Date(Date.now() + 30 * 86_400_000),
        status: "APPROVED", postedById, postedByEmail: email, postedByName: email,
      },
    });
  await mentor(kept.id, kept.email);
  const goneMentor = await mentor(gone.id, gone.email);
  await job(kept.id, kept.email);
  const goneJob = await job(gone.id, gone.email);
  await updateUser(actor, gone.id, { action: "disable" });
  return { actor, kept, gone, profile, photoId: saved.id, goneMentor, goneJob };
}

const fetchPhoto = (id: string) =>
  avatarFile(new Request(`http://x/api/media/avatars/${id}/avatar.webp`), { params: Promise.resolve({ id, file: "avatar.webp" }) });

describe("a disabled account leaves the public pages", () => {
  it("is left out of the directory (and so the batch pages) and its profile is not found", async () => {
    const { actor, kept, gone, profile } = await setUp();
    const body = await (await directory(new Request("http://x/api/alumni"))).json();
    expect(body.alumni.map((a: { userId: string }) => a.userId)).not.toContain(gone.id);
    expect(body.alumni.map((a: { userId: string }) => a.userId)).toContain(kept.id);
    expect(body.total).toBe(2); // the admin and the kept member

    for (const id of [profile.slug!, profile.id, gone.id]) {
      const res = await profileRoute(new Request(`http://x/api/alumni/${id}`), { params: Promise.resolve({ id }) });
      expect(res.status).toBe(404);
    }

    // Enabled again: back in the directory.
    await updateUser(actor, gone.id, { action: "enable" });
    const again = await (await directory(new Request("http://x/api/alumni"))).json();
    expect(again.alumni.map((a: { userId: string }) => a.userId)).toContain(gone.id);
  });

  it("hides its photo from everyone but admins", async () => {
    const { actor, kept, photoId } = await setUp();
    expect((await fetchPhoto(photoId)).status).toBe(404);
    session.user = { id: kept.id, email: kept.email, role: "ALUMNI" };
    expect((await fetchPhoto(photoId)).status).toBe(404);
    session.user = actor;
    const res = await fetchPhoto(photoId);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("drops its mentor card and job posts, and nobody can request or apply", async () => {
    const { kept, goneMentor, goneJob } = await setUp();
    expect((await listApprovedMentors()).map((m) => m.name)).toEqual([kept.email]);
    expect((await listOpenJobs()).map((j) => j.id)).not.toContain(goneJob.id);
    expect(await listOpenJobs()).toHaveLength(1);
    expect(await getPublicJob(goneJob.id)).toBeNull();

    await expect(createRequest({ id: kept.id, email: kept.email, role: "ALUMNI" }, { mentorId: goneMentor.id, topic: "CV review" })).rejects.toMatchObject({ status: 404 });
    await expect(applyToJob(goneJob.id, { applicantName: "Nabil", applicantEmail: "nabil@example.test" }, null)).rejects.toMatchObject({ status: 404 });
  });
});
