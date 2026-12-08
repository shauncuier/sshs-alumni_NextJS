import { Prisma, type Event, type EventRegistration } from "@prisma/client";
import { emailRegistration } from "@/lib/member-emails";
import { alertNewRegistration } from "@/lib/registration-alerts";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/app-error";
import { createMemberAccount, hashMemberPassword } from "@/lib/members/create-member";
import { processAvatar, removeAvatarDir, saveAvatar } from "@/lib/media/avatars";
import { processProof, removeProofDir, saveProof } from "@/lib/media/proofs";
import { processReceipt, removeReceiptDir, saveReceipt } from "@/lib/media/receipts";
import { PROOF_NOTE_MAX, isProofType, type ProofType } from "@/lib/members/proof-types";
import { readVerifiedPhone } from "@/lib/phone-otp";
import { normalizeGender } from "@/lib/members/gender";
import { normalizeBanglaName } from "@/lib/members/bangla-name";
import { readVerifiedEmail } from "@/lib/email-otp";
import { otpRequired } from "@/lib/otp-setting";
import { CLOSED_MESSAGES, registrationClosedReason } from "./availability";
import { attachGuestPeople, computeFee, storedGuests } from "./pricing";
import { chooseDiscount } from "./discounts";
import { parseDateOfBirth } from "@/lib/members/date-of-birth";
import { availableMethods, getPaymentSettings } from "@/lib/payment-settings";
import { eventFeeRules } from "./service";
import { ticketInfo } from "./tickets";
import { PAYMENT_METHODS, type AccountInput, type MemberRegistration, type ProofInput, type RsvpInput } from "./types";
import { canonicalPhone, isPhoneClash, PHONE_TAKEN_MESSAGE, requirePhoneFree } from "@/lib/phone-registry";
import { smsRegistrationConfirmed } from "@/lib/member-sms";
import { isBanglaQr, normalizeLast4, normalizePaidAt } from "@/lib/payments/bangla-qr";
import { memberCanChangeTshirt } from "./tshirt-sizes";

const ACTIVE_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN"] as const;

function normalizeTransactionId(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, "").toUpperCase();
}

/**
 * A new member must prove a contact: the phone by SMS code, or, only while the SMS
 * service is down, the email by emailed code (lib/email-otp.ts refuses otherwise). A
 * verified phone replaces the typed one; an email token only counts for the exact
 * address on the form, and the typed number must still be a valid mobile number.
 * While an admin has switched codes off (lib/otp-setting.ts), the typed number is
 * taken as it is; it still has to be a valid mobile number no other account uses.
 */
function checkContactVerified(account: AccountInput, codesRequired: boolean): AccountInput {
  if (account.phoneVerificationToken) {
    return { ...account, phone: readVerifiedPhone(account.phoneVerificationToken), phoneVerified: true };
  }
  if (account.emailVerificationToken) {
    const verified = readVerifiedEmail(account.emailVerificationToken);
    if (!verified || verified !== account.email?.trim().toLowerCase()) {
      throw new AppError("EMAIL_NOT_VERIFIED", 400, "Please verify your email address with the emailed code.");
    }
    return { ...account, phone: canonicalPhone(account.phone), phoneVerified: false };
  }
  if (!codesRequired) return { ...account, phone: canonicalPhone(account.phone), phoneVerified: false };
  throw new AppError("CONTACT_NOT_VERIFIED", 400, "Please verify your phone number with the SMS code (or your email if the SMS does not arrive).");
}

const proofRequired = () => new AppError("PROOF_REQUIRED", 400, "Please add a document that shows you studied at SSGHS.");

/** Checks the proof-of-study details a new member sent (the file itself is checked by processProof). */
function checkProofDetails(proof: ProofInput | undefined): { type: ProofType; note: string | null; file: Buffer } {
  if (!proof?.file || proof.file.length === 0) throw proofRequired();
  if (!isProofType(proof.type)) throw new AppError("INVALID_PROOF", 400, "Please choose the type of document.");
  const note = typeof proof.note === "string" ? proof.note.trim() : "";
  if (note.length > PROOF_NOTE_MAX) {
    throw new AppError("INVALID_PROOF", 400, `Please keep the description to ${PROOF_NOTE_MAX} characters or fewer.`);
  }
  return { type: proof.type, note: note || null, file: proof.file };
}

/**
 * Paying the membership (Golden Jubilee) event is how an alumnus joins, so an approved
 * ALUMNI account has paid it already. Staff accounts (super admin, admins, moderators,
 * treasurer, gate) are made by admins, not by paying: they may still register and pay.
 * The register form uses the same rule (app/register/RegisterClientView.tsx).
 */
