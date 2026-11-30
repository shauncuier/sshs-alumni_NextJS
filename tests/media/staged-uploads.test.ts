import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import { resetDatabase } from "../helpers/db";
import { verifiedEmailToken, verifiedPhoneToken } from "../helpers/phone";
import { setOtpRequired } from "@/lib/otp-setting";
import {
  cleanStagedUploads,
  issueUploadPass,
  PIECE_BYTES,
  readStagedUpload,
  readUploadPass,
  stagingRoot,
  UPLOAD_PASS_HOURS,
} from "@/lib/media/staged-uploads";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user };
});

import { POST as passRoute } from "@/app/api/uploads/pass/route";
import { POST as startRoute } from "@/app/api/uploads/route";
import { GET as statusRoute, POST as pieceRoute } from "@/app/api/uploads/[id]/route";

const ORIGIN = "http://localhost:3000";
const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: "POST",
  body: JSON.stringify(body),
  headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
});
const getPass = async (verification: unknown = null) => passRoute(new Request(`${ORIGIN}/api/uploads/pass`, json({ verification })));
const start = (pass: string, kind: string, size: number) => startRoute(new Request(`${ORIGIN}/api/uploads`, json({ kind, size }, { "x-upload-pass": pass })));
const piece = (pass: string, id: string, offset: number, bytes: Uint8Array) =>
  pieceRoute(
    new Request(`${ORIGIN}/api/uploads/${id}?offset=${offset}`, { method: "POST", body: new Uint8Array(bytes), headers: { origin: ORIGIN, "x-upload-pass": pass } }),
    { params: Promise.resolve({ id }) }
  );
const status = (pass: string, id: string) =>
  statusRoute(new Request(`${ORIGIN}/api/uploads/${id}`, { headers: { "x-upload-pass": pass } }), { params: Promise.resolve({ id }) });

beforeEach(async () => {
  session.user = null;
  await resetDatabase();
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});
afterAll(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});

describe("upload passes", () => {
  it("are issued after the phone or email code, or to a signed-in member", async () => {
    const byPhone = await getPass({ via: "phone", token: verifiedPhoneToken() });
    expect(byPhone.status).toBe(200);
    expect(readUploadPass((await byPhone.json()).pass)).toBe("phone:01711000111");

    const byEmail = await getPass({ via: "email", token: verifiedEmailToken("New@Example.test") });
    expect(readUploadPass((await byEmail.json()).pass)).toBe("email:new@example.test");

    session.user = { id: "member-1", email: "m@example.test", role: "ALUMNI" };
    expect(readUploadPass((await (await getPass()).json()).pass)).toBe("user:member-1");
  });

  it("are refused without a verified contact while the site asks for a code, and given to anyone while it does not", async () => {
    const refused = await getPass();
    expect(refused.status).toBe(401);
    expect((await refused.json()).code).toBe("CONTACT_NOT_VERIFIED");
    expect((await getPass({ via: "phone", token: "forged" })).status).toBe(400);

    await setOtpRequired(false, "admin@example.test");
    const open = await getPass();
    expect(open.status).toBe(200);
    expect(readUploadPass((await open.json()).pass)).toMatch(/^open:[a-f0-9]{32}$/);
  });

  it("stop working when they run out or are tampered with", () => {
    const now = Date.now();
    const { pass } = issueUploadPass("phone:01711000111", now);
    expect(readUploadPass(pass, now + (UPLOAD_PASS_HOURS - 1) * 3_600_000)).toBe("phone:01711000111");
    expect(() => readUploadPass(pass, now + UPLOAD_PASS_HOURS * 3_600_000 + 1)).toThrow(/ran out/);
    expect(() => readUploadPass(pass.slice(0, -2) + (pass.endsWith("A") ? "BB" : "AA"), now)).toThrow(/ran out/);
    expect(() => readUploadPass(undefined, now)).toThrow(/ran out/);
  });
});

