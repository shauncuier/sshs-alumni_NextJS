import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-response";
import { addStagedPiece, PIECE_BYTES, readUploadPass, stagedUploadStatus } from "@/lib/media/staged-uploads";
import { readLimitedBytes, requireRateLimit, requireSameOrigin } from "@/lib/request-security";

type Params = { params: Promise<{ id: string }> };
const NO_STORE = { "Cache-Control": "no-store" };

/** GET — how much of the upload has arrived, so a browser can go on after a drop. */
export async function GET(req: Request, { params }: Params) {
  try {
    const subject = readUploadPass(req.headers.get("x-upload-pass"));
    return NextResponse.json(await stagedUploadStatus({ id: (await params).id, subject }), { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err, "GET /api/uploads/[id]");
  }
}

/**
 * POST ?offset=N with the raw bytes of one piece (at most PIECE_BYTES). POST, not PUT:
 * it is what the host's firewall and Cloudflare already pass for every form.
 */
export async function POST(req: Request, { params }: Params) {
  try {
    requireSameOrigin(req);
    // A 10 MB file is 40 pieces; resends after drops come on top, and many members can
    // share one mobile operator's address.
    requireRateLimit(req, "upload-piece", { limit: 6000, windowMs: 15 * 60_000 });
    const subject = readUploadPass(req.headers.get("x-upload-pass"));
    const offset = Number(new URL(req.url).searchParams.get("offset"));
    const bytes = await readLimitedBytes(req, PIECE_BYTES);
    return NextResponse.json(await addStagedPiece({ id: (await params).id, subject, offset, bytes }), { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err, "POST /api/uploads/[id]");
  }
}
