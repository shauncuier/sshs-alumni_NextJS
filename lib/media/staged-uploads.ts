/**
 * Files sent in small pieces before the join form itself (2026-11-30).
 *
 * The join form used to send the photo, the proof and the payment screenshot together
 * with the details in one request. On weak mobile data that request could take longer
 * than Cloudflare waits (about 228 s; Hostinger's web server holds the whole body before
 * the app sees it), and the member saw "connection dropped" with nothing saved.
 *
 * Now the browser sends each file as soon as it is chosen, in pieces of PIECE_BYTES, and
 * resumes from what the server already has after a drop (lib/media/piece-upload.ts).
 * The form then sends only the details and the upload ids, a few KB.
 *
 * Security:
 * - Uploading needs an upload pass (sealed, UPLOAD_PASS_HOURS): issued to a signed-in
 *   member, or after the phone or email code was verified, or to anyone only while the
 *   site does not ask for a code (Admin → Settings). Each upload belongs to its pass's
 *   subject; another pass sees it as missing.
 * - Sizes are capped per kind (the same caps as before) and the holding folder as a whole.
 * - Files wait in a private folder (uploads/.staging, never served) and are checked
 *   (real image or PDF) by the same code as before when the form is sent. What no form
 *   uses is removed after STAGED_HOURS by cleanStagedUploads (instrumentation.ts).
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/app-error";
import { openJson, sealJson } from "@/lib/sealed-token";
import { AVATAR_LIMITS, uploadsRoot } from "./avatars";
import { PROOF_LIMITS } from "./proofs";
import { RECEIPT_MAX_BYTES } from "./receipts";

export type UploadKind = "photo" | "proof" | "receipt";
export const UPLOAD_KINDS: readonly UploadKind[] = ["photo", "proof", "receipt"];
export const UPLOAD_MAX_BYTES: Record<UploadKind, number> = {
  photo: AVATAR_LIMITS.maxBytes,
  proof: PROOF_LIMITS.maxBytes,
  receipt: RECEIPT_MAX_BYTES,
};
/** One piece: a few seconds even on 2G, far under any proxy timeout. */
export const PIECE_BYTES = 256 * 1024;
export const UPLOAD_PASS_HOURS = 6;
export const STAGED_HOURS = 24;
/** Everything waiting together; a flood of uploads stops here instead of filling the disk. */
export const STAGING_CAP_BYTES = 1024 * 1024 * 1024;

const HOUR = 60 * 60_000;
const PASS_PURPOSE = "upload-pass-v1";
const ID_PATTERN = /^[a-f0-9]{32}$/;
const DATA = "data.bin";
const META = "meta.json";

type Meta = { subject: string; kind: UploadKind; size: number; createdAt: number };
type PassBody = { s: string; e: number };

export function stagingRoot(): string {
  return path.join(uploadsRoot(), ".staging");
}

/** Who an upload belongs to, as stored on disk: a hash, so no phone or email sits in the folder. */
function subjectKey(subject: string): string {
  return crypto.createHash("sha256").update(`upload-subject:${subject}`).digest("hex");
}

const passExpired = () =>
  new AppError("UPLOAD_PASS_INVALID", 401, "Your upload session ran out. Please choose the file again.");
const missing = () => new AppError("UPLOAD_NOT_FOUND", 404, "This upload is no longer here. Please choose the file again.");

/** A pass for `subject` ("user:<id>", "phone:<01…>", "email:<…>" or "open:<random>"). */
export function issueUploadPass(subject: string, now = Date.now()): { pass: string; expiresAt: number } {
  const expiresAt = now + UPLOAD_PASS_HOURS * HOUR;
  return { pass: sealJson(PASS_PURPOSE, { s: subject, e: expiresAt } satisfies PassBody), expiresAt };
}

/** The subject of a valid pass, or throws 401 UPLOAD_PASS_INVALID. */
export function readUploadPass(pass: unknown, now = Date.now()): string {
  if (typeof pass !== "string" || pass.length === 0 || pass.length > 2048) throw passExpired();
  const opened = openJson<PassBody>(PASS_PURPOSE, pass);
  if (!opened.ok || typeof opened.value?.s !== "string" || typeof opened.value.e !== "number" || opened.value.e < now) throw passExpired();
  return opened.value.s;
}

function uploadDir(id: unknown): string {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) throw missing();
  return path.join(stagingRoot(), id);
}

async function readMeta(dir: string, subject: string, now: number): Promise<Meta> {
  let meta: Meta;
  try {
    meta = JSON.parse(await fs.readFile(path.join(dir, META), "utf8")) as Meta;
  } catch {
    throw missing();
  }
  // Someone else's upload looks the same as a missing one.
  if (meta.subject !== subjectKey(subject)) throw missing();
  if (now - meta.createdAt > STAGED_HOURS * HOUR) throw missing();
  return meta;
}

async function receivedBytes(dir: string): Promise<number> {
  try {
    return (await fs.stat(path.join(dir, DATA))).size;
  } catch {
    throw missing();
  }
}

/**
 * Bytes waiting in the holding folder (declared sizes, so half-sent files count in full).
 * Counted from disk at most every TOTAL_REFRESH_MS and added to in between: counting on
 * every start read every waiting upload each time, and 100 phones uploading at once
 * (scratch load test, 2026-11-30) slowed to 45 s a request. The cap is a guard against
 * floods, so a total up to 30 s old (and per server process) is close enough.
 */
const TOTAL_REFRESH_MS = 30_000;
let stagedCount: { bytes: number; at: number } | null = null;

async function stagedTotal(now: number): Promise<number> {
  if (!stagedCount || now - stagedCount.at > TOTAL_REFRESH_MS || now < stagedCount.at) {
    stagedCount = { bytes: await countStaged(), at: now };
  }
  return stagedCount.bytes;
}

