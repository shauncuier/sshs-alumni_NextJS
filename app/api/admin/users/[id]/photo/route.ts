import { NextResponse } from "next/server";
import { AppError } from "@/lib/app-error";
import { errorResponse } from "@/lib/api-response";
import { logActivity } from "@/lib/activity-log";
import { requireArea } from "@/lib/admin/require-admin";
import prisma from "@/lib/prisma";
import { AVATAR_LIMITS, processAvatar, saveAvatar } from "@/lib/media/avatars";
import { readLimitedFormData, requireRateLimit, requireSameOrigin } from "@/lib/request-security";

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/admin/users/[id]/photo — an admin replaces a member's profile photo, for
 * example a clearer one for the souvenir book. Same checks as a member's own upload
 * (app/api/profile/avatar): JPEG, PNG or WebP, at least 600 × 600, 5 MB at most. The
 * new photo is used everywhere: profile, directory, ID card, printed lists and the
 * souvenir zip (which takes the print master, avatarOriginalUrl). Always logged.
 */
export async function POST(req: Request, { params }: Params) {
  let me: Awaited<ReturnType<typeof requireArea>> | null = null;
  try {
    requireSameOrigin(req);
    me = await requireArea("alumni", "Only administrators can change a member's photo.");
    requireRateLimit(req, "admin-member-photo", { limit: 60, windowMs: 15 * 60_000 });
    const { id } = await params;

    const member = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, profile: { select: { fullName: true } } } });
    if (!member?.profile) throw new AppError("NOT_FOUND", 404, "Member not found.");

    const form = await readLimitedFormData(req, AVATAR_LIMITS.maxBytes + 64 * 1024);
    const file = form.get("photo");
    if (!(file instanceof File) || file.size === 0) throw new AppError("INVALID_PHOTO", 400, "Choose a photo to upload.");
    if (file.size > AVATAR_LIMITS.maxBytes) throw new AppError("INVALID_PHOTO", 400, "The photo must be 5 MB or smaller.");

    let processed;
    try {
      processed = await processAvatar(Buffer.from(await file.arrayBuffer()));
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError("INVALID_PHOTO", 400, "Use a JPEG, PNG or WebP photo of at least 600 × 600 pixels.");
    }
    const saved = await saveAvatar(processed);
    const updated = await prisma.alumniProfile.update({
      where: { userId: member.id },
      data: { avatarUrl: saved.avatarUrl, avatarOriginalUrl: saved.originalUrl },
      select: { avatarUrl: true, avatarOriginalUrl: true },
    });
    // The old photo stays on disk, readable by admins only (app/api/media/avatars).

    await logActivity({
      category: "ACCOUNT",
      action: "member.photo_replaced",
      summary: `${me.email} replaced the profile photo of ${member.profile.fullName} (${member.email})`,
      actor: me,
      targetType: "User",
      targetId: member.id,
      req,
    });
    return NextResponse.json({ success: true, avatarUrl: updated.avatarUrl, originalUrl: updated.avatarOriginalUrl });
  } catch (err) {
    return errorResponse(err, "POST /api/admin/users/[id]/photo");
  }
}
