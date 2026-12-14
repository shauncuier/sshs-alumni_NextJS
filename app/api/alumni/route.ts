import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireRateLimit } from "@/lib/request-security";
import { AppError } from "@/lib/app-error";
import { shownAvatar } from "@/lib/members/photo-privacy";
import { getSessionUser } from "@/lib/session-user";

// Public directory: only fields a member would expect strangers to see.
// Phone and email appear only when the member has made them public; the school
// roll number is used for verification and is never listed.
const DIRECTORY_FIELDS = {
  id: true,
  userId: true,
  slug: true,
  fullName: true,
  fullNameBn: true,
  sscBatch: true,
  graduationYear: true,
  section: true,
  profession: true,
  company: true,
  industry: true,
  locationCity: true,
  locationCountry: true,
  bio: true,
  avatarUrl: true,
  coverUrl: true,
  skills: true,
  linkedin: true,
  facebook: true,
  github: true,
  website: true,
  verificationStatus: true,
  createdAt: true,
  phone: true,
  isPhonePublic: true,
  isEmailPublic: true,
  gender: true,
  isPhotoPublic: true,
  user: { select: { email: true, role: true } },
} satisfies Prisma.AlumniProfileSelect;

export async function GET(req: Request) {
  try {
    requireRateLimit(req, "alumni-directory", { limit: 120, windowMs: 60_000 });

    const { searchParams } = new URL(req.url);
    const rawQ = searchParams.get("q")?.trim() || "";
    const q = rawQ.slice(0, 100);
    const batch = searchParams.get("batch");
    const profession = searchParams.get("profession")?.slice(0, 100);
    const location = searchParams.get("location")?.slice(0, 100);
    const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "100", 10) || 100, 1), 200);
    // The page asks for the next page with offset ("Show more"); total counts every match.
    const offset = Math.min(Math.max(parseInt(searchParams.get("offset") || "0", 10) || 0, 0), 100_000);

    const filters: Prisma.AlumniProfileWhereInput[] = [
      { verificationStatus: "VERIFIED" },
      // Disabled accounts leave the directory and the batch pages.
      { user: { disabledAt: null } },
    ];
    if (batch && batch !== "all" && !Number.isNaN(parseInt(batch, 10))) {
      filters.push({ sscBatch: parseInt(batch, 10) });
    }
    if (profession && profession !== "all") {
      filters.push({ profession: { contains: profession } });
    }
    if (location && location !== "all") {
      filters.push({ OR: [{ locationCity: { contains: location } }, { locationCountry: { contains: location } }] });
    }
    if (q) {
      filters.push({
        OR: [
          { fullName: { contains: q } },
          { fullNameBn: { contains: q } },
          { profession: { contains: q } },
          { company: { contains: q } },
          { locationCity: { contains: q } },
          // A four-digit search is usually an SSC year ("2008").
          ...(/^\d{4}$/.test(q) ? [{ sscBatch: parseInt(q, 10) }] : []),
        ],
      });
    }

    let profiles;
    let total: number;
    try {
      [profiles, total] = await Promise.all([
        prisma.alumniProfile.findMany({
          where: { AND: filters },
          select: DIRECTORY_FIELDS,
          // Seniors first: oldest SSC batch, then by name within a batch (id keeps pages stable).
          orderBy: [{ sscBatch: "asc" }, { fullName: "asc" }, { id: "asc" }],
          skip: offset,
          take: limit,
        }),
        prisma.alumniProfile.count({ where: { AND: filters } }),
      ]);
    } catch (dbErr) {
      console.error("Alumni directory query failed:", dbErr);
      return NextResponse.json({ error: "The alumni directory is unavailable right now." }, { status: 503 });
    }

    // A hidden photo (lib/members/photo-privacy.ts) only for the member herself and admins.
    const viewer = await getSessionUser().catch(() => null);
    const alumni = profiles.map(({ phone, isPhonePublic, isEmailPublic, gender, isPhotoPublic, user, ...rest }) => ({
      ...rest,
      avatarUrl: shownAvatar(rest.avatarUrl, { userId: rest.userId, gender, isPhotoPublic }, viewer),
      phone: isPhonePublic ? phone : null,
      isPhonePublic,
      isEmailPublic,
      user: { email: isEmailPublic ? user.email : null, role: user.role },
    }));

    return NextResponse.json({ alumni, total, offset, hasMore: offset + alumni.length < total, source: "database" });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error("API error:", error);
    return NextResponse.json({ error: "Failed to fetch alumni directory" }, { status: 500 });
  }
}
