import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import prisma from "@/lib/prisma";
import { makeEvent, makeMember, resetDatabase } from "../helpers/db";
import { makeImage, makePdf } from "../helpers/images";
import { verifiedPhoneToken } from "../helpers/phone";
import { addStagedPiece, issueUploadPass, PIECE_BYTES, startStagedUpload, stagingRoot, type UploadKind } from "@/lib/media/staged-uploads";
import { cleanSubmissions } from "@/lib/submit-once";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", () => ({ getSessionUser: async () => session.user, isAdminRole: () => false }));

import { POST } from "@/app/api/events/[slug]/rsvp/route";

const PHONE = "phone:01711000111";
const ctx = { params: Promise.resolve({ slug: "jubilee" }) };
const post = (body: unknown) =>
  POST(new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), ctx);
const jubilee = () => makeEvent({ slug: "jubilee", isMembershipEvent: true, packages: [{ name: "General", price: 1000 }], paymentInstructions: "bKash 01XXXXXXXXX" });

/** Sends `data` the way the browser does: started, then in pieces. */
async function stage(subject: string, kind: UploadKind, data: Buffer, { finish = true } = {}): Promise<string> {
  const { id } = await startStagedUpload({ subject, kind, size: data.length });
  const end = finish ? data.length : Math.floor(data.length / 2);
  for (let offset = 0; offset < end; offset += PIECE_BYTES) {
    await addStagedPiece({ id, subject, offset, bytes: data.subarray(offset, Math.min(end, offset + PIECE_BYTES)) });
  }
  return id;
}

let photo: Buffer;
let receipt: Buffer;
beforeAll(async () => {
  photo = await makeImage(800, 800);
  receipt = await makeImage(600, 1200);
});
beforeEach(async () => {
  session.user = null;
  await resetDatabase();
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});
afterAll(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});

async function joinBody(formId = "form-0123456789abcdef", subject = PHONE) {
  return {
    formId,
    uploadPass: issueUploadPass(subject).pass,
    uploads: { photo: await stage(subject, "photo", photo), proof: await stage(subject, "proof", makePdf()), receipt: await stage(subject, "receipt", receipt) },
    account: { fullName: "New Member", email: "new@example.test", password: "Member-Pw-2026", sscBatch: 2001, dateOfBirth: "1985-06-15", gender: "MALE", phoneVerificationToken: verifiedPhoneToken() },
    rsvp: { packageName: "General", paymentMethod: "bKash", transactionId: "TRX123456" },
    proof: { type: "SSC_MARKSHEET" },
  };
}

describe("joining with files sent ahead in pieces", () => {
  it("saves the account, photo, proof and screenshot, and clears the holding folder", async () => {
    await jubilee();
    const res = await post(await joinBody());
    expect(res.status).toBe(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "new@example.test" }, include: { verificationRequests: true, eventRegistrations: true, profile: true } });
    expect(user.profile?.avatarUrl).toMatch(/^\/api\/media\/avatars\//);
    expect(user.verificationRequests[0].proofFileUrl).toMatch(/^\/api\/media\/proofs\/[a-f0-9]{32}\/document\.pdf$/);
    expect(user.eventRegistrations[0].notes).toMatch(/\[Payment Screenshot: \/api\/media\/receipts\//);
    expect(await fs.readdir(stagingRoot())).toEqual([]);
  });

  it("gives the first answer back when the same form arrives again, registering once", async () => {
    await jubilee();
    const body = await joinBody();
    const first = await post(body);
    expect(first.status).toBe(201);
    // The answer got lost; the browser sends the very same form again.
    const again = await post(body);
    expect(again.status).toBe(201);
    expect(await again.json()).toEqual(await first.json());
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.eventRegistration.count()).toBe(1);
    expect(await prisma.activityLog.count({ where: { action: "member.joined" } })).toBe(1);
    // Kept answers go after 24 hours.
    expect(await cleanSubmissions(Date.now() + 25 * 3_600_000)).toBe(1);
  });

  it("lets a refused form be fixed and sent again with the same form id", async () => {
    await jubilee();
    const body = await joinBody();
    const refused = await post({ ...body, proof: { type: null } });
    expect(refused.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
    // The files are still waiting, so the fixed form goes through.
    const fixed = await post(body);
    expect(fixed.status).toBe(201);
  });

  it("refuses files uploaded for another phone number, someone else's pass, or a half-sent file", async () => {
    await jubilee();
    const other = await joinBody("form-other-number-0001", "phone:01811000222");
    const res = await post(other);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("UPLOAD_PASS_MISMATCH");

    // The right pass, but upload ids that belong to another subject.
    const body = await joinBody("form-stolen-ids-000001");
    body.uploads.photo = await stage("phone:01811000222", "photo", photo);
    expect((await post(body)).status).toBe(404);

    const half = await joinBody("form-half-sent-0000001");
    half.uploads.proof = await stage(PHONE, "proof", Buffer.alloc(PIECE_BYTES * 3, 1), { finish: false });
    const incomplete = await post(half);
    expect(incomplete.status).toBe(409);
    expect((await incomplete.json()).code).toBe("UPLOAD_INCOMPLETE");

    const noPass = await joinBody("form-no-pass-000000001");
    expect((await post({ ...noPass, uploadPass: undefined })).status).toBe(401);
    expect(await prisma.user.count()).toBe(0);
  });

  it("takes a signed-in member's payment screenshot, and ignores a photo or proof they name", async () => {
    // An event for members (joining only applies to people who are not members yet).
    await makeEvent({ slug: "jubilee", packages: [{ name: "General", price: 1000 }], paymentInstructions: "bKash 01XXXXXXXXX" });
    const member = await makeMember();
    session.user = { id: member.id, email: member.email, role: "ALUMNI" };
    const subject = `user:${member.id}`;
    const res = await post({
      formId: "form-member-receipt-01",
      uploadPass: issueUploadPass(subject).pass,
      uploads: { receipt: await stage(subject, "receipt", receipt), photo: "0".repeat(32) },
      rsvp: { packageName: "General", paymentMethod: "bKash", transactionId: "TRX999999" },
    });
    expect(res.status).toBe(201);
    const reg = await prisma.eventRegistration.findFirstOrThrow({ where: { userId: member.id } });
    expect(reg.notes).toMatch(/\[Payment Screenshot: \/api\/media\/receipts\//);

    // Another member's pass cannot be used for this member's form.
    const otherSubject = "user:someone-else";
    await prisma.eventRegistration.deleteMany();
    const stolen = await post({
      formId: "form-member-receipt-02",
      uploadPass: issueUploadPass(otherSubject).pass,
      uploads: { receipt: await stage(otherSubject, "receipt", receipt) },
      rsvp: { packageName: "General", paymentMethod: "bKash", transactionId: "TRX999998" },
    });
    expect(stolen.status).toBe(400);
  });
});
