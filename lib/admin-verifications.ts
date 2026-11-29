// Client helpers for the admin verification queue (/api/admin/verifications).

import type { VerificationRequestItem } from "@/lib/data";
import { proofTypeLabel, toProofSummary, type ProofSummary } from "@/lib/members/proof-types";

type RequestStatus = VerificationRequestItem["status"];

// Shape of one request as returned by GET /api/admin/verifications.
interface VerificationRequestRow {
  id: string;
  userId: string;
  sscBatch: number;
  rollNumber: string | null;
  proofDocumentUrl: string | null;
  proofType: string | null;
  proofNote: string | null;
  proofFileUrl: string | null;
  proofMime: string | null;
  proofDeletedAt: string | null;
  reviewedBy: string | null;
  status: RequestStatus;
  createdAt: string;
  updatedAt?: string;
  awaitingPayment?: boolean;
  paymentStatus?: string | null;
  membershipEventId?: string | null;
  membershipEventSlug?: string | null;
  registrationId?: string | null;
  paymentMethod?: string | null;
  transactionId?: string | null;
  totalFee?: number | null;
  donationAmount?: number | null;
  payerAccountLast4?: string | null;
  payerPaidAt?: string | null;
  merchantTrxId?: string | null;
  paymentReceiptUrl?: string | null;
  user: {
    email: string;
    profile: {
      fullName: string;
      fullNameBn?: string | null;
      phone: string | null;
      phoneVerifiedAt?: string | Date | null;
      avatarUrl: string | null;
      avatarOriginalUrl?: string | null;
      profession: string;
      designation?: string | null;
      company?: string | null;
      address?: string | null;
      locationCity: string;
      locationCountry: string;
    } | null;
  };
}

function toItem(row: VerificationRequestRow): VerificationRequestItem {
  const profile = row.user.profile;
  const hasPhoto = Boolean(
    profile?.avatarUrl &&
    profile.avatarUrl !== "/logo.png" &&
    !profile.avatarUrl.includes("placeholder")
  );
  return {
    id: row.id,
    userId: row.userId,
    fullName: profile?.fullName ?? row.user.email,
    fullNameBn: profile?.fullNameBn ?? "",
    email: row.user.email,
    phone: profile?.phone ?? "",
    phoneVerified: Boolean(profile?.phoneVerifiedAt),
    avatarUrl: profile?.avatarUrl || "/logo.png",
    avatarOriginalUrl: profile?.avatarOriginalUrl ?? null,
    hasValidPhoto: hasPhoto,
    sscBatch: row.sscBatch,
    rollNumber: row.rollNumber ?? "",
    profession: profile?.profession ?? "",
    work: [profile?.designation, profile?.company].filter(Boolean).join(" at "),
    address: profile?.address ?? "",
    location: profile ? `${profile.locationCity}, ${profile.locationCountry}` : "",
    documentType: row.proofType
      ? proofTypeLabel(row.proofType)
      : row.proofDocumentUrl
        ? "Uploaded document"
        : "No document uploaded",
    documentUrl: row.proofFileUrl ?? row.proofDocumentUrl ?? "",
    proof: toProofSummary(row),
    submittedAt: new Date(row.createdAt).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }),
    status: row.status,
    reviewedBy: row.status === "PENDING" ? null : row.reviewedBy,
    // updatedAt records when the review happened (see the PATCH handler).
    decidedAt:
      row.status === "PENDING" || !row.updatedAt
        ? null
        : new Date(row.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }),
    awaitingPayment: row.awaitingPayment ?? false,
    paymentStatus: row.paymentStatus ?? null,
    membershipEventId: row.membershipEventId ?? null,
    membershipEventSlug: row.membershipEventSlug ?? null,
    registrationId: row.registrationId ?? null,
    paymentMethod: row.paymentMethod ?? null,
    transactionId: row.transactionId ?? null,
    totalFee: row.totalFee ?? null,
    donationAmount: row.donationAmount ?? 0,
    payerAccountLast4: row.payerAccountLast4 ?? null,
    payerPaidAt: row.payerPaidAt ?? null,
    merchantTrxId: row.merchantTrxId ?? null,
    paymentReceiptUrl: row.paymentReceiptUrl ?? null,
  };
}

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return typeof body?.error === "string" ? body.error : fallback;
  } catch {
    return fallback;
  }
}

export async function fetchVerificationRequests(
  status: RequestStatus | "all" = "all"
): Promise<VerificationRequestItem[]> {
  const res = await fetch(`/api/admin/verifications?status=${status}`, { cache: "no-store" });
  if (!res.ok) throw new Error(await errorMessage(res, "Could not load verification requests."));
  const body: { requests: VerificationRequestRow[] } = await res.json();
  return body.requests.map(toItem);
}

// Approving also verifies the member's account and profile; see the PATCH handler.
// A Bangla QR payment also needs the TrxID from the association's SMS (merchantTrxId).
/** Confirms a later payment of an already-decided member (their membership event registration). */
export async function confirmMemberPayment(eventId: string, registrationId: string, merchantTrxId?: string): Promise<void> {
  const res = await fetch(`/api/admin/events/${eventId}/registrations/${registrationId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "APPROVE", merchantTrxId }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Could not confirm the payment."));
}

export async function decideVerification(
  requestId: string,
  status: "VERIFIED" | "REJECTED",
  merchantTrxId?: string
): Promise<ProofSummary | null> {
  const res = await fetch("/api/admin/verifications", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestId, status, merchantTrxId }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Could not save the verification decision."));
  const body: { request?: VerificationRequestRow } = await res.json().catch(() => ({}));
  return body.request ? toProofSummary(body.request) : null;
}
