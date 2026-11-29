import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/app-error";
import { errorResponse } from "@/lib/api-response";
import { logActivity } from "@/lib/activity-log";
import { requireArea } from "@/lib/admin/require-admin";
import { isTshirtSize, TSHIRT_SIZES } from "@/lib/events/tshirt-sizes";
import { readJsonBody, requireSameOrigin } from "@/lib/request-security";

type Params = { params: Promise<{ id: string; regId: string }> };

/**
 * PUT { size } — an admin changes the T-shirt size on a registration, e.g. when a member
 * asks for a bigger one. Only the size changes: not the fee, the status or the tokens. Logged.
 */
export async function PUT(req: Request, { params }: Params) {
  try {
    requireSameOrigin(req);
    const me = await requireArea("events", "Only administrators can change a T-shirt size.");
    const body = (await readJsonBody(req)) as { size?: unknown } | null;
    const size = body?.size;
    if (!isTshirtSize(size)) throw new AppError("INVALID_SIZE", 400, `Choose a size: ${TSHIRT_SIZES.join(", ")}.`);

    const { id, regId } = await params;
    const reg = await prisma.eventRegistration.findUnique({
      where: { id: regId },
      select: { id: true, eventId: true, tshirtSize: true, user: { select: { email: true, profile: { select: { fullName: true } } } } },
    });
    if (!reg || reg.eventId !== id) throw new AppError("REGISTRATION_NOT_FOUND", 404, "Registration not found.");
    if (reg.tshirtSize === size) return NextResponse.json({ success: true, tshirtSize: size });

    await prisma.eventRegistration.update({ where: { id: reg.id }, data: { tshirtSize: size } });
    const name = reg.user.profile?.fullName ?? reg.user.email;
    await logActivity({
      category: "ADMIN",
      action: "registration.tshirt_changed",
      summary: `${me.email} changed the T-shirt size of ${name} from ${reg.tshirtSize ?? "none"} to ${size}`,
      actor: me,
      targetType: "EventRegistration",
      targetId: reg.id,
      metadata: { eventId: id, before: reg.tshirtSize, after: size },
      req,
    });
    return NextResponse.json({ success: true, tshirtSize: size });
  } catch (err) {
    return errorResponse(err, "PUT /api/admin/events/[id]/registrations/[regId]/tshirt");
  }
}
