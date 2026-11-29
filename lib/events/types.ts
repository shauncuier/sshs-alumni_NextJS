import type { EventItem } from "@/lib/data";
import type { ProofSummary } from "@/lib/members/proof-types";
import type { ClosedReason } from "./availability";
import type { TokenKind } from "./token-kinds";

// "Bangla QR" is Bangladesh Bank's interoperable QR: any bank or MFS app can pay it.
export const PAYMENT_METHODS = ["bKash", "Nagad", "Bangla QR", "Bank", "Cash"] as const;

/** Registration source of paper forms typed in by the committee (lib/events/offline-entry.ts). */
export const OFFLINE_SOURCE = "offline-form";
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type RegistrationStatusValue = "PENDING_PAYMENT" | "CONFIRMED" | "CHECKED_IN" | "CANCELLED";

/** A package as stored in Event.packages (price in whole taka). */
export interface PackageDef {
  name: string;
  price: number;
  description: string;
  includes: string[];
  isPopular: boolean;
  /** People covered by the package price, including the member. */
  adults: number;
  children: number;
  /** Extra guests beyond the package are free (e.g. Patron). */
  guestsFree: boolean;
}

/** A kind of guest a member can bring, as stored in Event.guestTypes (price in whole taka). */
export interface GuestTypeDef {
  name: string;
  price: number;
  /** Most of this guest type one registration may add. */
  max: number;
}

/** The member's own fee for a range of SSC batches (e.g. 1989–2014 ৳1,500), as stored in Event.batchFees. */
export interface BatchFeeDef {
  fromBatch: number;
  toBatch: number;
  price: number;
}

/** One guest's name, and the age for a child guest. */
export interface GuestPerson {
  name: string;
  age?: number | null;
}

/** Guests on one registration, with the price each paid then. */
export interface GuestLine {
  name: string;
  count: number;
  price: number;
  /** Who they are, one entry per guest (registrations made before names were asked have none). */
  people?: GuestPerson[];
}

export interface AgendaEntry {
  time: string;
  activity: string;
}

export interface RsvpInput {
  packageName?: string | null;
  /** Guest counts by guest-type name. */
  guests?: Record<string, number> | null;
  /** Each guest's name (and a child's age), by guest-type name; one entry per guest counted above. */
  guestPeople?: Record<string, { name?: unknown; age?: unknown }[]> | null;
  /** Where the member came from (an ad's utm_source/utm_campaign); cleaned on the server. */
  source?: string | null;
  extraAdults?: number;
  extraChildren?: number;
  tshirtSize?: string | null;
  mealPreference?: string | null;
  paymentMethod?: string | null;
  transactionId?: string | null;
  /** Bangla QR only: last 4 digits of the paying account and when the member paid (ISO). */
  payerAccountLast4?: string | null;
  payerPaidAt?: string | null;
  donationAmount?: number;
  /** A coupon code typed on the form (lib/events/discounts.ts); checked again on the server. */
  couponCode?: string | null;
  notes?: string | null;
}

export interface AccountInput {
  fullName: string;
  /** The name in Bangla; optional (lib/members/bangla-name.ts). */
  fullNameBn?: string | null;
  email: string;
  phone?: string | null;
  /** From POST /api/auth/phone-otp/verify; proves the member received an SMS code on `phone`. */
  phoneVerificationToken?: string | null;
  /** From POST /api/auth/email-otp/verify; the fallback when the SMS code fails. Proves the member owns `email`. */
  emailVerificationToken?: string | null;
  /** Set by the server only (checkContactVerified): `phone` came from a valid SMS code. */
  phoneVerified?: boolean;
  password: string;
  sscBatch: number | string;
  rollNumber?: string | null;
  section?: string | null;
  /** Optional; see lib/members/blood-groups.ts. */
  bloodGroup?: string | null;
  /** "MALE" or "FEMALE"; required on the join form (lib/members/gender.ts). */
  gender?: string | null;
  /** YYYY-MM-DD; required on the join form (lib/members/date-of-birth.ts). */
  dateOfBirth?: string | null;
  profession?: string | null;
  company?: string | null;
  /** পদবী, e.g. "Assistant Professor". */
  designation?: string | null;
  /** Present address; never shown publicly. */
  address?: string | null;
  locationCity?: string | null;
  /** Set by the server after the profile photo is saved; never read from the request. */
  avatarUrl?: string | null;
  avatarOriginalUrl?: string | null;
  /** Set by the server after the proof-of-study document is saved; never read from the request. */
  proofType?: string | null;
  proofNote?: string | null;
  proofFileUrl?: string | null;
  proofMime?: string | null;
}

