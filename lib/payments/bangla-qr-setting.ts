/**
 * Whether confirming a Bangla QR payment needs the TrxID from the association's OK Wallet
 * SMS. Off by default: the admin may type it (or paste the SMS) but does not have to.
 * Admins switch it in Admin → Settings → Payments. A TrxID that is given is still checked
 * and can confirm one payment only (lib/payments/merchant-trx.ts).
 */
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { normalizeMerchantTrxId } from "@/lib/payments/bangla-qr";

const KEY = "bangla-qr-trx-required";

export interface BanglaQrTrxSetting {
  required: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** `db`: the transaction a caller is in, so the read uses its connection (not a second one). */
export async function getBanglaQrTrxSetting(db: Prisma.TransactionClient = prisma): Promise<BanglaQrTrxSetting> {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  return { required: row?.value === "on", updatedAt: row?.updatedAt.toISOString() ?? null, updatedBy: row?.updatedBy ?? null };
}

export async function banglaQrTrxRequired(db: Prisma.TransactionClient = prisma): Promise<boolean> {
  try {
    return (await getBanglaQrTrxSetting(db)).required;
  } catch {
    return false;
  }
}

export async function setBanglaQrTrxRequired(required: boolean, adminEmail: string): Promise<BanglaQrTrxSetting> {
  const value = required ? "on" : "off";
  await prisma.setting.upsert({
    where: { key: KEY },
    create: { key: KEY, value, updatedBy: adminEmail },
    update: { value, updatedBy: adminEmail },
  });
  return getBanglaQrTrxSetting();
}

/**
 * The SMS TrxID to store when confirming: checked when given; empty is allowed unless the
 * setting requires it. Inside a transaction pass it as `db`: a read through the shared
 * client needs a second connection, and when every pooled connection is held by a
 * transaction (a rush), none comes free (2026-11-30, tests/events/join-load.test.ts).
 */
export async function readMerchantTrxId(value: unknown, db: Prisma.TransactionClient = prisma): Promise<string | undefined> {
  if (!String(value ?? "").trim() && !(await banglaQrTrxRequired(db))) return undefined;
  return normalizeMerchantTrxId(value);
}
