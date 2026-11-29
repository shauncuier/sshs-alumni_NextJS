import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/app-error";
import { errorResponse } from "@/lib/api-response";
import { logActivity } from "@/lib/activity-log";
import { getSessionUser } from "@/lib/session-user";
import { isTshirtSize, memberCanChangeTshirt, TSHIRT_SIZES } from "@/lib/events/tshirt-sizes";
import { readJsonBody, requireRateLimit, requireSameOrigin } from "@/lib/request-security";

type Params = { params: Promise<{ id: string }> };

/**
 * PUT { size } — a member changes the T-shirt size on their own registration (My Events on the
 * dashboard and profile). Allowed until the registration deadline or the event day; after that,
 * or once cancelled or checked in, only an admin can change it. Only the size changes. Logged.
 */
export async function PUT(req: Request, { params }: Params) {
  try {
    requireSameOrigin(req);
    const me = await getSessionUser();
    if (!me) throw new AppError("UNAUTHORIZED", 401, "Sign in to change your T-shirt size.");
    requireRateLimit(req, "member-tshirt", { limit: 30, windowMs: 15 * 60_000 });
    const body = (await readJsonBody(req)) as { size?: unknown } | null;
    const size = body?.size;
    if (!isTshirtSize(size)) throw new AppError("INVALID_SIZE", 400, `Choose a size: ${TSHIRT_SIZES.join(", ")}.`);

    const { id } = await params;
    const reg = await prisma.eventRegistration.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true, tshirtSize: true, eventId: true, event: { select: { title: true, date: true, registrationDeadline: true } } },
    });
    // Someone else's registration looks the same as a missing one.
    if (!reg || reg.userId !== me.id) throw new AppError("REGISTRATION_NOT_FOUND", 404, "Registration not found.");
    if (!memberCanChangeTshirt(reg, reg.event, new Date())) {
      throw new AppError("TSHIRT_LOCKED", 409, "The T-shirt size can no longer be changed here. Please contact the committee.");
    }
    if (reg.tshirtSize === size) return NextResponse.json({ success: true, tshirtSize: size });

    await prisma.eventRegistration.update({ where: { id: reg.id }, data: { tshirtSize: size } });
    await logActivity({
      category: "ACCOUNT",
      action: "registration.tshirt_changed_by_member",
      summary: `${me.email} changed their T-shirt size for ${reg.event.title} from ${reg.tshirtSize ?? "none"} to ${size}`,
      actor: me,
      targetType: "EventRegistration",
      targetId: reg.id,
      metadata: { eventId: reg.eventId, before: reg.tshirtSize, after: size },
      req,
    });
    return NextResponse.json({ success: true, tshirtSize: size });
  } catch (err) {
    return errorResponse(err, "PUT /api/me/registrations/[id]/tshirt");
  }
}
