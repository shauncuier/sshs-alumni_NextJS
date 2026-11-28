import { NextResponse } from "next/server";
import { AppError } from "@/lib/app-error";
import { OCR_LIMITS, performOcr, validateOcrImage } from "@/lib/media/ocr";
import { readLimitedFormData, requireRateLimit, requireSameOrigin } from "@/lib/request-security";
import { siteSwitchOn } from "@/lib/site-switches";

// GET /api/media/ocr — whether the receipt reader is on (Admin → Settings → Security).
export async function GET() {
  return NextResponse.json({ enabled: await siteSwitchOn("receipt-ocr") }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  try {
    requireSameOrigin(req);
    requireRateLimit(req, "ocr", { limit: 3, windowMs: 10 * 60_000 });
    const formData = await readLimitedFormData(req, OCR_LIMITS.maxBytes + 64 * 1024);
    // Switched off by an admin: the upload has been read, nothing is scanned.
    if (!(await siteSwitchOn("receipt-ocr"))) return NextResponse.json({ success: false, disabled: true, detectedTrxId: null });
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file uploaded" }, { status: 400 });
    }

    if (file.size > OCR_LIMITS.maxBytes) {
      return NextResponse.json({ error: "File exceeds 5 MB limit" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    await validateOcrImage(buffer);
    const ocrResult = await performOcr(buffer);

    return NextResponse.json({
      success: true,
      ...ocrResult,
    });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    console.error("Error in OCR route:", err);
    return NextResponse.json({ error: "OCR processing failed" }, { status: 500 });
  }
}