async function countStaged(): Promise<number> {
  const ids = await fs.readdir(stagingRoot()).catch(() => [] as string[]);
  let total = 0;
  for (const id of ids) {
    if (!ID_PATTERN.test(id)) continue;
    try {
      total += (JSON.parse(await fs.readFile(path.join(stagingRoot(), id, META), "utf8")) as Meta).size;
    } catch {}
  }
  return total;
}

export async function startStagedUpload(
  { subject, kind, size }: { subject: string; kind: unknown; size: unknown },
  now = Date.now()
): Promise<{ id: string; pieceBytes: number }> {
  if (typeof kind !== "string" || !UPLOAD_KINDS.includes(kind as UploadKind)) {
    throw new AppError("INVALID_REQUEST", 400, "Invalid request.");
  }
  const max = UPLOAD_MAX_BYTES[kind as UploadKind];
  if (typeof size !== "number" || !Number.isInteger(size) || size < 1) throw new AppError("INVALID_REQUEST", 400, "Invalid request.");
  if (size > max) {
    throw new AppError("UPLOAD_TOO_LARGE", 400, `This file is too large. It must be ${Math.round(max / (1024 * 1024))} MB or smaller.`);
  }
  if ((await stagedTotal(Date.now())) + size > STAGING_CAP_BYTES) {
    throw new AppError("UPLOADS_BUSY", 503, "Too many files are being uploaded right now. Please try again in a few minutes.");
  }
  if (stagedCount) stagedCount.bytes += size;
  const id = crypto.randomBytes(16).toString("hex");
  const dir = path.join(stagingRoot(), id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, DATA), Buffer.alloc(0));
  const meta: Meta = { subject: subjectKey(subject), kind: kind as UploadKind, size, createdAt: now };
  await fs.writeFile(path.join(dir, META), JSON.stringify(meta));
  return { id, pieceBytes: PIECE_BYTES };
}

/** How much of an upload has arrived. */
export async function stagedUploadStatus(
  { id, subject }: { id: unknown; subject: string },
  now = Date.now()
): Promise<{ received: number; size: number; complete: boolean }> {
  const dir = uploadDir(id);
  const meta = await readMeta(dir, subject, now);
  const received = await receivedBytes(dir);
  return { received, size: meta.size, complete: received === meta.size };
}

/**
 * Adds the piece that starts at `offset`. A piece sent twice (the answer to the first
 * got lost) is accepted and changes nothing; a piece past what has arrived is refused
 * with 409 UPLOAD_OFFSET, and the browser asks where to go on from.
 */
export async function addStagedPiece(
  { id, subject, offset, bytes }: { id: unknown; subject: string; offset: unknown; bytes: Buffer },
  now = Date.now()
): Promise<{ received: number; size: number; complete: boolean }> {
  const dir = uploadDir(id);
  const meta = await readMeta(dir, subject, now);
  if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0) throw new AppError("INVALID_REQUEST", 400, "Invalid request.");
  if (bytes.length === 0 || bytes.length > PIECE_BYTES || offset + bytes.length > meta.size) {
    throw new AppError("INVALID_REQUEST", 400, "Invalid request.");
  }
  let received = await receivedBytes(dir);
  if (offset > received) {
    // The browser asks for the status (stagedUploadStatus) and goes on from there.
    throw new AppError("UPLOAD_OFFSET", 409, "Part of the file is missing; sending it again.");
  }
  const end = offset + bytes.length;
  if (end > received) {
    // Write only what is new. Two copies of the same piece arriving together write the
    // same bytes at the same place, so the file stays right either way.
    const handle = await fs.open(path.join(dir, DATA), "r+");
    try {
      await handle.write(bytes, received - offset, end - received, received);
    } finally {
      await handle.close();
    }
    received = end;
  }
  return { received, size: meta.size, complete: received === meta.size };
}

/** The finished file, for the form that names it. Refuses a wrong kind, someone else's, or a half-sent one. */
export async function readStagedUpload({ id, subject, kind }: { id: unknown; subject: string; kind: UploadKind }, now = Date.now()): Promise<Buffer> {
  const dir = uploadDir(id);
  const meta = await readMeta(dir, subject, now);
  if (meta.kind !== kind) throw missing();
  const data = await fs.readFile(path.join(dir, DATA)).catch(() => {
    throw missing();
  });
  if (data.length !== meta.size) {
    throw new AppError("UPLOAD_INCOMPLETE", 409, "A file has not finished uploading. Please wait for it and press the button again.");
  }
  return data;
}

/** Removes uploads once their form is saved (never throws). */
export async function removeStagedUploads(ids: Iterable<string>): Promise<void> {
  for (const id of ids) {
    if (ID_PATTERN.test(id)) await fs.rm(path.join(stagingRoot(), id), { recursive: true, force: true }).catch(() => {});
  }
}

/** Removes uploads older than STAGED_HOURS that no form used. Returns how many. */
export async function cleanStagedUploads(now = Date.now()): Promise<number> {
  const ids = await fs.readdir(stagingRoot()).catch(() => [] as string[]);
  let removed = 0;
  for (const id of ids) {
    if (!ID_PATTERN.test(id)) continue;
    const dir = path.join(stagingRoot(), id);
    let createdAt: number;
    try {
      createdAt = (JSON.parse(await fs.readFile(path.join(dir, META), "utf8")) as Meta).createdAt;
    } catch {
      // No readable meta: half-created. Go by the folder's age.
      createdAt = (await fs.stat(dir).catch(() => null))?.mtimeMs ?? 0;
    }
    if (now - createdAt > STAGED_HOURS * HOUR) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
      removed++;
    }
  }
  return removed;
}
