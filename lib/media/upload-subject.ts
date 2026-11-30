import crypto from "node:crypto";
import { AppError } from "@/lib/app-error";
import { readVerifiedEmail } from "@/lib/email-otp";
import { otpRequired } from "@/lib/otp-setting";
import { readVerifiedPhone } from "@/lib/phone-otp";

/**
 * Who may upload files ahead of a form (lib/media/staged-uploads.ts), as the subject of
 * their upload pass:
 * - a signed-in member: "user:<id>";
 * - someone joining who verified their phone or email: "phone:<01…>" / "email:<…>";
 * - while the site asks for no code (Admin → Settings), anyone: "open:<random>".
 */
export async function resolveUploadSubject({
  userId,
  verification,
}: {
  userId: string | null;
  verification?: { via?: unknown; token?: unknown } | null;
}): Promise<string> {
  if (userId) return `user:${userId}`;
  if (verification?.via === "phone" && verification.token) return `phone:${readVerifiedPhone(verification.token)}`;
  if (verification?.via === "email" && verification.token) {
    const email = readVerifiedEmail(verification.token);
    if (!email) throw new AppError("EMAIL_NOT_VERIFIED", 400, "Please verify your email address with the code we sent.");
    return `email:${email.toLowerCase()}`;
  }
  if (!(await otpRequired())) return `open:${crypto.randomBytes(16).toString("hex")}`;
  throw new AppError("CONTACT_NOT_VERIFIED", 401, "Verify your phone number first; your files upload right after.");
}

/**
 * True when uploads made under `subject` may go with this form: the signed-in member's
 * own, or the joining person's verified phone or email. "open:" passes are only issued
 * while no code is asked for, and stay usable only while that holds.
 */
export async function subjectMatchesForm(
  subject: string,
  { userId, account }: { userId: string | null; account?: { phoneVerificationToken?: unknown; emailVerificationToken?: unknown } | null }
): Promise<boolean> {
  if (userId) return subject === `user:${userId}`;
  if (subject.startsWith("phone:")) {
    try {
      return Boolean(account?.phoneVerificationToken) && `phone:${readVerifiedPhone(account!.phoneVerificationToken)}` === subject;
    } catch {
      return false;
    }
  }
  if (subject.startsWith("email:")) {
    const email = account?.emailVerificationToken ? readVerifiedEmail(account.emailVerificationToken) : null;
    return Boolean(email) && `email:${email!.toLowerCase()}` === subject;
  }
  if (subject.startsWith("open:")) return !(await otpRequired());
  return false;
}
