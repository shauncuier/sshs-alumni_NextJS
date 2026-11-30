import type { AlumniProfile, EventRegistration, User, VerificationRequest } from "@prisma/client";
import { emailMembershipDecision, emailRegistration } from "@/lib/member-emails";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/app-error";
import { toProofSummary } from "@/lib/members/proof-types";
import { storedDiscountRule, storedGuests } from "./pricing";
import { getPublicEventBySlug } from "./service";
import type { AdminRegistration, PublicEvent, RegistrationStatusValue } from "./types";
import { smsRegistrationConfirmed } from "@/lib/member-sms";
import { tokenUsageByRegistration } from "./tokens";
import { postRegistrationIncome, voidRegistrationIncome } from "@/lib/finance/posting";
import { isBanglaQr } from "@/lib/payments/bangla-qr";
import { readMerchantTrxId } from "@/lib/payments/bangla-qr-setting";
import { assertMerchantTrxIdFree, isMerchantTrxClash } from "@/lib/payments/merchant-trx";

type RegWithUser = EventRegistration & {
  user: User & { profile: AlumniProfile | null; verificationRequests: VerificationRequest[] };
  discount?: { type: "PERCENT" | "AMOUNT"; value: number } | null;
};

// The member's latest verification request carries the proof uploaded when joining.
export const WITH_USER = {
  user: { include: { profile: true, verificationRequests: { orderBy: { createdAt: "desc" as const }, take: 1 } } },
  discount: { select: { type: true, value: true } },
};

export function toAdminRegistration(reg: RegWithUser): AdminRegistration {
  return {
    id: reg.id,
    userId: reg.userId,
    name: reg.user.profile?.fullName ?? reg.user.email,
    email: reg.user.email,
    phone: reg.user.profile?.phone ?? "",
    batch: reg.user.profile?.sscBatch ?? null,
    rollNumber: reg.user.profile?.rollNumber ?? null,
    section: reg.user.profile?.section ?? null,
    bloodGroup: reg.user.profile?.bloodGroup ?? null,
    avatarUrl: reg.user.profile?.avatarUrl ?? null,
    membershipStatus: reg.user.status,
    packageName: reg.packageName,
    extraAdults: reg.extraAdults,
    extraChildren: reg.extraChildren,
    guests: storedGuests(reg),
    source: reg.source,
    headCount: reg.headCount,
    totalFee: reg.totalFee,
    discountAmount: reg.discountAmount,
    discountCode: reg.discountCode,
    discountRule: storedDiscountRule(reg),
    donationAmount: reg.donationAmount,
    tshirtSize: reg.tshirtSize,
    mealPreference: reg.mealPreference,
    paymentMethod: reg.paymentMethod,
    transactionId: reg.transactionId,
    payerAccountLast4: reg.payerAccountLast4,
    payerPaidAt: reg.payerPaidAt?.toISOString() ?? null,
    merchantTrxId: reg.merchantTrxId,
    notes: reg.notes,
    status: reg.status,
    confirmedBy: reg.confirmedBy,
    confirmedAt: reg.confirmedAt?.toISOString() ?? null,
    checkedInAt: reg.checkedInAt?.toISOString() ?? null,
    createdAt: reg.createdAt.toISOString(),
    proof: reg.user.verificationRequests[0] ? toProofSummary(reg.user.verificationRequests[0]) : null,
  };
}

export async function getAdminEvent(id: string): Promise<{
  event: PublicEvent;
  registrations: AdminRegistration[];
  totals: { confirmedRevenue: number; pendingRevenue: number; confirmedDonations: number; headCount: number };
}> {
  const row = await prisma.event.findUnique({ where: { id }, select: { slug: true } });
  const event = row ? await getPublicEventBySlug(row.slug) : null;
  if (!event) throw new AppError("EVENT_NOT_FOUND", 404, "Event not found.");

  const regs = await prisma.eventRegistration.findMany({
    where: { eventId: id },
    include: WITH_USER,
    orderBy: { createdAt: "desc" },
  });
  // Token counts are extra: the attendee list must still load if they cannot be read
  // (e.g. the token table is not in this database yet).
  const usage = await tokenUsageByRegistration(id).catch((err: unknown) => {
    console.warn(`[events-admin] Could not read token usage (${(err as Error)?.message ?? "error"}).`);
    return {} as Awaited<ReturnType<typeof tokenUsageByRegistration>>;
  });
  const registrations = regs.map((r) => ({ ...toAdminRegistration(r), tokenUsage: usage[r.id] ?? {} }));
  const paid = (r: AdminRegistration) => r.totalFee + r.donationAmount;
  const attending = registrations.filter((r) => r.status === "CONFIRMED" || r.status === "CHECKED_IN");
  return {
    event,
    registrations,
    totals: {
      confirmedRevenue: attending.reduce((s, r) => s + paid(r), 0),
      confirmedDonations: attending.reduce((s, r) => s + r.donationAmount, 0),
      pendingRevenue: registrations.filter((r) => r.status === "PENDING_PAYMENT").reduce((s, r) => s + paid(r), 0),
      headCount: attending.reduce((s, r) => s + r.headCount, 0),
    },
  };
}

type Action = "APPROVE" | "CANCEL" | "CHECK_IN" | "UNDO_CHECK_IN";

const TRANSITIONS: Record<Action, { from: RegistrationStatusValue[]; to: RegistrationStatusValue }> = {
  APPROVE: { from: ["PENDING_PAYMENT"], to: "CONFIRMED" },
  CANCEL: { from: ["PENDING_PAYMENT", "CONFIRMED"], to: "CANCELLED" },
  CHECK_IN: { from: ["CONFIRMED"], to: "CHECKED_IN" },
  UNDO_CHECK_IN: { from: ["CHECKED_IN"], to: "CONFIRMED" },
};

