/** T-shirt sizes members choose from on the registration form, the paper form and in Admin → Attendees. */
export const TSHIRT_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export type TshirtSize = (typeof TSHIRT_SIZES)[number];

export function isTshirtSize(value: unknown): value is TshirtSize {
  return typeof value === "string" && (TSHIRT_SIZES as readonly string[]).includes(value);
}