export function paidByJoining(user: { role: string; status: string; profile: { verificationStatus: string } | null } | null): boolean {
  return user?.role === "ALUMNI" && user.status === "VERIFIED" && user.profile?.verificationStatus === "VERIFIED";
}

export const ALREADY_MEMBER_MESSAGE =
  "You are already a member, so your Golden Jubilee registration is paid. Please do not pay again. If you cannot find your ticket on your dashboard, write to the committee.";

/** A registration's source tag: lower-case letters, digits and . _ / - only, at most 80 characters. */
export function cleanSource(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const tag = raw.trim().toLowerCase().replace(/[^a-z0-9._/-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return tag || null;
}

async function toMemberRegistration(reg: EventRegistration & { event: Event }): Promise<MemberRegistration> {
  const hasTicket = reg.status === "CONFIRMED" || reg.status === "CHECKED_IN";
  return {
    id: reg.id,
    eventId: reg.eventId,
    eventSlug: reg.event.slug,
    eventTitle: reg.event.title,
    eventDate: reg.event.date.toISOString().slice(0, 10),
    eventDateTentative: reg.event.dateTentative,
    status: reg.status,
    isMembershipEvent: reg.event.isMembershipEvent,
    packageName: reg.packageName,
    guests: storedGuests(reg),
    headCount: reg.headCount,
    totalFee: reg.totalFee,
    discountAmount: reg.discountAmount,
    discountCode: reg.discountCode,
    donationAmount: reg.donationAmount,
    paymentMethod: reg.paymentMethod,
    transactionId: reg.transactionId,
    tshirtSize: reg.tshirtSize,
    tshirtEditable: memberCanChangeTshirt(reg, reg.event, new Date()),
    createdAt: reg.createdAt.toISOString(),
    ticket: hasTicket ? await ticketInfo(reg.id) : null,
  };
}

/**
 * One endpoint for joining (membership event, may create the account) and for
 * registering verified members for other events. Everything happens in one
 * transaction, so a failure never leaves half an account or registration behind.
 */
export async function registerForEvent(args: {
  slug: string;
  sessionUserId: string | null;
  account?: AccountInput;
  rsvp: RsvpInput;
  /** Profile photo (raw upload); required when a signed-out visitor joins. */
  photo?: Buffer;
  /** Proof of study (type, note and raw upload); required when a signed-out visitor joins. */
  proof?: ProofInput;
  /** Screenshot of the payment receipt (raw upload); required for every paid method except Cash. */
  paymentScreenshot?: Buffer;
  now?: Date;
}): Promise<{ registration: MemberRegistration; createdAccount: { email: string } | null }> {
  const now = args.now ?? new Date();

  // A new member needs a photo and a proof-of-study document. Both are saved BEFORE
  // the transaction (file writes cannot roll back) and deleted again if anything
  // below fails, so no orphan files remain. Their URLs are only ever set by the
  // server, never taken from the request.
  let account: AccountInput | undefined = args.account && {
    ...args.account,
    phoneVerified: false,
    avatarUrl: null,
    avatarOriginalUrl: null,
    proofType: null,
    proofNote: null,
    proofFileUrl: null,
    proofMime: null,
  };
  let photoDir: string | null = null;
  let proofDir: string | null = null;
  let receiptDir: string | null = null;
  const removeUploads = async () => {
    if (photoDir) await removeAvatarDir(photoDir);
    if (proofDir) await removeProofDir(proofDir);
    if (receiptDir) await removeReceiptDir(receiptDir);
  };
  // Hashed here, not inside the transaction: bcrypt is slow and the transaction
  // holds the event row lock, which would make every join wait for it.
  let passwordHash: string | null = null;
  if (!args.sessionUserId && account) {
    const event = await prisma.event.findUnique({ where: { slug: args.slug }, select: { isMembershipEvent: true } });
    if (event?.isMembershipEvent) {
      account = checkContactVerified(account, await otpRequired());
      parseDateOfBirth(account.dateOfBirth, true);
      if (!normalizeGender(account.gender)) throw new AppError("GENDER_REQUIRED", 400, "Please choose your gender.");
      normalizeBanglaName(account.fullNameBn); // a wrong one fails here, before any file is saved
      if (!args.photo) throw new AppError("PHOTO_REQUIRED", 400, "Please add a profile photo.");
      const proof = checkProofDetails(args.proof);
      passwordHash = await hashMemberPassword(account.password);
      // Validate both files before writing either of them.
      const photoFiles = await processAvatar(args.photo);
      const proofFile = await processProof(proof.file);
      try {
        const savedPhoto = await saveAvatar(photoFiles);
        photoDir = savedPhoto.dir;
        const savedProof = await saveProof(proofFile);
        proofDir = savedProof.dir;
        account = {
          ...account,
          avatarUrl: savedPhoto.avatarUrl,
          avatarOriginalUrl: savedPhoto.originalUrl,
          proofType: proof.type,
          proofNote: proof.note,
          proofFileUrl: savedProof.fileUrl,
          proofMime: savedProof.mime,
        };
      } catch (err) {
        await removeUploads();
        throw err;
      }
    }
  }

  // The payment screenshot, saved by the server like the photo and proof. Any marker a
  // client typed into the notes is dropped, so only a file we stored can be linked.
  let screenshotUrl: string | null = null;
  if (args.paymentScreenshot) {
    const processed = await processReceipt(args.paymentScreenshot).catch(async (err) => {
      await removeUploads();
      throw err;
    });
    try {
      const saved = await saveReceipt(processed);
      receiptDir = saved.dir;
      screenshotUrl = saved.fileUrl;
    } catch (err) {
      await removeUploads();
      throw err;
    }
  }
  const typedNotes = (args.rsvp.notes ?? "").replace(/\[Payment Screenshot:[^\]]*\]/g, "").trim();
  const notes = [typedNotes, screenshotUrl ? `[Payment Screenshot: ${screenshotUrl}]` : ""].filter(Boolean).join("\n") || null;

  // Read before the transaction: through the shared client it needs a second connection,
  // and with every pooled connection held by a registration waiting on the event lock
  // below, none is free. Under a rush that stalled every join until the pool timed out.
  const methods = availableMethods(await getPaymentSettings());
  const result = await prisma
    .$transaction(async (tx) => {
      // Lock the event row first, so registrations for one event run one at a time
      // and capacity checks cannot race. READ COMMITTED (below) makes the reads
      // after the lock see registrations committed while this one was waiting.
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM \`Event\` WHERE slug = ${args.slug} FOR UPDATE`;
      if (locked.length === 0) throw new AppError("EVENT_NOT_FOUND", 404, "Event not found.");
      const event = await tx.event.findUniqueOrThrow({ where: { id: locked[0].id } });

      let userId = args.sessionUserId;
      let createdAccount: { email: string } | null = null;
      if (!userId) {
        if (!event.isMembershipEvent) {
          throw new AppError("SIGN_IN_REQUIRED", 401, "Sign in to register for this event.");
        }
        if (!account) throw new AppError("INVALID_ACCOUNT", 400, "Please fill in your details.");
        // The membership flag was read before the transaction; re-check under the lock.
        if (!account.avatarUrl) throw new AppError("PHOTO_REQUIRED", 400, "Please add a profile photo.");
        if (!account.proofFileUrl) throw proofRequired();
        // One number, one account (checked again here: the SMS may be minutes old).
        if (account.phone) await requirePhoneFree(account.phone, { db: tx });
        const created = await createMemberAccount(tx, account, passwordHash);
        userId = created.id;
        createdAccount = { email: created.email };
      } else if (!event.isMembershipEvent) {
        const user = await tx.user.findUnique({ where: { id: userId }, select: { status: true } });
        if (user?.status !== "VERIFIED") {
          throw new AppError("VERIFIED_MEMBERS_ONLY", 403, "Only verified members can register for this event.");
        }
      }

      const reserved = await tx.eventRegistration.aggregate({
        where: { eventId: event.id, status: { in: [...ACTIVE_STATUSES] } },
        _sum: { headCount: true },
      });
      const reservedHeads = reserved._sum.headCount ?? 0;
      const rules = eventFeeRules(event);
      const closed = registrationClosedReason({ ...event, ...rules, globalPaymentReady: methods.length > 0 }, reservedHeads, now);
      if (closed) throw new AppError("REGISTRATION_CLOSED", 409, CLOSED_MESSAGES[closed]);

      const existing = await tx.eventRegistration.findUnique({
        where: { eventId_userId: { eventId: event.id, userId } },
        select: { id: true },
      });
      if (existing) throw new AppError("ALREADY_REGISTERED", 409, "You are already registered for this event.");
      // An approved member has paid the membership event by joining: never take a second
      // payment (even if their old registration is missing, e.g. after a data clean-up;
      // the committee sorts that out). Staff accounts may still pay (paidByJoining).
      if (event.isMembershipEvent && args.sessionUserId) {
        const member = await tx.user.findUnique({
          where: { id: userId },
          select: { role: true, status: true, profile: { select: { verificationStatus: true } } },
        });
        if (paidByJoining(member)) {
          throw new AppError("ALREADY_MEMBER", 409, ALREADY_MEMBER_MESSAGE);
        }
      }

      // The member's fee depends on their SSC batch: the one on the join form, or their profile's.
      const sscBatch = account?.sscBatch ?? (await tx.alumniProfile.findUnique({ where: { userId }, select: { sscBatch: true } }))?.sscBatch;
      const fullPrice = computeFee(rules, args.rsvp, { sscBatch });
      // A coupon typed on the form, or an automatic discount running now (lib/events/discounts.ts).
      const chosen = await chooseDiscount(tx, { eventId: event.id, userId, code: args.rsvp.couponCode, memberPrice: fullPrice.memberPrice, now });
      const price = chosen ? computeFee(rules, args.rsvp, { sscBatch }, chosen.fee) : fullPrice;
      // Online registrations name every guest (and give each child's age).
      const guests = attachGuestPeople(price.guests, args.rsvp.guestPeople);
      if (event.isMembershipEvent && price.fee <= 0) {
        throw new AppError(
          "MEMBERSHIP_MUST_BE_PAID",
          400,
          chosen ? "A discount can't make the membership free. Please remove the code." : "Membership registration requires a fee."
        );
      }
      if (reservedHeads + price.headCount > event.maxAttendees) {
        throw new AppError("REGISTRATION_CLOSED", 409, CLOSED_MESSAGES.FULL);
      }

      const needsPayment = price.total > 0;
      const transactionId = normalizeTransactionId(args.rsvp.transactionId);
      const paymentMethod = args.rsvp.paymentMethod ?? null;
      // Bangla QR: the member's own transaction ID never matches the association's SMS.
      // The screenshot and the last 4 digits of the paying account are required (our SMS
      // shows the account masked, e.g. 0182***5517); the app's ID and the time are optional.
      // The admin records our SMS TrxID when confirming.
      const banglaQr = isBanglaQr(paymentMethod);
      let payer: { payerAccountLast4: string; payerPaidAt: Date | null } | null = null;
      if (needsPayment) {
        if (!PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
          throw new AppError("PAYMENT_REQUIRED", 400, "Please choose how you paid.");
        }
        // Only the methods the association accepts (when it has set any).
        if (methods.length > 0 && !(methods as string[]).includes(paymentMethod!)) {
          throw new AppError("PAYMENT_REQUIRED", 400, `${paymentMethod} is not accepted right now. Please choose another way to pay.`);
        }
        if (!(banglaQr && !transactionId) && !/^[A-Z0-9-]{6,40}$/.test(transactionId)) {
          throw new AppError("PAYMENT_REQUIRED", 400, "Please enter the transaction ID from your payment (6–40 letters or numbers).");
        }
        if (paymentMethod !== "Cash" && !screenshotUrl) {
          throw new AppError("SCREENSHOT_REQUIRED", 400, "Attach the screenshot of your payment receipt.");
        }
        if (banglaQr) {
          payer = {
            payerAccountLast4: normalizeLast4(args.rsvp.payerAccountLast4),
            payerPaidAt: args.rsvp.payerPaidAt ? normalizePaidAt(args.rsvp.payerPaidAt, now) : null,
          };
        }
        if (transactionId) {
          const usedByDonation = await tx.donation.findFirst({ where: { transactionRef: transactionId, paymentStatus: { not: "FAILED" } }, select: { id: true } });
          if (usedByDonation || (await tx.eventRegistration.findUnique({ where: { transactionId }, select: { id: true } }))) {
            throw new AppError("DUPLICATE_TRANSACTION", 409, "This transaction ID has already been used for a registration.");
          }
        }
      }

      const registration = await tx.eventRegistration.create({
        data: {
          eventId: event.id,
          userId,
          packageName: price.pkg?.name ?? null,
          extraAdults: price.extraAdults,
          extraChildren: price.extraChildren,
          guests: guests as unknown as Prisma.InputJsonValue,
          source: cleanSource(args.rsvp.source),
          headCount: price.headCount,
          guestCount: price.headCount,
          totalFee: price.fee,
          discountId: chosen?.discount.id ?? null,
          discountCode: chosen?.discount.kind === "COUPON" ? chosen.discount.code : null,
          discountAmount: price.discount,
          donationAmount: price.donation,
          tshirtSize: args.rsvp.tshirtSize?.trim() || null,
          mealPreference: args.rsvp.mealPreference?.trim() || null,
          notes,
          paymentMethod: needsPayment ? paymentMethod : null,
          transactionId: needsPayment && transactionId ? transactionId : null,
          payerAccountLast4: payer?.payerAccountLast4 ?? null,
          payerPaidAt: payer?.payerPaidAt ?? null,
          status: needsPayment ? "PENDING_PAYMENT" : "CONFIRMED",
          confirmedAt: needsPayment ? null : now,
        },
        include: { event: true },
      });
      return { registration, createdAccount };
      // A rush (deadline night): every registration for the event waits for the row lock
      // above, and the pool holds 5 connections (lib/prisma.ts). Prisma's default maxWait
      // of 2 s then failed 25 of 30 joins sent at once (tests/events/join-load.test.ts);
      // each takes milliseconds, so they queue instead.
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 30_000, timeout: 30_000 })
    .catch((err: unknown) => {
      // A concurrent insert can still hit the unique constraints; report it clearly.
      if (isPhoneClash(err)) throw new AppError("PHONE_TAKEN", 409, PHONE_TAKEN_MESSAGE);
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        // Prisma 7's driver adapters (e.g. @prisma/adapter-mariadb) don't fill
        // meta.target; the offending unique index instead lives on
        // meta.driverAdapterError.cause.constraint.index (verified against the
        // adapter's actual output). Check that first, and fall back to target
        // and the raw meta text so this still works if that shape changes.
        const meta = err.meta as { target?: unknown; driverAdapterError?: { cause?: { constraint?: { index?: unknown } } } } | undefined;
        const indexName = String(meta?.driverAdapterError?.cause?.constraint?.index ?? "");
        const target = String(meta?.target ?? "");
        const isTransactionId =
          indexName.includes("transactionId") || target.includes("transactionId") || JSON.stringify(meta ?? {}).includes("transactionId");
        throw isTransactionId
          ? new AppError("DUPLICATE_TRANSACTION", 409, "This transaction ID has already been used for a registration.")
          : new AppError("ALREADY_REGISTERED", 409, "You are already registered for this event.");
      }
      throw err;
    })
    .catch(async (err: unknown) => {
      await removeUploads();
      throw err;
    });

  const registration = await toMemberRegistration(result.registration);
  // Never fails the registration: a mail problem is only logged.
  await emailRegistration(registration.id, registration.status === "PENDING_PAYMENT" ? "received" : "confirmed");
  // Confirmed at once (a free event): tell them by SMS too. Paid ones get it when the committee confirms.
  if (registration.status !== "PENDING_PAYMENT") await smsRegistrationConfirmed(registration.id);
  // And the committee (Admin → Settings → Email); never fails the registration either.
  await alertNewRegistration(registration.id, Boolean(result.createdAccount));
  return { registration, createdAccount: result.createdAccount };
}