/**
 * Admin decisions on a registration. On the membership event, APPROVE also
 * verifies the member and CANCEL rejects a member who is still PENDING, all in
 * one transaction; an already-verified member is never rejected.
 *
 * Two admins can decide the same registration at the same time, so the actual
 * writes are guarded by the exact status/user-status this call just read
 * (`status: reg.status`, `status: "PENDING"`), not merely "one of the valid
 * starting states". `updateMany` + `count` turns that guard into part of the
 * write itself: MySQL re-checks the WHERE clause against the latest committed
 * row once a call that was blocked on the row lock wakes up, so a call that
 * raced against another admin's already-applied decision sees 0 rows affected
 * instead of silently overwriting it. That guarantees exactly one of two
 * concurrent decisions on the same registration succeeds — the loser gets a
 * 409 before it ever touches the member's account, profile or verification
 * request.
 *
 * Approving a Bangla QR payment needs the TrxID from the association's OK Wallet
 * SMS (`merchantTrxId`); it is stored, and no other payment may reuse it.
 */
export async function decideRegistration(args: {
  eventId: string;
  registrationId: string;
  action: Action;
  adminEmail: string;
  /** The TrxID from the association's SMS; required to approve a Bangla QR payment. */
  merchantTrxId?: unknown;
}): Promise<AdminRegistration> {
  const transition = TRANSITIONS[args.action];
  if (!transition) throw new AppError("INVALID_ACTION", 400, "Unknown action.");

  const { regId, userId, memberDecided } = await prisma.$transaction(async (tx) => {
    const reg = await tx.eventRegistration.findUnique({ where: { id: args.registrationId }, include: { event: true, user: true } });
    if (!reg || reg.eventId !== args.eventId) throw new AppError("REGISTRATION_NOT_FOUND", 404, "Registration not found.");
    if (!transition.from.includes(reg.status)) {
      throw new AppError("INVALID_TRANSITION", 409, `This registration is ${reg.status.toLowerCase().replace("_", " ")}.`);
    }

    let merchantTrxId: string | undefined;
    if (args.action === "APPROVE" && isBanglaQr(reg.paymentMethod)) {
      merchantTrxId = await readMerchantTrxId(args.merchantTrxId, tx);
      if (merchantTrxId) await assertMerchantTrxIdFree(tx, merchantTrxId, { registrationId: reg.id });
    }

    const now = new Date();
    const write = await tx.eventRegistration.updateMany({
      where: { id: reg.id, status: reg.status },
      data: {
        status: transition.to,
        ...(args.action === "APPROVE" ? { confirmedBy: args.adminEmail, confirmedAt: now, merchantTrxId } : {}),
        ...(args.action === "CHECK_IN" ? { checkedInAt: now } : {}),
        ...(args.action === "UNDO_CHECK_IN" ? { checkedInAt: null } : {}),
      },
    });
    if (write.count === 0) {
      throw new AppError("INVALID_TRANSITION", 409, "Another admin just changed this registration. Refresh and try again.");
    }

    // The accounts: a confirmed payment is income; a cancelled one is no longer counted.
    if (args.action === "APPROVE") await postRegistrationIncome(tx, reg.id, args.adminEmail);
    if (args.action === "CANCEL" && reg.status === "CONFIRMED") {
      await voidRegistrationIncome(tx, reg.id, "Registration cancelled (enter any refund as an expense)", args.adminEmail);
    }

    let memberDecided = false;
    if (reg.event.isMembershipEvent) {
      if (args.action === "APPROVE" && reg.user.status !== "VERIFIED") {
        memberDecided = true;
        await tx.user.update({ where: { id: reg.userId }, data: { status: "VERIFIED" } });
        await tx.alumniProfile.updateMany({ where: { userId: reg.userId }, data: { verificationStatus: "VERIFIED" } });
        await tx.verificationRequest.updateMany({
          where: { userId: reg.userId, status: "PENDING" },
          data: { status: "VERIFIED", reviewedBy: args.adminEmail },
        });
      } else if (args.action === "CANCEL" && reg.user.status === "PENDING") {
        // Guarded the same way: only reject if the member is still PENDING at
        // write time, so a member another admin verified in the meantime (e.g.
        // via the same race above) is never downgraded.
        const rejected = await tx.user.updateMany({ where: { id: reg.userId, status: "PENDING" }, data: { status: "REJECTED" } });
        if (rejected.count === 1) {
          memberDecided = true;
          await tx.alumniProfile.updateMany({ where: { userId: reg.userId }, data: { verificationStatus: "REJECTED" } });
          await tx.verificationRequest.updateMany({
            where: { userId: reg.userId, status: "PENDING" },
            data: { status: "REJECTED", reviewedBy: args.adminEmail },
          });
        }
      }
    }

    return { regId: reg.id, userId: reg.userId, memberDecided };
  }).catch((err: unknown) => {
    if (isMerchantTrxClash(err)) throw new AppError("DUPLICATE_MERCHANT_TRX", 409, "This SMS TrxID is already recorded for another payment.");
    throw err;
  });

  // Tell the member; a mail problem never fails the decision.
  if (args.action === "APPROVE") {
    if (memberDecided) await emailMembershipDecision(userId, "VERIFIED");
    await emailRegistration(regId, "confirmed");
    await smsRegistrationConfirmed(regId);
  } else if (args.action === "CANCEL" && memberDecided) {
    await emailMembershipDecision(userId, "REJECTED");
  }

  return toAdminRegistration(await prisma.eventRegistration.findUniqueOrThrow({ where: { id: regId }, include: WITH_USER }));
}