describe("sending a file in pieces", () => {
  const file = new Uint8Array(PIECE_BYTES * 2 + 1000).map((_, i) => i % 251);
  const pass = () => issueUploadPass("phone:01711000111").pass;

  it("puts the pieces together, accepts a piece sent twice, and says how much has arrived", async () => {
    const p = pass();
    const started = await start(p, "proof", file.length);
    expect(started.status).toBe(201);
    const { id, pieceBytes } = await started.json();
    expect(id).toMatch(/^[a-f0-9]{32}$/);
    expect(pieceBytes).toBe(PIECE_BYTES);

    expect(await (await piece(p, id, 0, file.subarray(0, PIECE_BYTES))).json()).toMatchObject({ received: PIECE_BYTES, complete: false });
    // The answer to that piece got lost and the browser sends it again: nothing changes.
    expect(await (await piece(p, id, 0, file.subarray(0, PIECE_BYTES))).json()).toMatchObject({ received: PIECE_BYTES });
    // A piece past what arrived is refused; the browser asks where to go on from.
    const ahead = await piece(p, id, PIECE_BYTES * 2, file.subarray(PIECE_BYTES * 2));
    expect(ahead.status).toBe(409);
    expect((await ahead.json()).code).toBe("UPLOAD_OFFSET");
    expect(await (await status(p, id)).json()).toEqual({ received: PIECE_BYTES, size: file.length, complete: false });

    // Not finished yet: a form cannot use it.
    await expect(readStagedUpload({ id, subject: "phone:01711000111", kind: "proof" })).rejects.toMatchObject({ code: "UPLOAD_INCOMPLETE" });

    // A piece that overlaps what arrived only adds the new part.
    const back = PIECE_BYTES - 10;
    expect(await (await piece(p, id, back, file.subarray(back, back + PIECE_BYTES))).json()).toMatchObject({ received: back + PIECE_BYTES });
    expect(await (await piece(p, id, back + PIECE_BYTES, file.subarray(back + PIECE_BYTES))).json()).toMatchObject({ received: file.length, complete: true });
    const saved = await readStagedUpload({ id, subject: "phone:01711000111", kind: "proof" });
    expect(Buffer.compare(saved, Buffer.from(file))).toBe(0);
  });

  it("keeps each upload to its own pass and kind", async () => {
    const p = pass();
    const { id } = await (await start(p, "photo", 10)).json();
    await piece(p, id, 0, new Uint8Array(10));
    const other = issueUploadPass("phone:01811000222").pass;
    expect((await status(other, id)).status).toBe(404);
    expect((await piece(other, id, 0, new Uint8Array(10))).status).toBe(404);
    await expect(readStagedUpload({ id, subject: "phone:01811000222", kind: "photo" })).rejects.toMatchObject({ code: "UPLOAD_NOT_FOUND" });
    await expect(readStagedUpload({ id, subject: "phone:01711000111", kind: "receipt" })).rejects.toMatchObject({ code: "UPLOAD_NOT_FOUND" });
    expect((await status(p, "../../etc")).status).toBe(404);
    // No phone number is written in the holding folder.
    const meta = await fs.readFile(path.join(stagingRoot(), id, "meta.json"), "utf8");
    expect(meta).not.toMatch(/01711000111/);
  });

  it("refuses files over the size of their kind, unknown kinds, oversized pieces and no pass", async () => {
    const p = pass();
    const big = await start(p, "photo", 5 * 1024 * 1024 + 1);
    expect(big.status).toBe(400);
    expect((await big.json()).code).toBe("UPLOAD_TOO_LARGE");
    expect((await start(p, "proof", 10 * 1024 * 1024)).status).toBe(201);
    expect((await start(p, "script", 10)).status).toBe(400);
    expect((await start(p, "photo", 0)).status).toBe(400);
    expect((await start("", "photo", 10)).status).toBe(401);

    const { id } = await (await start(p, "receipt", PIECE_BYTES * 3)).json();
    expect((await piece(p, id, 0, new Uint8Array(PIECE_BYTES + 1))).status).toBe(413);
    // Past the declared size.
    const small = await (await start(p, "receipt", 10)).json();
    expect((await piece(p, small.id, 0, new Uint8Array(11))).status).toBe(400);
  });

  it("removes what no form used after 24 hours", async () => {
    const p = pass();
    const { id } = await (await start(p, "photo", 10)).json();
    expect(await cleanStagedUploads(Date.now() + 23 * 3_600_000)).toBe(0);
    expect(await cleanStagedUploads(Date.now() + 25 * 3_600_000)).toBe(1);
    await expect(fs.stat(path.join(stagingRoot(), id))).rejects.toThrow();
  });
});
