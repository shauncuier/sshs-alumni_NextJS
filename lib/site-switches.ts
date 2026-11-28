/**
 * Admin on/off switches for site features (Admin → Settings → Security):
 *
 * - "turnstile": the Cloudflare robot check on the public forms (lib/turnstile.ts).
 *   Only works when TURNSTILE_SECRET is set too; switching it off here skips the
 *   check and hides the widget without touching hPanel.
 * - "receipt-ocr": reading the transaction ID from a payment screenshot
 *   (/api/media/ocr), on the join form and on the verifications page.
 *
 * Both are OFF until an admin switches them on (2026-11-28: a member's registration
 * failed and the committee chose not to risk either feature during registration).
 * If the setting cannot be read, the default applies. Every change is logged by the
 * admin route.
 */
import prisma from "@/lib/prisma";

export const SITE_SWITCH_KEYS = ["turnstile", "receipt-ocr"] as const;
export type SiteSwitchKey = (typeof SITE_SWITCH_KEYS)[number];

export interface SiteSwitch {
  key: SiteSwitchKey;
  on: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

const settingKey = (key: SiteSwitchKey) => `switch:${key}`;

/** Used when no admin has chosen yet, or when the setting cannot be read. */
const DEFAULT_ON: Record<SiteSwitchKey, boolean> = { turnstile: false, "receipt-ocr": false };

export function isSiteSwitchKey(value: unknown): value is SiteSwitchKey {
  return typeof value === "string" && (SITE_SWITCH_KEYS as readonly string[]).includes(value);
}

export async function getSiteSwitch(key: SiteSwitchKey): Promise<SiteSwitch> {
  const row = await prisma.setting.findUnique({ where: { key: settingKey(key) } });
  return { key, on: row ? row.value === "on" : DEFAULT_ON[key], updatedAt: row?.updatedAt.toISOString() ?? null, updatedBy: row?.updatedBy ?? null };
}

export async function getSiteSwitches(): Promise<SiteSwitch[]> {
  return Promise.all(SITE_SWITCH_KEYS.map(getSiteSwitch));
}

/** Whether the feature is on now; the default when the setting cannot be read. */
export async function siteSwitchOn(key: SiteSwitchKey): Promise<boolean> {
  try {
    return (await getSiteSwitch(key)).on;
  } catch {
    return DEFAULT_ON[key];
  }
}

export async function setSiteSwitch(key: SiteSwitchKey, on: boolean, adminEmail: string): Promise<SiteSwitch> {
  const value = on ? "on" : "off";
  await prisma.setting.upsert({
    where: { key: settingKey(key) },
    create: { key: settingKey(key), value, updatedBy: adminEmail },
    update: { value, updatedBy: adminEmail },
  });
  return getSiteSwitch(key);
}
