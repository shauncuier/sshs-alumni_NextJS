/** T-shirt sizes members choose from on the registration form, the paper form and in Admin → Attendees. */
export const TSHIRT_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export type TshirtSize = (typeof TSHIRT_SIZES)[number];

export function isTshirtSize(value: unknown): value is TshirtSize {
  return typeof value === "string" && (TSHIRT_SIZES as readonly string[]).includes(value);
}

/**
 * Whether a member may still change the T-shirt size on their own registration: not once it is
 * cancelled or they have checked in, and not after the registration deadline or the event day
 * (the committee orders the shirts then). Admins can change it at any time.
 */
export function memberCanChangeTshirt(
  reg: { status: string },
  event: { date: Date; registrationDeadline: Date | null },
  now: Date
): boolean {
  if (reg.status === "CANCELLED" || reg.status === "CHECKED_IN") return false;
  if (event.registrationDeadline && now > event.registrationDeadline) return false;
  const dayAfter = new Date(event.date.getTime() + 24 * 60 * 60 * 1000);
  return now < dayAfter;
}
