import prisma from "@/lib/prisma";
import { isPlaceholderEmail } from "./offline-entry";
import { slipNumber } from "./tokens";
import { PAYMENT_METHODS } from "./types";

/** How the printed list can be ordered (?sort=). */
export const LIST_SORTS = {
  entry: "Order entered",
  newest: "Newest first",
  name: "Name (A–Z)",
  batch: "Batch (oldest first)",
  amount: "Amount (highest first)",
} as const;
export type ListSort = keyof typeof LIST_SORTS;

/** Door status filter (?status=): not yet at the door, or already checked in. */
export const LIST_STATUSES = { CONFIRMED: "Not checked in", CHECKED_IN: "Checked in" } as const;
export type ListStatus = keyof typeof LIST_STATUSES;

export interface ListOptions {
  batch?: number | null;
  source?: string | null;
  sort?: ListSort | null;
  /** One payment type (Cash, bKash, …), or every one. */
  paymentMethod?: string | null;
  status?: ListStatus | null;
  /** Part of a name, mobile, slip, form or receipt number, or TrxID. */
  q?: string | null;
}

/** The list options from the page's query string; anything unknown is ignored. */
export function readListOptions(get: (key: string) => string): Pick<ListOptions, "sort" | "paymentMethod" | "status" | "q"> {
  const sort = get("sort");
  const pay = get("pay");
  const status = get("status");
  return {
    sort: Object.hasOwn(LIST_SORTS, sort) ? (sort as ListSort) : "entry",
    paymentMethod: (PAYMENT_METHODS as readonly string[]).includes(pay) ? pay : null,
    status: Object.hasOwn(LIST_STATUSES, status) ? (status as ListStatus) : null,
    q: get("q").trim().slice(0, 80) || null,
  };
}

function sortRows(rows: RegistrationListRow[], sort: ListSort): RegistrationListRow[] {
  const byName = (a: RegistrationListRow, b: RegistrationListRow) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  const sorted = [...rows];
  if (sort === "newest") sorted.reverse();
  else if (sort === "name") sorted.sort(byName);
  else if (sort === "batch") sorted.sort((a, b) => (a.batch ?? 9999) - (b.batch ?? 9999) || byName(a, b));
  else if (sort === "amount") sorted.sort((a, b) => b.totalFee + b.donation - (a.totalFee + a.donation) || byName(a, b));
  return sorted;
}

function matches(row: RegistrationListRow, q: string): boolean {
  const needle = q.toLowerCase();
  const digits = q.replace(/\D/g, "");
  const text = [row.name, row.email, row.slipNo, row.formNo, row.receiptNo, row.transactionId].filter(Boolean).join(" ").toLowerCase();
  return text.includes(needle) || (digits.length >= 4 && row.phone.replace(/\D/g, "").includes(digits));
}

/** One row of the printed registration list (the committee's register of entries). */
export interface RegistrationListRow {
  registrationId: string;
  slipNo: string;
  name: string;
  batch: number | null;
  phone: string;
  /** null when the member gave no email (paper form). */
  email: string | null;
  /** The member's profile photo, so the door can compare faces; null when none (the site logo is not a photo). */
  photoUrl: string | null;
  formNo: string | null;
  receiptNo: string | null;
  headCount: number;
  totalFee: number;
  donation: number;
  paymentMethod: string | null;
  transactionId: string | null;
  status: string;
  /** Who entered (paper form) or confirmed it. */
  enteredBy: string | null;
  /** ISO time it was registered. */
  createdAt: string;
}

const OFFLINE_NOTE = /\[Offline form(?: no\. ([^,\]]+))?(?:, receipt no\. ([^,\]]+))?, entered by ([^\]]+)\]/;

/** Form no., receipt no. and the committee member, from the note lib/events/offline-entry.ts writes. */
export function readOfflineNote(notes: string | null | undefined): { formNo: string | null; receiptNo: string | null; enteredBy: string | null } {
  const m = notes ? OFFLINE_NOTE.exec(notes) : null;
  return { formNo: m?.[1]?.trim() || null, receiptNo: m?.[2]?.trim() || null, enteredBy: m?.[3]?.trim() || null };
}

/**
 * Confirmed registrations of an event, in the order they were entered unless `sort` says
 * otherwise; optionally one batch, one source, one payment type, one door status, or a search.
 */
export async function registrationListForPrint(eventId: string, opts: ListOptions = {}): Promise<RegistrationListRow[]> {
  const regs = await prisma.eventRegistration.findMany({
    where: {
      eventId,
      status: opts.status ? opts.status : { in: ["CONFIRMED", "CHECKED_IN"] },
      ...(opts.paymentMethod ? { paymentMethod: opts.paymentMethod } : {}),
      ...(opts.batch ? { user: { profile: { is: { sscBatch: opts.batch } } } } : {}),
      ...(opts.source ? { source: opts.source } : {}),
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      headCount: true,
      totalFee: true,
      donationAmount: true,
      paymentMethod: true,
      transactionId: true,
      status: true,
      notes: true,
      confirmedBy: true,
      createdAt: true,
      user: { select: { email: true, profile: { select: { fullName: true, sscBatch: true, phone: true, avatarUrl: true } } } },
    },
  });
  const rows: RegistrationListRow[] = regs.map((r) => {
    const note = readOfflineNote(r.notes);
    return {
      registrationId: r.id,
      slipNo: slipNumber(r.id),
      name: r.user.profile?.fullName ?? r.user.email,
      batch: r.user.profile?.sscBatch ?? null,
      phone: r.user.profile?.phone ?? "",
      email: isPlaceholderEmail(r.user.email) ? null : r.user.email,
      photoUrl: r.user.profile?.avatarUrl && r.user.profile.avatarUrl !== "/logo.png" ? r.user.profile.avatarUrl : null,
      formNo: note.formNo,
      receiptNo: note.receiptNo,
      headCount: r.headCount,
      totalFee: r.totalFee,
      donation: r.donationAmount,
      paymentMethod: r.paymentMethod,
      transactionId: r.transactionId,
      status: r.status,
      enteredBy: note.enteredBy ?? r.confirmedBy,
      createdAt: r.createdAt.toISOString(),
    };
  });
  const found = opts.q ? rows.filter((r) => matches(r, opts.q!)) : rows;
  return sortRows(found, opts.sort ?? "entry");
}
