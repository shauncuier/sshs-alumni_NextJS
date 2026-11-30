import { NextResponse } from "next/server";
import { AppError } from "@/lib/app-error";
import { errorResponse } from "@/lib/api-response";
import { readUploadPass, startStagedUpload } from "@/lib/media/staged-uploads";
import { consumeRateLimit, readJsonBody, requireRateLimit, requireSameOrigin } from "@/lib/request-security";

/**
 * POST { kind: "photo" | "proof" | "receipt", size } with the upload pass in the
 * X-Upload-Pass header — starts an upload; the pieces follow as POST /api/uploads/[id]?offset=N.
 */
export async function POST(req: Request) {
  try {
    requireSameOrigin(req);
    // Per internet address, high (many members share a mobile operator's address); the
    // per-pass limit below is what stops one sender.
    requireRateLimit(req, "upload-start", { limit: 600, windowMs: 60 * 60_000 });
    const subject = readUploadPass(req.headers.get("x-upload-pass"));
    // Per pass as well: a member replacing a file a few times is fine, a script is not.
    if (!consumeRateLimit(`upload-start-subject:${subject}`, { limit: 20, windowMs: 60 * 60_000 })) {
      throw new AppError("RATE_LIMITED", 429, "Too many files sent. Please try again in an hour.");
    }
    const body = (await readJsonBody(req)) as { kind?: unknown; size?: unknown };
    const started = await startStagedUpload({ subject, kind: body.kind, size: body.size });
    return NextResponse.json(started, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err, "POST /api/uploads");
  }
}
