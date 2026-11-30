import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import prisma from "@/lib/prisma";
import { makeEvent, resetDatabase } from "../helpers/db";
import { makeImage, makePdf } from "../helpers/images";
import { verifiedPhoneToken } from "../helpers/phone";
import { addStagedPiece, issueUploadPass, PIECE_BYTES, readStagedUpload, startStagedUpload, stagingRoot, type UploadKind } from "@/lib/media/staged-uploads";

vi.mock("@/lib/session-user", () => ({ getSessionUser: async () => null, isAdminRole: () => false }));

import { POST } from "@/app/api/events/[slug]/rsvp/route";

/**
 * The deadline-night rush (2026-11-30): many members joining at the same moment, and
 * phones on weak data sending the same form more than once.
 */
const ctx = { params: Promise.resolve({ slug: "jubilee" }) };
const post = (body: unknown) =>
  POST(new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), ctx);

async function stage(subject: string, kind: UploadKind, data: Buffer): Promise<string> {
  const { id } = await startStagedUpload({ subject, kind, size: data.length });
  for (let offset = 0; offset < data.length; offset += PIECE_BYTES) {
    await addStagedPiece({ id, subject, offset, bytes: data.subarray(offset, offset + PIECE_BYTES) });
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
  await resetDatabase();
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
  await makeEvent({ slug: "jubilee", isMembershipEvent: true, packages: [{ name: "General", price: 1000 }], paymentInstructions: "bKash 01XXXXXXXXX" });
});
afterAll(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});

/** Member `n` with their own phone, email, files and form id. */
async function member(n: number) {
  const phone = `01711${String(n).padStart(6, "0")}`;
  const subject = `phone:${phone}`;
  const [photoId, proofId, receiptId] = await Promise.all([stage(subject, "photo", photo), stage(subject, "proof", makePdf()), stage(subject, "receipt", receipt)]);
  return {
    formId: `load-test-form-${String(n).padStart(6, "0")}`,
    uploadPass: issueUploadPass(subject).pass,
    uploads: { photo: photoId, proof: proofId, receipt: receiptId },
    account: {
      fullName: `Load Member ${n}`,
      email: `load${n}@example.test`,
      password: "Member-Pw-2026",
      sscBatch: 2001,
      dateOfBirth: "1985-06-15",
      gender: "MALE",
      phoneVerificationToken: verifiedPhoneToken(`880${phone.slice(1)}`),
    },
    rsvp: { packageName: "General", paymentMethod: "bKash", transactionId: `LOADTRX${String(n).padStart(6, "0")}` },
    proof: { type: "SSC_MARKSHEET" },
  };
}

describe("the deadline-night rush", () => {
  it("takes 30 members uploading and joining at the same moment, each once, with every file", async () => {
    const forms = await Promise.all(Array.from({ length: 30 }, (_, i) => member(i + 1)));
    const started = Date.now();
    const answers = await Promise.all(forms.map((f) => post(f)));
    const took = Date.now() - started;
    const statuses = answers.map((r) => r.status);
    expect(statuses.filter((s) => s !== 201)).toEqual([]);
    expect(await prisma.user.count()).toBe(30);
    expect(await prisma.eventRegistration.count()).toBe(30);
    expect(await prisma.verificationRequest.count({ where: { proofFileUrl: { not: null } } })).toBe(30);
    expect(await prisma.alumniProfile.count({ where: { avatarUrl: { startsWith: "/api/media/avatars/" } } })).toBe(30);
    // Every held file went to its registration.
    expect(await fs.readdir(stagingRoot())).toEqual([]);
    console.info(`[join-load] 30 joins at once took ${took} ms`);
  }, 180_000);

  it("saves a form once when a phone sends it three times at once and again later", async () => {
    const form = await member(1);
    const answers = await Promise.all([post(form), post(form), post(form)]);
    const statuses = answers.map((r) => r.status).sort();
    // One saved it; the others were told to wait (the browser then asks again) or got its answer.
    expect(statuses.filter((s) => s === 201).length).toBeGreaterThanOrEqual(1);
    expect(statuses.every((s) => s === 201 || s === 409)).toBe(true);
    for (const r of answers.filter((a) => a.status === 409)) expect((await r.json()).code).toBe("SUBMISSION_IN_PROGRESS");
    // Asked again after it finished: the first answer, still one registration.
    const later = await post(form);
    expect(later.status).toBe(201);
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.eventRegistration.count()).toBe(1);
    expect(await prisma.activityLog.count({ where: { action: "member.joined" } })).toBe(1);
  }, 60_000);

  it("keeps a file whole when its pieces arrive twice and out of order from many phones at once", async () => {
    const data = Buffer.from(Array.from({ length: PIECE_BYTES * 4 + 77 }, (_, i) => (i * 31) % 256));
    const subjects = Array.from({ length: 20 }, (_, i) => `phone:01811${String(i).padStart(6, "0")}`);
    const ids = await Promise.all(subjects.map((s) => startStagedUpload({ subject: s, kind: "proof", size: data.length }).then((r) => r.id)));
    await Promise.all(
      subjects.map(async (subject, i) => {
        for (let offset = 0; offset < data.length; offset += PIECE_BYTES) {
          const bytes = data.subarray(offset, offset + PIECE_BYTES);
          // A lost answer: the same piece twice at once, plus one sent ahead of its turn.
          const ahead = offset + PIECE_BYTES < data.length ? addStagedPiece({ id: ids[i], subject, offset: offset + PIECE_BYTES, bytes: data.subarray(offset + PIECE_BYTES, offset + 2 * PIECE_BYTES) }).catch((e) => e) : null;
          await Promise.all([addStagedPiece({ id: ids[i], subject, offset, bytes }), addStagedPiece({ id: ids[i], subject, offset, bytes })]);
          await ahead;
        }
      })
    );
    for (const [i, subject] of subjects.entries()) {
      expect(Buffer.compare(await readStagedUpload({ id: ids[i], subject, kind: "proof" }), data)).toBe(0);
    }
  }, 120_000);
});
