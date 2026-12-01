import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/app-error";
import { isBatchYear } from "@/lib/batches";

type Db = Prisma.TransactionClient;

/** A batch year from a form (number or "2008"); throws a 400 for anything else. */
export function readBatchYear(value: unknown): number {
  const year = typeof value === "string" && value.trim() ? Number(value.trim()) : value;
  if (typeof year !== "number" || !isBatchYear(year)) throw new AppError("INVALID_BATCH", 400, "Please choose the SSC batch year.");
  return year;
}

/**
 * Moves a member to another SSC batch, when it was entered wrongly (super admin only, checked
 * by the callers). The profile's batch and graduation year change, and the copy on their mentor
 * card. Past payments keep their amounts; event fees priced by batch follow the new batch only
 * when a registration is re-priced. Returns the old and new batch, or null when nothing changed.
 */
export async function setMemberBatch(db: Db, userId: string, batch: number): Promise<{ from: number; to: number } | null> {
  const profile = await db.alumniProfile.findUnique({ where: { userId }, select: { sscBatch: true } });
  if (!profile) throw new AppError("NO_PROFILE", 400, "This account has no member profile.");
  if (profile.sscBatch === batch) return null;
  await db.alumniProfile.update({ where: { userId }, data: { sscBatch: batch, graduationYear: batch } });
  await db.mentor.updateMany({ where: { userId }, data: { sscBatch: batch } });
  return { from: profile.sscBatch, to: batch };
}
