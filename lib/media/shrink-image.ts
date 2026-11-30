/**
 * Browser-side help for the join form's uploads (components/events/RegistrationForm.tsx).
 *
 * Phone photos are often 3–8 MB each and the join form sends three files, so a member
 * on mobile data could be uploading 10–20 MB. The server keeps every image at most
 * 2400 px on its long side (lib/media/avatars.ts, proofs.ts, receipts.ts), so images
 * are scaled to that size here first: the same result for the committee, a much
 * smaller upload, and far fewer uploads cut off by a weak connection (2026-11-28: a
 * member saw "Failed to fetch" and the form never reached the server).
 */

export const UPLOAD_MAX_SIDE = 2400;
/**
 * What the join form sends since 2026-11-30, to keep uploads near 1 MB in all on weak
 * mobile data: a profile photo 1200 px on its long side (cards and print need far less),
 * a proof or payment screenshot 1600 px (still easy to read).
 */
export const PHOTO_UPLOAD_SIDE = 1200;
export const DOCUMENT_UPLOAD_SIDE = 1600;
/** A PDF over this gets a note that a photo of it uploads much faster. */
export const LARGE_PDF_BYTES = 2 * 1024 * 1024;

/** Shown instead of the browser's "Failed to fetch" when the connection drops. */
export const CONNECTION_LOST_MESSAGE =
  "The connection dropped while sending your form, so it did not reach us. Your details are still filled in: check your internet and press the button again.";

/**
 * The size to scale an image to, or null to leave it as it is. The long side goes down
 * to `maxSide`, but never so far that the short side drops under `minSide`.
 */
export function shrinkTarget(width: number, height: number, { maxSide, minSide = 0 }: { maxSide: number; minSide?: number }): { width: number; height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  const scale = Math.max(maxSide / long, minSide / short);
  if (scale >= 1) return null;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** True for the TypeError browsers throw when a request never gets an answer. */
export function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError && /failed to fetch|networkerror|load failed|network request failed/i.test(err.message);
}

const SHRINKABLE = ["image/jpeg", "image/png", "image/webp"];

/**
 * A smaller JPEG copy of `file` for upload, or `file` itself when it is not a JPEG/PNG/
 * WebP image, is already small enough, cannot be read, or would not get smaller.
 * Turns the photo upright from its camera orientation and puts transparent parts on white.
 */
export async function shrinkImage(file: File, { maxSide = UPLOAD_MAX_SIDE, minSide = 0, quality = 0.85 }: { maxSide?: number; minSide?: number; quality?: number } = {}): Promise<File> {
  if (!SHRINKABLE.includes(file.type) || typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const target = shrinkTarget(bitmap.width, bitmap.height, { maxSide, minSide });
    if (!target) return file;
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}