export async function getMemberRegistration(slug: string, userId: string): Promise<MemberRegistration | null> {
  const reg = await prisma.eventRegistration.findFirst({ where: { userId, event: { slug } }, include: { event: true } });
  return reg ? toMemberRegistration(reg) : null;
}

/**
 * Where a signed-in account stands with the membership (Golden Jubilee) event, for
 * pages that must not ask someone to pay twice:
 * - TICKET: registered and confirmed (or already checked in)
 * - REVIEW: paid, the committee is checking the payment
 * - MEMBER: an approved alumnus without a registration here; joining was paying
 *   for this event, so they have paid (paidByJoining; staff accounts never count)
 * - CANCELLED: their registration was cancelled
 * - null: nothing yet (may register and pay)
 */
export type MembershipStanding = "TICKET" | "REVIEW" | "MEMBER" | "CANCELLED" | null;

export async function membershipEventStanding(eventId: string, userId: string): Promise<MembershipStanding> {
  const [reg, user] = await Promise.all([
    prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { status: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true, status: true, profile: { select: { verificationStatus: true } } } }),
  ]);
  if (reg?.status === "CONFIRMED" || reg?.status === "CHECKED_IN") return "TICKET";
  if (reg?.status === "PENDING_PAYMENT") return "REVIEW";
  if (paidByJoining(user)) return "MEMBER";
  if (reg?.status === "CANCELLED") return "CANCELLED";
  return null;
}

export async function listMemberRegistrations(userId: string): Promise<MemberRegistration[]> {
  const regs = await prisma.eventRegistration.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { event: { date: "asc" } },
  });
  return Promise.all(regs.map(toMemberRegistration));
}