/** Proof of study sent with a signed-out join: `payload.proof` plus the `proof` file. */
export interface ProofInput {
  type?: unknown;
  note?: unknown;
  file?: Buffer;
}

/** Package as sent to pages: display price plus the numbers the form needs. */
export interface PublicPackage {
  name: string;
  price: string;
  priceAmount: number;
  description: string;
  includes: string[];
  isPopular?: boolean;
  adults: number;
  children: number;
  guestsFree: boolean;
}

/** Event as returned by the public APIs; a superset of the EventItem pages already use. */
export type PublicEvent = Omit<EventItem, "packages" | "dateTentative"> & {
  dateTentative: boolean;
  slug: string;
  packages: PublicPackage[];
  placesLeft: number;
  closedReason: ClosedReason | null;
  closedMessage: string | null;
  /** The admin's stored on/off switch (isRegistrationOpen is computed and also reflects deadline, capacity, payment details). */
  registrationEnabled: boolean;
  isMembershipEvent: boolean;
  registrationFeeAmount: number;
  extraAdultFee: number;
  childFee: number;
  /** What a member can add: the event's guest types, or the older extra-adult / child pair. */
  guestTypes: GuestTypeDef[];
  /** True when the admin defined the guest types (false: the older pair). */
  customGuestTypes: boolean;
  /** The member's fee by SSC batch; batches outside every range pay registrationFeeAmount. */
  batchFees: BatchFeeDef[];
  /** Extra payment instructions for this event only; the association's own come from paymentMethods. */
  paymentInstructions: string | null;
  /** Methods members can pay with (Admin → Payment settings). */
  paymentMethods: string[];
};

export interface TicketInfo {
  /** Text encoded in the QR code: "SSGHS-TICKET:<token>". */
  qrText: string;
  qrDataUrl: string;
}

export interface MemberRegistration {
  id: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  eventDate: string;
  eventDateTentative: boolean;
  status: RegistrationStatusValue;
  isMembershipEvent: boolean;
  packageName: string | null;
  guests: GuestLine[];
  headCount: number;
  totalFee: number;
  /** Taka a discount took off, and the coupon code used (null for an automatic discount). */
  discountAmount: number;
  discountCode: string | null;
  donationAmount: number;
  paymentMethod: string | null;
  transactionId: string | null;
  tshirtSize: string | null;
  /** The member may still change the T-shirt size (lib/events/tshirt-sizes.ts). */
  tshirtEditable: boolean;
  createdAt: string;
  ticket: TicketInfo | null;
}

export interface AdminRegistration {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  batch: number | null;
  rollNumber: string | null;
  section: string | null;
  bloodGroup: string | null;
  avatarUrl: string | null;
  membershipStatus: "PENDING" | "VERIFIED" | "REJECTED";
  packageName: string | null;
  extraAdults: number;
  extraChildren: number;
  guests: GuestLine[];
  /** Where the member came from, e.g. "facebook/jubilee2026". */
  source: string | null;
  headCount: number;
  totalFee: number;
  discountAmount: number;
  discountCode: string | null;
  /** The discount kept when the super admin edits the registration (lib/events/edit-registration.ts). */
  discountRule: { type: "PERCENT" | "AMOUNT"; value: number } | null;
  donationAmount: number;
  tshirtSize: string | null;
  mealPreference: string | null;
  paymentMethod: string | null;
  transactionId: string | null;
  /** Bangla QR: what the member gave to match the payment, and the TrxID from the association's SMS. */
  payerAccountLast4: string | null;
  payerPaidAt: string | null;
  merchantTrxId: string | null;
  notes: string | null;
  status: RegistrationStatusValue;
  confirmedBy: string | null;
  confirmedAt: string | null;
  checkedInAt: string | null;
  createdAt: string;
  /** The member's proof of study (latest verification request), if they uploaded one when joining. */
  proof: ProofSummary | null;
  /** Food and kit tokens printed for it, and how many were served (lib/events/tokens.ts). */
  tokenUsage?: Partial<Record<TokenKind, { used: number; total: number }>>;
}
