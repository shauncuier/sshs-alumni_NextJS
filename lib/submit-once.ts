/**
 * Sending a form twice must not register twice (2026-11-30). On weak mobile data the
 * form can reach the server while the answer is lost; the browser then sends it again
 * with the same form id. The first send's answer is kept here for SUBMISSION_HOURS and
 * given back to the second.
 *
 * One file per form under uploads/.submissions (private, never served), created with
 * the exclusive "wx" flag so two copies arriving together cannot both run. Named by a
 * hash of who sent it and the form id, so a form id alone gets nothing back.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/app-error";
import { uploadsRoot } from "@/lib/media/avatars";

export const SUBMISSION_HOURS = 24;
/** A send still "in progress" after this is taken to have died with its server process. */
const STALE_MS = 5 * 60_000;
const HOUR = 60 * 60_000;
const FORM_ID = /^[A-Za-z0-9_-]{16,64}$/;

type Entry = { state: "pending"; at: number } | { state: "done"; at: number; status: number; body: unknown };

function root(): string {
  return path.join(uploadsRoot(), ".submissions");
}

export function isFormId(value: unknown): value is string {
  return typeof value === "string" && FORM_ID.test(value);
}

function fileFor(scope: string, formId: string): string {
  return path.join(root(), `${crypto.createHash("sha256").update(`${scope}\n${formId}`).digest("hex")}.json`);
}

export type SubmissionClaim = { replay: { status: number; body: unknown } } | { file: string };

/**
 * Claims the form for this send. Returns the kept answer when an earlier send of the
 * same form finished, throws 409 SUBMISSION_IN_PROGRESS while one is still running.
 */
export async function claimSubmission(scope: string, formId: string, now = Date.now()): Promise<SubmissionClaim> {
  const file = fileFor(scope, formId);
  await fs.mkdir(root(), { recursive: true });
  const pending = JSON.stringify({ state: "pending", at: now } satisfies Entry);
  try {
    await fs.writeFile(file, pending, { flag: "wx" });
    return { file };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
  let entry: Entry | null = null;
  try {
    entry = JSON.parse(await fs.readFile(file, "utf8")) as Entry;
  } catch {}
  if (entry?.state === "done" && now - entry.at < SUBMISSION_HOURS * HOUR) return { replay: { status: entry.status, body: entry.body } };
  if (entry?.state === "pending" && now - entry.at < STALE_MS) {
    throw new AppError("SUBMISSION_IN_PROGRESS", 409, "Your form is still being saved. Please wait a moment.");
  }
  // Old, unreadable or abandoned: this send takes over.
  await fs.writeFile(file, pending);
  return { file };
}

/** Keeps the answer of a send that saved the form. */
export async function finishSubmission(file: string, status: number, body: unknown, now = Date.now()): Promise<void> {
  await fs.writeFile(file, JSON.stringify({ state: "done", at: now, status, body } satisfies Entry)).catch((err) => {
    console.error("[submit-once] Could not keep the answer:", err instanceof Error ? err.message : err);
  });
}

/** Lets the form be sent again after a send that saved nothing (a mistake to fix, an outage). */
export async function releaseSubmission(file: string): Promise<void> {
  await fs.rm(file, { force: true }).catch(() => {});
}

/** Removes kept answers older than SUBMISSION_HOURS. Returns how many. */
export async function cleanSubmissions(now = Date.now()): Promise<number> {
  const names = await fs.readdir(root()).catch(() => [] as string[]);
  let removed = 0;
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const file = path.join(root(), name);
    const stat = await fs.stat(file).catch(() => null);
    if (stat && now - stat.mtimeMs > SUBMISSION_HOURS * HOUR) {
      await fs.rm(file, { force: true }).catch(() => {});
      removed++;
    }
  }
  return removed;
}
