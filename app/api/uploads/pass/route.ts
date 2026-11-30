import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { issueUploadPass } from "@/lib/media/staged-uploads";
import { resolveUploadSubject } from "@/lib/media/upload-subject";
import { readJsonBody, requireRateLimit, requireSameOrigin } from "@/lib/request-security";
import { getSessionUser } from "@/lib/session-user";

/**
 * POST { verification?: { via: "phone" | "email", token } } — an upload pass for sending
 * files ahead of a form (lib/media/staged-uploads.ts): for a signed-in member, after the
 * phone or email code, or for anyone while the site asks for no code.
 */
export async function POST(req: Request) {
  try {
    requireSameOrigin(req);
    // Per internet address, high: mobile operators put many members behind one address,
    // and a pass needs a verified phone or email anyway.
    requireRateLimit(req, "upload-pass", { limit: 200, windowMs: 60 * 60_000 });
    const body = (await readJsonBody(req)) as { verification?: { via?: unknown; token?: unknown } | null };
    const me = await getSessionUser();
    const subject = await resolveUploadSubject({ userId: me?.id ?? null, verification: body.verification });
    return NextResponse.json(issueUploadPass(subject), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err, "POST /api/uploads/pass");
  }
}
